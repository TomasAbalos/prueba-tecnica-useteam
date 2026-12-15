# Registro de Versiones y Decisiones Técnicas (ADR)

Este documento registra la evolución del proyecto **por versiones**, detallando en cada etapa qué se construyó, qué decisiones técnicas se tomaron, **por qué se eligió cada opción** y **por qué se descartaron las alternativas**.

---

## v0.1 — Análisis, Arquitectura Base y Estrategia de Escalabilidad

**Estado:** Completada  
**Objetivo:** Establecer la estructura del repositorio, el stack complementario y la arquitectura de comunicación entre Frontend, Backend, MongoDB y ElevenLabs antes de escribir código.

---

### Decisión 1: Estructura del repositorio — Monorepo con carpetas separadas (`backend/` y `frontend/`)
- **Opción elegida:** Un único repositorio Git con `backend/`, `frontend/`, `docs/`, `docker-compose.yml` y `.env.example` en la raíz.
- **Por qué se eligió:**
  - Cumple directamente con el entregable (*"Repositorio público con frontend y backend"*).
  - Permite levantar todo el stack con un único `docker compose up` desde la raíz.
  - Facilita mantener commits ordenados y sincronizados entre cambios de API y UI.
- **Alternativas descartadas:**
  - *Dos repositorios separados*: complica el `docker-compose.yml` y la evaluación.
  - *Monorepo con Turborepo/Nx*: agrega configuración innecesaria para un proyecto de 2 apps; si en el futuro se suman más servicios o paquetes compartidos, migrar a pnpm workspaces / Turborepo es directo.

---

### Decisión 2: ODM para MongoDB — Mongoose (`@nestjs/mongoose`) + Patrón Repository
- **Opción elegida:** Mongoose oficial de NestJS, encapsulado detrás de un `IncidentsRepository`.
- **Por qué se eligió:**
  - Integración nativa y madura con NestJS (`@Schema`, `@Prop`, timestamps automáticos, índices declarativos).
  - Excelente soporte para operaciones atómicas de MongoDB como `findOneAndUpdate` con `$inc` (ideal para generar códigos secuenciales únicos `INC-0001`).
  - El patrón Repository desacopla la lógica de negocio (`IncidentsService`) del ODM, haciendo los tests unitarios mucho más limpios y facilitando escalar o cambiar queries.
- **Alternativas descartadas:**
  - *Prisma con MongoDB*: tiene limitaciones en operaciones atómicas avanzadas, agregaciones y subdocumentos embebidos respecto a Mongoose.
  - *Driver nativo de MongoDB*: requiere mucho boilerplate manual para esquemas, validación y tipado.

---

### Decisión 3: Integración de Ana (ElevenLabs) — Client Tools (`@elevenlabs/react`) + `signed_url` desde Backend
- **Opción elegida:**
  - Creación/configuración del agente por código mediante script (`agent:setup`) usando la API de ElevenLabs con los modelos obligatorios (`gemini-3.5-flash`, `eleven_flash_v2_5`, idioma `es`).
  - Autenticación mediante `GET /api/v1/agents/signed-url` en NestJS (la `ELEVENLABS_API_KEY` nunca se expone en el frontend).
  - Conexión con la base de datos real mediante **Client Tools** registradas en `@elevenlabs/react`, que llaman a nuestra API REST de NestJS.
- **Por qué se eligió:**
  - Funciona **100% en local y con `docker compose up`** sin requerir túneles externos (como ngrok) ni exponer el localhost a internet.
  - Funciona exactamente igual en producción con deploy en la nube.
  - Garantiza que todos los datos (números de incidencia, estados, notas) provengan de MongoDB a través de la misma API validada que usa el tablero.
- **Alternativas descartadas:**
  - *Server Tools (Webhooks directos desde ElevenLabs al backend)*: fallarían cuando el evaluador levante el proyecto en `localhost` con Docker Compose, porque ElevenLabs no puede alcanzar un servidor local.
  - *Conectar el frontend directo con la API Key*: inseguro y mala práctica (expone credenciales privadas en el navegador).

---

### Decisión 4: Tiempo real y desacoplamiento — `@nestjs/event-emitter` + Socket.IO
- **Opción elegida:** Los servicios de negocio emiten eventos de dominio (`incident.created`, `incident.status_changed`, `incident.updated`, `incident.note_added`). Un `EventsGateway` con Socket.IO escucha esos eventos y los retransmite a los clientes conectados.
- **Por qué se eligió:**
  - Cumple el punto extra de actualización en tiempo real cuando Ana crea una incidencia.
  - **Escalabilidad**: `IncidentsService` no queda acoplado a WebSockets; en el futuro se pueden sumar listeners de email, WhatsApp o auditoría sin tocar el servicio principal.
  - Permite escalar horizontalmente agregando `@socket.io/redis-adapter` si se despliegan múltiples instancias.
