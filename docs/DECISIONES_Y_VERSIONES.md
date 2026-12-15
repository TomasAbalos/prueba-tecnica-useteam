# Bitácora de versiones y decisiones técnicas

Acá fui anotando por versión qué se armó en cada etapa, por qué elegí cada herramienta o enfoque y qué descarté en el camino.

| Versión | Qué incluye | Estado |
| :--- | :--- | :--- |
| **v0.1** | Definición de arquitectura, modelo de datos y elección del stack | Lista |
| **v0.2** | Repo Git, `.env.example`, base NestJS, Swagger y validación de entorno | Lista |
| **v0.3** | MongoDB, módulo `incidents`, códigos secuenciales `INC-XXXX` y eventos internos | Lista |
| **v0.4** | WebSockets (Socket.IO) + tests unitarios y E2E | Lista |
| **v0.5** | Módulo `agents`, creación de Ana por código en ElevenLabs y `signed-url` | Lista |
| **v0.6** | Frontend React + Vite: tablero `/incidencias`, detalle `/incidencias/:id` y tiempo real | Lista |
| **v0.7** | Pantalla `/agents` con `@elevenlabs/react` y Client Tools reales | Lista |
| **v0.8** | Docker Compose (`mongodb` + `backend` + `frontend` Nginx) y configs de deploy | Lista |
| **v0.9** | Chat de voz en vivo (corrección de `event_id` + respuestas tentativas y correcciones) | Lista |
| **v0.9.1** | Pruebas manuales en vivo y fixes de bugs encontrados (`$unset`, 404 retry, accesibilidad) | Lista |
| **v0.9.2** | Hardening general de backend/frontend, `ErrorBoundary`, healthcheck real de BD e infra | Lista |
| **v0.9.3** | Rediseño visual responsive, tema Claro/Oscuro, ondas de audio y limpieza final de carpetas/deps | Lista |
| **v1.0** | Subida a GitHub y deploy público con HTTPS | Pendiente |

---

## v0.1 — Arquitectura inicial y elección de librerías

### 1. Un solo repo con `backend/` y `frontend/`
Dejé todo en un único repositorio con `docker-compose.yml` y `.env.example` en la raíz para poder levantar todo con un comando y mantener sincronizados los cambios de API y UI. Descarté dividir en dos repos (complica Docker Compose y la revisión) y también Turborepo/Nx porque para dos apps agrega configuración de más.

### 2. Mongoose + Repository Pattern
Elegí `@nestjs/mongoose` porque se integra natural con NestJS, permite declarar índices compuestos y subdocumentos (`notes[]`), y maneja bien `findOneAndUpdate` con `$inc` para generar códigos `INC-0001` sin colisiones. Descarté Prisma (en MongoDB es más limitado con `$inc`/`$unset` y subdocumentos embebidos) y el driver nativo por el exceso de boilerplate. Envolví las queries en `IncidentsRepository` para que `IncidentsService` sea fácil de testear con mocks.

### 3. Ana con ElevenLabs: `signed_url` + Client Tools
El agente se crea por código (`npm run agent:setup`) con los modelos obligatorios (`gemini-3.5-flash`, `eleven_flash_v2_5`, idioma `es`). La `ELEVENLABS_API_KEY` queda solo en el backend y el navegador pide una `signed_url` temporal a `/api/v1/agents/signed-url`.

Para conectar a Ana con MongoDB opté por **Client Tools** desde `@elevenlabs/react` en vez de webhooks desde los servidores de ElevenLabs: los webhooks no llegan a `localhost` ni a un `docker compose up` local sin ngrok, mientras que Client Tools funciona igual en local y en producción usando siempre la API real de NestJS.

### 4. Eventos internos + Socket.IO para tiempo real
`IncidentsService` no depende de WebSockets: emite eventos internos con `@nestjs/event-emitter` y `EventsGateway` escucha esos eventos para avisar al tablero. Elegí esto frente a polling (carga innecesaria) y frente a acoplar Socket.IO directo en el servicio, pensando en poder sumar mañana otros canales (como notificaciones por WhatsApp o mail) agregando solo otro listener.

### 5. Frontend: Tailwind CSS v4, `@dnd-kit/core`, TanStack Query y Zustand
- **Tailwind CSS v4 + `lucide-react`**: CSS liviano y control total del diseño sin cargar MUI o Ant Design.
- **`@dnd-kit/core`**: funciona bien con React 19 y `StrictMode`, a diferencia de `react-beautiful-dnd` que está deprecada.
- **TanStack Query + Zustand**: TanStack Query lleva el estado del servidor (caché, optimistic updates en el drag & drop y sync por WebSocket) y Zustand lleva solo el estado de interfaz (filtros, toasts, tema), evitando el boilerplate de Redux Toolkit.

---

## v0.2 — Setup del repo y base NestJS