- **Alternativas descartadas:**
  - *Polling cada X segundos desde el frontend*: mayor carga innecesaria en el servidor y sensación menos fluida.
  - *SSE (Server-Sent Events)*: viable para unidireccional, pero Socket.IO ofrece reconexión automática, salas (útil a futuro para multi-edificio) y soporte de primera clase en NestJS.

---

### Decisión 5: Frontend — React + Vite + Tailwind CSS + `@dnd-kit` + TanStack Query + Zustand
- **Opción elegida:**
  - Arquitectura por features (`src/features/incidents`, `src/features/voice-agent`, `src/shared`).
  - **Tailwind CSS** + **`lucide-react`** con primitivos propios en `src/shared/ui/`.
  - **`@dnd-kit/core`** para el drag & drop del Kanban (más selector rápido accesible de cambio de estado).
  - **`@tanstack/react-query`** para estado de servidor (cache, optimistic updates y sincronización con WebSockets) + **`Zustand`** para estado global de UI (filtros activos, toasts en vivo, listo para escalar a auth/multi-edificio).
- **Por qué se eligió:**
  - `@dnd-kit` es moderno, liviano, accesible y activamente mantenido en React 18/19.
  - Separar **server state** (TanStack Query) de **client UI state** (Zustand) evita tanto el boilerplate de Redux como mezclar lógica de fetch con estado visual.
- **Alternativas descartadas:**
  - *`react-beautiful-dnd`*: deprecada por Atlassian y con problemas en StrictMode / React moderno.
  - *Redux Toolkit*: excesivo cuando la mayoría del estado vive en el servidor (API REST + MongoDB).
  - *MUI / Ant Design*: más pesados y menos flexibles para personalizar un Kanban limpio y moderno.

---

### Decisión 6: Estrategia de Testing, Docker y Deploy (Puntos Extra)
- **Testing:** Jest para tests unitarios (servicios + normalización de códigos) y Supertest para tests E2E de la API REST.
- **Docker:** Dockerfiles multi-stage (`node:20-alpine` para backend, build Vite + `nginx:alpine` para frontend con proxy y soporte SPA) orquestados por `docker-compose.yml` junto a MongoDB con `healthcheck`.
- **Deploy:** MongoDB Atlas (BD) + Render/Railway (Backend con HTTPS y WebSockets) + Vercel (Frontend con HTTPS, indispensable para habilitar el micrófono en producción).

---

## Plan de Versiones

| Versión | Alcance | Estado |
| :--- | :--- | :--- |
| **v0.1** | Análisis, arquitectura base, ADR inicial y setup de entorno local (Node + Docker) | Completada |
| **v0.2** | Inicialización del monorepo, Git, `.gitignore`, `.env.example` y base de NestJS | Completada |
| **v0.3** | Backend Core: MongoDB, módulo `incidents`, contador `INC-XXXX`, DTOs, Swagger y validación | Completada |
| **v0.4** | Backend Tiempo Real & Tests: EventEmitter, WebSockets (Socket.IO) y tests unitarios/E2E | Completada |
| **v0.5** | Agente de Voz Ana (Backend): script `agent:setup` con modelos obligatorios + endpoint `signed-url` | Completada |
| **v0.6** | Frontend Core: React + Vite, Kanban `/incidencias` con drag & drop, detalle `/incidencias/:id` y tiempo real | Completada |
| **v0.7** | Frontend Voz: pantalla `/agents` con `@elevenlabs/react`, Client Tools y transcripción en vivo | Completada |
| **v0.8** | Dockerización completa (`docker-compose.yml`) + README final | Completada |
| **v0.9** | Pulido de voz: Chat en tiempo real (Audio + Texto en vivo) y verificación integral | Completada |
| **v0.9.1** | Auditoría QA en tiempo real: corrección de bugs funcionales, red, accesibilidad y UX | Completada |
| **v0.9.2** | Auditoría técnica y limpieza de código: validación, resiliencia, caché, a11y e infra | Completada |
| **v0.9.3** | Rediseño visual Bento Grid & Editorial limpio: switch Claro/Oscuro, 100% responsive y ondas de audio en vivo | Completada |
| **v1.0** | Deploy en producción (URL pública con HTTPS) + pruebas finales de punta a punta | Siguiente |

---

## v0.2 — Setup Inicial del Monorepo, Seguridad de Credenciales y Base NestJS

**Estado:** Completada  
**Objetivo:** Inicializar el repositorio Git con estándares limpios de seguridad y commits, y montar el esqueleto base de `backend/` (NestJS).

### Decisión 7: Manejo de secretos y `.env.example` centralizado
- **Opción elegida:** Archivo `.env.example` en la raíz con todas las variables documentadas, y `.gitignore` estricto bloqueando `.env`, `backend/.env` y `frontend/.env`.
- **Por qué se eligió:**
  - La API key de ElevenLabs entregada por useTeam debe mantenerse privada; bloquear los `.env` desde el commit inicial previene filtraciones accidentales en el historial de Git.
  - Facilita que `docker compose up` y el desarrollo local lean la misma estructura de configuración.
- **Alternativas descartadas:**
  - *Hardcodear variables por defecto o subir `.env` de desarrollo*: riesgo alto de seguridad y mala práctica evaluable.

### Decisión 8: Convención de Commits — Conventional Commits
- **Opción elegida:** Prefijos semánticos (`chore:`, `feat(backend):`, `feat(frontend):`, `test:`, `docs:`).
- **Por qué se eligió:**
  - Uno de los criterios explícitos de evaluación es *"commits ordenados"*.
  - Permite leer el historial del repositorio como una línea de tiempo clara que coincide con las versiones de este documento.

### Decisión 9: Configuración validada, Versionado `/api/v1`, Swagger y Filtro Global de Excepciones
- **Opción elegida:**
  - `ConfigModule` global leyendo `['.env', '../.env']` con validación de variables al arranque (`validateEnv` con `class-validator`).
  - Prefijo global `api/v1`, `ValidationPipe` con `whitelist: true` y `forbidNonWhitelisted: true`, `GlobalExceptionFilter` uniforme y documentación OpenAPI automática en `/api/docs`.
  - Endpoint `/api/v1/health` para monitoreo y `healthcheck` de Docker/Render.
- **Por qué se eligió:**
  - Permite fallar rápido ante configuraciones rotas, rechazar payloads inesperados de forma segura y estandarizar errores para el frontend y los clientes externos.
  - Versionar bajo `/api/v1` habilita evolucionar contratos en el futuro sin romper integraciones existentes.
- **Alternativas descartadas:**
  - *Leer `process.env` directamente por todo el código*: difícil de testear y propenso a errores silenciosos en producción.
  - *No usar `forbidNonWhitelisted`*: dejaría pasar campos basura que dificultan detectar errores de contrato entre frontend, Ana y backend.

---

## v0.3 — Backend Core: MongoDB, Módulo `incidents` y Arquitectura Orientada a Eventos

**Estado:** Completada  
**Objetivo:** Implementar el dominio completo de incidencias en NestJS + MongoDB, con generación secuencial atómica de códigos, búsqueda tolerante a voz y base desacoplada para futuros canales de notificación (ej. WhatsApp).

### Decisión 10: Generación secuencial atómica de códigos (`INC-0001`) + Normalización tolerante a voz
- **Opción elegida:** Colección dedicada `counters` actualizada con `findOneAndUpdate(..., { $inc: { seq: 1 } }, { upsert: true, new: true })`, combinada con `normalizeIncidentCode()` que interpreta `"INC-0042"`, `"inc 42"`, `"INC42"` o `"42"` como `"INC-0042"`.
- **Por qué se eligió:**
  - Evita condiciones de carrera cuando múltiples usuarios o Ana crean incidencias simultáneamente.
  - En conversaciones de voz, la transcripción suele variar (`"inc 42"`, `"42"`, `"INC-0042"`). Normalizar en backend hace que la consulta de Ana sea sumamente robusta.
- **Alternativas descartadas:**
  - *Contar documentos (`countDocuments() + 1`)*: vulnerable a colisiones bajo concurrencia y a duplicados si se borra un documento.
  - *Usar directamente el `ObjectId` de MongoDB o UUID*: ilegible para dictar y repetir por voz.

### Decisión 11: Eventos de dominio tipados + Contrato `NotificationChannel` (Escalabilidad para WhatsApp/Email)
- **Opción elegida:**
  - `IncidentsService` emite eventos de dominio tipados vía `EventEmitter2`: `incident.created`, `incident.updated`, `incident.status_changed` (incluyendo `previousStatus` y `newStatus`) e `incident.note_added`.
  - Se incluyeron campos opcionales de contacto (`reporterPhone`, `reporterEmail`) y `category` en el esquema `Incident`, junto a la interfaz común `NotificationChannel` (`src/common/interfaces/notification-channel.interface.ts`).
- **Por qué se eligió:**
  - Aplica el principio **Open/Closed (SOLID)**: mañana, si se requiere enviar un mensaje de **WhatsApp** (Twilio / Meta Cloud API) o un email cada vez que una incidencia cambia de estado, solo se agrega un módulo listener (`@OnEvent('incident.status_changed')`) implementando `NotificationChannel`, **sin modificar ni una línea de `IncidentsService`**.
  - Guardar `reporterPhone` desde el diseño inicial evita migraciones de esquema posteriores.
- **Alternativas descartadas:**
  - *Inyectar servicios de WebSocket o mensajería directo en `IncidentsService`*: acopla fuertemente la lógica de negocio a infraestructura de transporte y complica el crecimiento y los tests.