- `.gitignore` bloqueando `.env`, `backend/.env` y `frontend/.env` desde el primer commit para que la API key de ElevenLabs no se filtre nunca al historial.
- Commits siguiendo Conventional Commits (`feat`, `fix`, `refactor`, `chore`, `docs`).
- Validación de variables de entorno al arranque (`env.validation.ts`) en vez de leer `process.env` suelto por el código.
- Prefijo `/api/v1`, `ValidationPipe` con `whitelist` y `forbidNonWhitelisted`, `GlobalExceptionFilter`, Swagger en `/api/docs` y endpoint `/api/v1/health`.

---

## v0.3 — Módulo `incidents` y eventos de dominio

- **Códigos `INC-XXXX` y búsqueda tolerante a voz**: colección `counters` incrementada atómicamente con `$inc`. Además `normalizeIncidentCode()` convierte variantes que suele transcribir la voz (`"42"`, `"inc 42"`, `"INC42"`, `"INC-0042"`) al formato oficial antes de consultar MongoDB. No usé `countDocuments() + 1` porque falla ante concurrencia o borrados, ni `ObjectId` porque es imposible dictarlo por voz.
- **Preparado para futuras notificaciones**: los eventos llevan el contexto necesario (`IncidentStatusChangedEvent` incluye `previousStatus` y `newStatus`) y el esquema `Incident` ya contempla `reporterPhone` y `reporterEmail` opcionales. Así, si más adelante se agrega WhatsApp o correo, no hace falta migrar documentos ni tocar `IncidentsService`.
- **Consultas listas para crecer**: índices compuestos en `{ status: 1, createdAt: -1 }`, `{ urgency: 1, status: 1 }` y `{ unit: 1, createdAt: -1 }`, más filtros y paginación desde el inicio.

---

## v0.4 — Tiempo real (Socket.IO) y tests

- **`SocketIoAdapter`**: extiende `IoAdapter` leyendo `CORS_ORIGIN` desde `ConfigService` en lugar de dejar `origin: '*'` hardcodeado, y centraliza el punto donde conectar `@socket.io/redis-adapter` si se escalan varias réplicas.
- **Tests unitarios + E2E**: unitarios con mocks del repositorio y tests E2E con Supertest levantando un MongoDB real en memoria (`mongodb-memory-server`) para probar DTOs, pipes, filtros, índices y contador `$inc` sin depender de una BD externa corriendo.

---

## v0.5 — Integración backend con ElevenLabs Agents

- Configuración de Ana declarada en código (`ana.definition.ts`) con cliente HTTP propio (`ElevenLabsClient`) sobre `fetch` nativo de Node 20+.
- Las dos tools (`create_incident` y `get_incident_status`) se registran vía `POST /v1/convai/tools` con `expects_response: true` (así Ana espera siempre la respuesta real antes de hablar) y se vinculan por `tool_ids`.
- El script `npm run agent:setup` es idempotente: busca si las tools y Ana ya existen antes de crear, actualizándolas sin duplicar agentes. Además, si alguien corre `docker compose up` solo con `ELEVENLABS_API_KEY` y deja vacío `ELEVENLABS_AGENT_ID`, `AgentsService` la provisiona automáticamente al primer pedido de `signed-url`. No se expuso un `POST /agents/setup` público por seguridad.

---

## v0.6 y v0.7 — Frontend Kanban, detalle y pantalla `/agents`

- Arquitectura por features (`src/app`, `src/shared`, `src/features/incidents`, `src/features/voice-agent`).
- Optimistic updates en `useUpdateIncidentStatus` (la tarjeta se mueve al instante y hace rollback si falla el `PATCH`).
- `httpClient` y `socketClient` aceptan tanto URLs absolutas (local / Vercel + Render) como rutas relativas (`/api/v1` detrás de Nginx en Docker).
- En `/agents` se usó `ConversationProvider` con hooks granulares de `@elevenlabs/react` y validación en runtime de los parámetros que manda el LLM en `useAnaClientTools`, manejando explícitamente el `404` para que Ana ofrezca registrar una incidencia nueva.
- La ruta `/agents` usa `React.lazy` para que el bundle del SDK de audio no se descargue al abrir `/incidencias`.

---

## v0.8 — Docker Compose y deploy

- Dockerfiles multi-stage (`node:20-alpine` para backend con usuario no-root `node`; build Vite + `nginx:alpine` para frontend con `gzip`, `try_files` para SPA y proxy de `/api/` y `/socket.io/` hacia `backend:3000`).
- `docker-compose.yml` con healthchecks encadenados (`mongodb` -> `backend` -> `frontend`).
- Archivos `frontend/vercel.json` y `render.yaml` preparados para deploy con HTTPS (requisito del navegador para habilitar micrófono fuera de `localhost`).

---

## v0.9 — Chat en vivo de Ana (Audio + Texto)

En las pruebas de voz detecté que se perdían mensajes de Ana en el chat: en el WebSocket de ElevenLabs, `user_transcript` y `agent_response` usan secuencias de `event_id` independientes que pueden coincidir en número, por lo que deduplicar solo por `event_id` descartaba respuestas.