### Decisión 12: Patrón Repository + Índices compuestos + Paginación y filtros desde el inicio
- **Opción elegida:** `IncidentsRepository` concentra todas las queries Mongoose, con índices en `{ code: 1 }`, `{ status: 1, createdAt: -1 }`, `{ urgency: 1, status: 1 }` y `{ unit: 1, createdAt: -1 }`, más paginación y filtros seguros (regex escapado).
- **Por qué se eligió:**
  - Mantiene tiempos de respuesta bajos incluso con decenas de miles de incidencias.
  - Permite testear `IncidentsService` en aislamiento total mockeando el repositorio.
- **Alternativas descartadas:**
  - *Devolver toda la colección sin paginar ni indexar*: funciona con 10 registros pero degrada rápidamente al escalar.

---

## v0.4 — Tiempo Real (Socket.IO) y Estrategia de Testing (Unitarios + E2E)

**Estado:** Completada  
**Objetivo:** Conectar la arquitectura de eventos de dominio a WebSockets para sincronizar el tablero en vivo y blindar el backend con tests unitarios y E2E reales.

### Decisión 13: `SocketIoAdapter` personalizado inyectando `ConfigService`
- **Opción elegida:** Extender `IoAdapter` en `SocketIoAdapter` para leer `CORS_ORIGIN` desde `ConfigService`, mientras `EventsGateway` escucha exclusivamente eventos de dominio (`@OnEvent`).
- **Por qué se eligió:**
  - Evita leer `process.env` en tiempo de decoradores (difícil de testear y propenso a orden de carga).
  - Deja un único punto de extensión limpio para conectar `@socket.io/redis-adapter` si se escalan múltiples instancias horizontales.
  - Valida en producción el patrón orientado a eventos: el día que se sume WhatsApp o Email, se conecta igual que `EventsGateway`.
- **Alternativas descartadas:**
  - *Hardcodear `cors: { origin: '*' }` en el decorador*: inseguro en producción y menos controlable por entorno.

### Decisión 14: Tests E2E autocontenidos con `mongodb-memory-server`
- **Opción elegida:** Tests unitarios con mocks del Repository (`14` casos) + suite E2E con Supertest contra un servidor MongoDB real en memoria (`6` flujos completos).
- **Por qué se eligió:**
  - Los tests E2E validan el pipeline real completo (DTOs, `ValidationPipe`, `GlobalExceptionFilter`, Mongoose, índices, contador atómico `$inc` y normalización de códigos) sin ensuciar ni depender de una base MongoDB externa levantada.
- **Alternativas descartadas:**
  - *Mockear Mongoose en tests E2E*: oculta errores reales de esquemas, validaciones de MongoDB o secuencias atómicas.
  - *Requerir un MongoDB local corriendo para ejecutar `npm run test:e2e`*: agrega fricción innecesaria en CI/CD y para quien evalúa la prueba.

---

## v0.5 — Módulo `agents`: Creación Programática de Ana y Seguridad con Signed URLs

**Estado:** Completada  
**Objetivo:** Construir la integración backend con ElevenLabs Agents creando a Ana y sus herramientas por código con los modelos obligatorios, protegiendo la API key.

### Decisión 15: Definición declarativa del agente (`VoiceAgentDefinition`) + Setup idempotente
- **Opción elegida:** Declarar la configuración completa de Ana (`ANA_AGENT_DEFINITION`: `gemini-3.5-flash`, `eleven_flash_v2_5`, `es`, saludo inicial, system prompt y esquema de Client Tools) en código, junto a un script CLI idempotente (`npm run agent:setup`) y auto-provisión lazy si `ELEVENLABS_AGENT_ID` viene vacío.
- **Por qué se eligió:**
  - Cumple estrictamente el requisito de crear a Ana por código con los modelos obligatorios.
  - Al ser idempotente (busca tools/agente existentes antes de crear), se puede ejecutar varias veces para actualizar prompt o tools sin duplicar agentes en la cuenta de ElevenLabs.
  - Permite escalar fácilmente a múltiples agentes (ej. cobranzas, reservas) agregando nuevas definiciones.
  - No se expuso un `POST /agents/setup` público para evitar que terceros sin autenticación muten la cuenta de ElevenLabs.
- **Alternativas descartadas:**
  - *Crear a Ana manualmente desde el dashboard web de ElevenLabs*: no es reproducible, no cumple "al crearla por código" y falla si otro evaluador usa una API key nueva.
  - *Usar un SDK pesado adicional solo para 4 endpoints REST*: `fetch` nativo de Node 20+ mantiene `ElevenLabsClient` liviano, tipado y sin conflictos de versiones.

### Decisión 16: Herramientas registradas independientemente vía `POST /v1/convai/tools` (`expects_response: true`)
- **Opción elegida:** Registrar `create_incident` y `get_incident_status` como Client Tools independientes con `expects_response: true` y enlazarlas mediante `tool_ids` en `conversation_config.agent.prompt.tool_ids`.
- **Por qué se eligió:**
  - Es el contrato recomendado por la API actual de ElevenLabs Agents y permite reutilizar herramientas entre distintos agentes si el sistema crece.
  - Con `expects_response: true`, Ana espera la respuesta real del backend (código `INC-XXXX`, estado actual y última nota) antes de hablarle al vecino, eliminando invenciones.

---

## v0.6 — Frontend Core: Kanban `/incidencias`, Detalle `/incidencias/:id` y Tiempo Real

**Estado:** Completada  
**Objetivo:** Construir el frontend escalable en React + Vite con tablero Kanban interactivo, vista de detalle con notas de gestión y sincronización en tiempo real por Socket.IO.

### Decisión 17: Optimistic Updates en Drag & Drop + Separación Server State vs Client UI State
- **Opción elegida:**
  - `@dnd-kit/core` con `PointerSensor` (`distance: 6`) y `DragOverlay` para arrastrar tarjetas sin interferir con el clic a "Ver detalle".
  - `useUpdateIncidentStatus` aplica actualización optimista sobre la caché de TanStack Query y hace rollback automático si el `PATCH` falla.
  - `Zustand` maneja el estado de UI (filtros del tablero en `incidentsFilterStore` y notificaciones en `toastStore`), mientras `TanStack Query` + `useIncidentsRealtime` sincronizan el estado del servidor vía WebSockets.
- **Por qué se eligió:**
  - El drag & drop se siente instantáneo incluso con latencia de red.
  - Cuando Ana crea una incidencia desde `/agents` (o desde otra pestaña), el evento `incident:created` inserta la tarjeta en vivo en la columna `Inicializado` y muestra un toast contextual sin recargar.
- **Alternativas descartadas:**
  - *Guardar las incidencias dentro de un store de Redux/Zustand duplicando la caché del servidor*: genera desincronizaciones y más código manual para loading/error/rollback.

### Decisión 18: Resolución flexible de `VITE_API_URL` y `VITE_WS_URL`
- **Opción elegida:** `httpClient` y `socketClient` soportan tanto URLs absolutas (desarrollo local y deploy separado Vercel + Render) como rutas relativas (`/api/v1` y mismo origin para Nginx reverse proxy en Docker Compose).
- **Por qué se eligió:**
  - Permite que el mismo código fuente funcione sin cambios en 3 entornos distintos (local `vite dev`, `docker compose up` y producción en la nube).

---

## v0.7 — Frontend Voz (`/agents`): Integración Bidireccional con Ana (`@elevenlabs/react`)

**Estado:** Completada  
**Objetivo:** Construir la experiencia de voz bidireccional con Ana en `/agents`, conectando las Client Tools directamente con NestJS + MongoDB y mostrando transcripción y acciones reales en vivo.

### Decisión 19: `<ConversationProvider>` + hooks granulares + validación defensiva en Client Tools
- **Opción elegida:**
  - Integración mediante `@elevenlabs/react` (`ConversationProvider`, `useConversationControls`, `useConversationStatus`, `useConversationMode`, `useConversationInput` y `useConversationClientTool`).
  - Flujo de inicio seguro: solicitud explícita de permiso de micrófono → `GET /api/v1/agents/signed-url` → `startSession({ signedUrl, connectionType: 'websocket' })`.
  - Módulo dedicado `useAnaClientTools` que valida/normaliza en runtime los parámetros enviados por el LLM antes de invocar `incidentsApi.create` o `incidentsApi.getById`, y maneja explícitamente el `404` para que Ana ofrezca registrar una nueva incidencia.
- **Por qué se eligió:**
  - Los hooks granulares evitan re-renders innecesarios al separar controles, estado de conexión y modo hablando/escuchando.
  - Validar en runtime protege contra variaciones propias de la transcripción de voz o del LLM (por ejemplo urgencias en mayúscula o campos vacíos).
  - La ruta `/agents` usa **code-splitting (`React.lazy`)**, manteniendo liviano el bundle inicial del tablero `/incidencias` y descargando el SDK de audio/WebRTC solo cuando se visita el agente.
  - La arquitectura modular de `tools/` facilita sumar nuevas herramientas a Ana en el futuro (por ejemplo listar incidencias por unidad) sin modificar la UI principal.
- **Alternativas descartadas:**
  - *Usar `agentId` público directo sin `signedUrl`*: obligaría a dejar el agente sin autenticación en ElevenLabs.
  - *Confiar ciegamente en los parámetros del LLM con casts `as`*: frágil frente a respuestas inesperadas en tiempo real.

---

## v0.8 — Dockerización Multi-Stage, Reverse Proxy Nginx y Documentación Final

**Estado:** Completada  
**Objetivo:** Permitir levantar todo el sistema con un único comando (`docker compose up`), dejar listos los archivos de deploy HTTPS y documentar el proyecto en el `README.md`.