Solución:
- Activar `internal_tentative_agent_response` y `agent_response_correction` en `conversation_config.conversation.client_events`.
- Deduplicar por clave compuesta `${role}:${event_id}` reiniciada en cada llamada (`onConnect`), mostrar texto en vivo mientras Ana habla (`streamingAgentText`) y actualizar la última burbuja si hay interrupción.

---

## v0.9.1 — Pruebas en vivo: bugs encontrados y corregidos

| # | Severidad | Problema encontrado | Cómo se resolvió |
| :-: | :--- | :--- | :--- |
| 1 | Alta | Al vaciar campos opcionales en `/incidencias/:id` (`Categoría`, `Responsable`, `Teléfono`, `Email`), el frontend enviaba `undefined` y MongoDB mantenía los valores anteriores tras recargar. | El frontend ahora envía `""`, `UpdateIncidentDto` acepta `""`/`null` (usando `@ValidateIf` en `@IsEmail()`) y `IncidentsRepository` aplica `$unset` en MongoDB. Cubierto en tests unitarios y E2E. |
| 2 | Media | React Query reintentaba respuestas `404` en `/incidencias/:id`, dejando el skeleton varios segundos antes de mostrar el error. | Se configuró `retry` en `QueryClient` para no reintentar respuestas `4xx` y se limpió el texto del 404. |
| 3 | Media | Al tocar *"Hablar con Ana"* apareció una petición abortada (`status: 0`) junto al `200 OK` de `signed-url`. | Se agregó un lock síncrono con `useRef` (`startingRef`) además del estado `starting`. |
| 4 | Media | Elementos interactivos anidados (`<button>` dentro de `<Link>`, y `<Link>` dentro del contenedor draggable con `role="button"`). | Se creó `ButtonLink` en `shared/ui/Button.tsx` y en `IncidentCard.tsx` se separó la superficie arrastrable del footer donde están el link y el selector de estado. |
| 5 | Baja | Los totales del tablero no mostraban el recuento filtrado y en pantallas angostas arrastrar entre columnas apiladas resultaba incómodo. | Se muestra `"Mostrando X de Y"` al filtrar y se sumó un selector rápido de estado en cada tarjeta en `< lg`. |

---

## v0.9.2 — Hardening y revisión de calidad

- **Backend**: trim de strings antes de `@IsNotEmpty()` (`dto-transforms.util.ts`) para evitar `500` con espacios en blanco; manejo de `ValidationError`, `CastError` (`400`) y clave duplicada `11000` (`409`) en `GlobalExceptionFilter`; validación hex estricta de `ObjectId` en `findByIdentifier`; filtro `source` en `GET /incidents`; check real de MongoDB en `/api/v1/health`; `enableShutdownHooks()` y timeout en `ElevenLabsClient`; `noUnusedLocals`/`noUnusedParameters` activados en `tsconfig.json`.
- **Frontend**: manejo de `try/catch` en mutaciones `mutateAsync`; protección `isDirty` en el detalle para que eventos WebSocket no pisen ediciones sin guardar; re-sincronización al reconectar Socket.IO; `useUpdateIncidentStatus` elevado fuera de `IncidentCard`; `ErrorBoundary` global; `Content-Type` solo en requests con body; `manualChunks` en `vite.config.ts` y versión fija `@elevenlabs/react@^1.26.1`.

---

## v0.9.3 — Rediseño visual responsive y limpieza final

- **Tema Claro / Oscuro y responsive**: pasé los estilos a variables CSS semánticas en `index.css` con persistencia en `localStorage` (`themeStore.ts` + script inicial en `index.html`). En desktop la navegación usa sidebar lateral fija; en móvil/tablet cambia a header compacto con drawer deslizable, barra inferior de acceso rápido y modal tipo bottom-sheet. Arriba del Kanban agregué tarjetas resumen de incidencias activas, urgencias altas, registradas por Ana y finalizadas, y renové las tarjetas con barra lateral de color por urgencia y avatar con iniciales.
- **Visualizador de audio en `/agents`**: componente `AudioWaveformVisualizer` en `<canvas>` (con `ResizeObserver` y `devicePixelRatio`) conectado directo a `getOutputByteFrequencyData()` y `getInputByteFrequencyData()` de `@elevenlabs/react`, sin sumar librerías de gráficos.
- **Limpieza pre-entrega**: saqué 4 dependencias sin uso de `backend/package.json` (`dotenv`, `@nestjs/schematics`, `ts-loader`, `tsconfig-paths`), borré código sin importar (`notification-channel.interface.ts` y `dotColor`/`headerBg` en `STATUS_COLUMNS`) y aplané las subcarpetas de un solo archivo (`controllers/`, `services/`, `repositories/`) en `backend/src/modules/` para alinear los 4 módulos con la convención estándar de NestJS.