### Decisión 20: Docker multi-stage + Nginx como reverse proxy de `/api/` y `/socket.io/`
- **Opción elegida:**
  - `backend/Dockerfile` en dos etapas (`node:20-alpine`): compila TypeScript en `builder` y corre solo `dist/` + dependencias de producción en `runner`, con `HEALTHCHECK`.
  - `frontend/Dockerfile` en dos etapas: compila Vite con `VITE_API_URL=/api/v1` y `VITE_WS_URL=""`, servido por `nginx:alpine` en el puerto `5173` con `try_files` para SPA y proxy de `/api/` y `/socket.io/` hacia `backend:3000`.
  - `docker-compose.yml` con `healthcheck` encadenados (`mongodb` → `backend` → `frontend`).
- **Por qué se eligió:**
  - Un único `docker compose up --build` levanta toda la plataforma lista en `http://localhost:5173` sin problemas de CORS ni condiciones de carrera al conectar a MongoDB.
  - Imágenes livianas y reproducibles aptas para producción.
- **Alternativas descartadas:**
  - *Servir Vite en modo `vite dev` dentro de Docker*: más lento, expone herramientas de desarrollo y no refleja un entorno productivo real.

### Decisión 21: Blueprints de Deploy HTTPS (`vercel.json` + `render.yaml`)
- **Opción elegida:** Incluir configuraciones declarativas para Vercel (SPA rewrites) y Render (Dockerfile + healthcheck `/api/v1/health`), dejando todas las credenciales como variables de entorno externas (`sync: false`).
- **Por qué se eligió:**
  - El acceso al micrófono del navegador para hablar con Ana exige HTTPS en cualquier dominio que no sea `localhost`; Vercel y Render proveen TLS automático.

---

## v0.9 — Pulido de Voz: Chat en Tiempo Real (Audio + Texto en Vivo)

**Estado:** Completada  
**Objetivo:** Garantizar que cada respuesta de Ana por audio y cada intervención del vecino aparezcan plasmadas en tiempo real en el chat, incluyendo soporte para respuestas tentativas en vivo y correcciones por interrupción.

### Decisión 22: Deduplicación compuesta por rol (`${role}:${event_id}`) + `internal_tentative_agent_response`
- **Opción elegida:**
  - Activar explícitamente en la configuración de ElevenLabs (`conversation_config.conversation.client_events`) los eventos `user_transcript`, `agent_response`, `agent_response_correction` e `internal_tentative_agent_response`.
  - Deduplicar por clave compuesta `${role}:${event_id}` (reiniciada en cada nueva sesión `onConnect`), mostrar una burbuja viva mientras Ana habla (`streamingAgentText`), consolidar el mensaje definitivo en `onMessage` y corregir la última burbuja si hay interrupción (`onAgentResponseCorrection`).
- **Por qué se eligió:**
  - En el protocolo WebSocket de ElevenLabs, las secuencias de `event_id` de `user_transcript` y `agent_response` son independientes y pueden coincidir numéricamente; deduplicar solo por `event_id` provocaba descartes silenciosos de respuestas de Ana.
  - Mostrar texto en vivo mientras suena el audio mejora sustancialmente la accesibilidad y permite copiar o verificar códigos (`INC-XXXX`) al instante.

---

## v0.9.1 — Auditoría QA en Tiempo Real: Errores Encontrados y Correcciones Aplicadas

**Estado:** Completada  
**Objetivo:** Ejecutar pruebas en vivo de punta a punta sobre el stack Dockerizado (`http://localhost:5173`), documentar cada defecto detectado y resolverlo con respaldo de tests automatizados.

### Registro de Errores Encontrados y Modificaciones

| # | Severidad | Error / Problema Encontrado en QA | Modificación Aplicada |
| :-: | :--- | :--- | :--- |
| **1** | Alta | **No se podían borrar campos opcionales al editar (`/incidencias/:id`)**: vaciar `Categoría`, `Responsable`, `Teléfono` o `Email` enviaba `undefined` (omitido por `JSON.stringify`), por lo que MongoDB conservaba los valores anteriores tras recargar. | En frontend (`IncidentDetailPage.tsx`) se envían cadenas vacías `""` al limpiar campos opcionales. En backend (`UpdateIncidentDto`, `IncidentsService.update`, `IncidentsRepository.updateFields`) se habilitó `@ValidateIf` en `@IsEmail()` para aceptar `""`/`null` y se aplica `$unset` en MongoDB para eliminarlos realmente. Cubierto con nuevos tests unitarios y E2E. |
| **2** | Media | **Reintentos innecesarios ante `404` en `/incidencias/:id`**: al visitar un código inexistente (`/incidencias/INC-99999`), React Query reintentaba la petición fallida dejando skeletons varios segundos, y el copy del 404 repetía título y subtítulo. | Se configuró una política `retry` inteligente en `QueryClient` (`App.tsx`) que nunca reintenta respuestas `4xx` (solo errores de red o `5xx`), mostrando el 404 al instante con texto claro y no redundante. |
| **3** | Media | **Posible doble petición a `/api/v1/agents/signed-url` al iniciar llamada**: en la prueba apareció un primer request cancelado (`status: 0`) junto al `200 OK`. | Se agregó un bloqueo síncrono con `useRef` (`startingRef`) en `AnaSessionWorkspace.tsx` complementando el estado `starting` para garantizar una única invocación por clic. |
| **4** | Media | **Elementos interactivos HTML anidados (accesibilidad)**: `<button>` dentro de `<Link>` en *"Hablar con Ana"* y *"Volver al tablero"*, y `<Link>Ver detalle →</Link>` dentro de un `div` draggable con `role="button"` en las tarjetas del Kanban. | Se creó el componente `ButtonLink` en `shared/ui/Button.tsx` (renderiza `<a>` estilizado como botón) y en `IncidentCard.tsx` se separó la superficie arrastrable (`div` superior) del footer interactivo donde viven el `<Link>` y el selector de estado. |
| **5** | Baja | **Feedback de filtros y ergonomía en pantallas angostas (`< lg`)**: los totales no mostraban cuántos ítems coincidían con los filtros activos, y en móvil/tablet arrastrar tarjetas entre columnas apiladas requería demasiado scroll. | En `IncidentsBoardPage.tsx` se muestra `"Mostrando X de Y"` cuando hay filtros activos. En `IncidentCard.tsx` se añadió un selector compacto de estado (`lg:hidden`) para mover tarjetas con un toque en pantallas pequeñas. |

---

## v0.9.2 — Auditoría Técnica de Calidad, Limpieza de Código y Hardening

**Estado:** Completada  
**Objetivo:** Revisar de punta a punta backend, frontend, dependencias y configuración de contenedores para eliminar código muerto, cerrar bugs sutiles y elevar el estándar profesional manteniendo intactos todos los requerimientos y ADRs previos.

### Principales Correcciones y Mejoras Aplicadas

- **Validación y resiliencia en Backend**:
  - Se centralizaron transformadores de DTO (`dto-transforms.util.ts`) para recortar strings antes de `@IsNotEmpty()`, evitando que campos con solo espacios (`"   "`) provoquen HTTP `500` en Mongoose en lugar de `400 Bad Request`.
  - Se endureció `GlobalExceptionFilter` (soporte para `ValidationError`/`CastError` -> `400`, clave duplicada `11000` -> `409` y guardia de contexto HTTP).
  - Se corrigió `findByIdentifier` para validar `ObjectId` con regex hex de 24 caracteres (evitando falsos positivos de BSON con strings de 12 caracteres como `"invalid-code"`), se validó `Number.isSafeInteger` en `normalizeIncidentCode` y se evitó emitir eventos fantasma en `PATCH` vacío.
  - Se añadió filtro `source` a `QueryIncidentsDto`/`IncidentsRepository`, verificación real de MongoDB en `/api/v1/health`, `app.enableShutdownHooks()`, helper compartido `parseCorsOrigins` y manejo de `timeout`/errores de red en `ElevenLabsClient`.
  - Se eliminó código muerto (`INCIDENT_STATUS_LABELS` y `INCIDENT_URGENCY_LABELS` sin uso), se removieron índices redundantes en `IncidentSchema`, se unificaron imports duplicados en `setup-agent.ts` y se activaron `noUnusedLocals` y `noUnusedParameters` en `backend/tsconfig.json`.
- **Estabilidad, rendimiento y accesibilidad en Frontend**:
  - Se corrigieron promesas rechazadas sin capturar (`mutateAsync`) en `CreateIncidentModal` e `IncidentDetailPage`.
  - Se protegió el formulario de detalle con detección de cambios (`isDirty`) para que actualizaciones en tiempo real por WebSocket o nuevas notas nunca sobrescriban ediciones sin guardar, y se reemplazó la detección de `404` por `ApiError.statusCode === 404`.
  - Se sincronizó la caché de TanStack Query para cualquier alias de detalle (`/incidencias/1`, `_id` o `INC-XXXX`), se añadió re-sincronización automática al reconectar Socket.IO y se elevó `useUpdateIncidentStatus` fuera de `IncidentCard` para evitar cientos de instancias redundantes.
  - En `/agents` se eliminó el mensaje de sistema duplicado al colgar, se agregó guardia de desmontaje durante `handleStartCall`, protección `try/catch` en `sendUserMessage`, cacheo de `Intl.DateTimeFormat` y `ErrorBoundary` global.
  - En `httpClient` se envía `Content-Type: application/json` solo en requests con body (evitando preflights CORS innecesarios en `GET`), con timeout y mensajes claros de red.
  - Se corrigió concordancia gramatical en contadores, asociaciones `htmlFor`/`id`, `maxLength`, roles ARIA en toasts/estado WS y scroll lock + `useId()` en `Modal`.
- **Dependencias e Infraestructura**:
  - Se fijó `@elevenlabs/react` a `^1.26.1` (reemplazando `"latest"`), se unificaron versiones a `1.0.0`, se agregó `USER node` no-root en `backend/Dockerfile`, `gzip` + caché de assets + headers de seguridad en `frontend/nginx.conf` y `manualChunks` en `vite.config.ts`.

---

## v0.9.3 — Rediseño Visual: Bento Grid & Editorial Limpio (Switch Claro/Oscuro + 100% Responsive + Ondas de Audio)

**Estado:** Completada  
**Objetivo:** Elevar la identidad visual y la experiencia de usuario en todos los tamaños de pantalla (móvil, tablet y desktop) manteniendo intactas todas las especificaciones de useTeam y la lógica validada en versiones anteriores.

### Decisión 23: Sistema de Design Tokens Semánticos + Switch Claro/Oscuro persistente (`themeStore`)
- **Opción elegida:** Centralizar la paleta en variables CSS semánticas (`--bg-page`, `--bg-sidebar`, `--bg-surface`, `--ink-primary`, `--ana-bg/fg`, `--high/med/low-bar`, etc.) en `frontend/src/index.css` para `[data-theme="light"]` (piedra cálido `#F6F5F1` + blanco + tinta carbón `#14161A`) y `[data-theme="dark"]` (`#0B0D11` + superficies `#151922`), controlado por `useThemeStore` (Zustand + `localStorage`) y un script inicial sin parpadeo en `index.html`.
- **Por qué se eligió:**
  - Permite escalar nuevos componentes y vistas sin duplicar clases `dark:*` por toda la app.
  - Garantiza contraste elevado y coherencia tipográfica (`Plus Jakarta Sans` + `JetBrains Mono` para códigos `INC-XXXX` y métricas tabulares).

### Decisión 24: App Shell Responsive (Sidebar fija + Drawer + Barra inferior móvil) + Bento Grid Asimétrico
- **Opción elegida:**
  - En desktop (`lg+`): Sidebar lateral izquierda fija (`w-64`) separando `/incidencias` y `/agents`, con switch de tema y estado WebSocket persistente.
  - En móvil y tablet (`< lg`): header compacto con menú hamburguesa (drawer deslizable con cierre por `Escape`/backdrop), toggle rápido de tema y barra inferior de acceso en 1 toque entre el Tablero y Ana; el modal de alta se comporta como bottom-sheet en móvil.
  - Arriba del Kanban, **Bento Grid asimétrico** (`grid-cols-2 md:grid-cols-12`) con incidencias activas + barra segmentada proporcional, urgencia alta (con filtro rápido en 1 clic), registradas por Ana y finalizadas.
  - Tarjetas Kanban editoriales con barra lateral de prioridad (4px por urgencia), avatar con iniciales del vecino, unidad destacada y footer interactivo independiente del drag surface.
- **Por qué se eligió:**
  - Brinda lectura ejecutiva inmediata sin sumar vistas adicionales ni recargar la pantalla.
  - Asegura usabilidad cómoda tanto en pantallas grandes (3 columnas + drag & drop) como en celulares (0 desbordes horizontales + selector rápido de estado en tarjetas + navegación con el pulgar).

### Decisión 25: Visualizador de Ondas de Audio Reactivo Nativo (`AudioWaveformVisualizer`)
- **Opción elegida:** Componente `<canvas>` responsive con `ResizeObserver` y `devicePixelRatio` conectado directamente a `getOutputByteFrequencyData()` y `getInputByteFrequencyData()` de `@elevenlabs/react`, sincronizado automáticamente con los tokens del tema activo.
- **Por qué se eligió:**
  - Da feedback visual inmediato y realista de la conversación bidireccional por voz (distinguiendo visualmente cuando habla Ana, cuando escucha al vecino o cuando está conectando) sin sumar ninguna librería de visualización externa al bundle.

### Decisión 26: Poda de Dependencias, Código Muerto y Estandarización de Carpetas (Optimización Pre-Entrega)
- **Opción elegida:**
  - Se removieron 4 dependencias sin uso en `backend/package.json`: `dotenv` (provisto internamente por `@nestjs/config`), `@nestjs/schematics`, `ts-loader` y `tsconfig-paths`, simplificando `agent:setup` a `ts-node src/modules/agents/scripts/setup-agent.ts`.
  - Se eliminó la interfaz sin importar `notification-channel.interface.ts` (evitando código muerto; la extensibilidad hacia WhatsApp/Email queda garantizada por los eventos de dominio tipados y `reporterPhone`) y las propiedades huérfanas `dotColor`/`headerBg` en `STATUS_COLUMNS`.
  - Se aplanaron las subcarpetas de un solo archivo (`controllers/`, `services/`, `repositories/`) dentro de `backend/src/modules/agents/` e `incidents/` para alinear los 4 módulos con la convención oficial de NestJS.
- **Por qué se eligió:**
  - Reduce el árbol de `node_modules`, acelera instalaciones (`npm ci`) y builds Docker, elimina código muerto y deja todos los módulos del backend con estructura simétrica y fácil de navegar.
