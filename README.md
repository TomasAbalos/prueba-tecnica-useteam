# Sistema de Gestión de Incidencias · Consorcio + Agente de Voz Ana

Sistema Full Stack para la gestión de incidencias de un edificio de departamentos (Prueba Técnica Full Stack · **useTeam**), compuesto por:

1. **Módulo 1 — Tablero Kanban (`/incidencias` y `/incidencias/:id`)**: gestión visual en tres columnas (`Inicializado`, `En curso`, `Finalizado`), Bento Grid operativo de KPIs, drag & drop persistido en MongoDB, edición de datos extra (con soporte para limpiar campos opcionales vía `$unset`), notas de gestión, tema **Claro / Oscuro** y actualización en **tiempo real por WebSockets**.
2. **Módulo 2 — Agente de voz Ana (`/agents`)**: asistente conversacional de voz bidireccional creado programáticamente con **ElevenLabs Agents** (`gemini-3.5-flash` + `eleven_flash_v2_5` + idioma `es`), visualizador de ondas de audio en vivo, chat sincronizado (Audio + Texto) y conexión a datos reales de MongoDB para registrar incidencias con código único (`INC-XXXX`) y consultar estados + última nota de gestión.

> **Documentación complementaria:**
> - Registro de decisiones técnicas por versiones (ADRs + auditoría QA): [docs/DECISIONES_Y_VERSIONES.md](./docs/DECISIONES_Y_VERSIONES.md)
> - Diagramas Mermaid (arquitectura, ERD, secuencias de voz y tiempo real): [docs/DIAGRAMAS.md](./docs/DIAGRAMAS.md)

---

## Cumplimiento de Requisitos y Puntos Extra

| Requisito | Estado | Detalle |
| :--- | :---: | :--- |
| Frontend React + Vite + TypeScript | ✅ | React 19 + Vite 6 + Tailwind CSS v4 (100% responsive + switch Claro/Oscuro) |
| Backend NestJS + TypeScript | ✅ | API REST `/api/v1`, DTOs validados, Swagger `/api/docs`, Repository Pattern |
| Base de datos MongoDB | ✅ | MongoDB 7 + Mongoose + contador atómico `INC-XXXX` + índices compuestos |
| Agente de voz Ana (ElevenLabs Agents) | ✅ | Creado por código (`agent:setup`) con `gemini-3.5-flash`, `eleven_flash_v2_5`, `es` |
| **Extra:** Docker Compose (`docker compose up`) + `.env.example` | ✅ | Multi-stage builds (`mongodb` + `backend` + `frontend` con Nginx reverse proxy) |
| **Extra:** Tests backend (unitarios + E2E) | ✅ | `23` tests unitarios (Jest) + `6` flujos E2E (Supertest + `mongodb-memory-server`) |
| **Extra:** Actualización en tiempo real | ✅ | `@nestjs/event-emitter` + Socket.IO (`incident:created`, `updated`, `status_changed`, `note_added`) |
| **Extra:** Deploy listo para HTTPS | ✅ | Blueprints incluidos (`render.yaml` + `frontend/vercel.json`) |

---

## Inicio Rápido con Docker Compose (1 comando)

### Requisitos
- [Docker Desktop](https://www.docker.com/products/docker-desktop/)
- API key de ElevenLabs

### Pasos
1. Copiá el archivo de variables de entorno:
   ```bash
   cp .env.example .env
   ```
2. Editá `.env` y pegá tu `ELEVENLABS_API_KEY`:
   ```env
   ELEVENLABS_API_KEY=tu_api_key_de_elevenlabs
   ```
   *(Podés dejar `ELEVENLABS_AGENT_ID` vacío: el backend crea/localiza a Ana automáticamente al iniciar la primera sesión, o podés ejecutar el script explícito abajo.)*
3. Levantá todo el stack (**MongoDB + Backend + Frontend**):
   ```bash
   docker compose up --build
   ```
4. Abrí en tu navegador:
   - **Tablero Kanban**: http://localhost:5173/incidencias
   - **Agente de voz Ana**: http://localhost:5173/agents
   - **Swagger / OpenAPI**: http://localhost:3000/api/docs
   - **Healthcheck**: http://localhost:3000/api/v1/health

### Crear o actualizar el agente Ana por código (script idempotente)
El script CLI crea (o actualiza si ya existe) las Client Tools (`create_incident`, `get_incident_status`) y el agente **Ana** con los modelos obligatorios (`gemini-3.5-flash`, `eleven_flash_v2_5`, `es`):

```bash
# En desarrollo local:
cd backend
npm run agent:setup

# O dentro de Docker:
docker compose exec backend npm run agent:setup:prod
```

Al finalizar, imprime el `ELEVENLABS_AGENT_ID` generado para fijarlo en `.env`.

---

## Desarrollo Local (sin Docker)

### Requisitos
- Node.js v20+
- MongoDB local en `mongodb://localhost:27017/incidencias` (o MongoDB Atlas)

### 1. Variables de entorno
Copiá `.env.example` a `.env` en la raíz y completá `MONGODB_URI` y `ELEVENLABS_API_KEY`.

### 2. Backend (NestJS)
```bash
cd backend
npm install
npm run agent:setup   # crea/actualiza a Ana por código en ElevenLabs
npm run start:dev     # escucha en http://localhost:3000/api/v1
```

### 3. Frontend (React + Vite)
```bash
cd frontend
npm install
npm run dev           # escucha en http://localhost:5173
```

---

## Cómo Probar Ambos Módulos de Punta a Punta

1. Abrí dos pestañas lado a lado: `http://localhost:5173/incidencias` y `http://localhost:5173/agents`.
2. **Caso 1 — Registrar incidencia con Ana**:
   - En `/agents`, tocá **"Hablar con Ana"**, habilitá el micrófono y decile por ejemplo: *"Hola Ana, soy Juan Pérez del 5° A y tengo una filtración de agua en el baño."*
   - Ana pide o infiere la urgencia (`alta`), ejecuta la tool `create_incident` contra NestJS/MongoDB y te informa el número real **`INC-0001`**.
   - En ese mismo instante, la tarjeta aparece en la columna **Inicializado** del tablero vía WebSocket (con badge `Ana` y toast de notificación).
3. **Gestión en el tablero (`/incidencias` y `/incidencias/:id`)**:
   - Arrastrá `INC-0001` a **En curso** (o usá el selector rápido en móvil/detalle) y recargá para verificar persistencia en MongoDB.
   - Entrá a **Detalle →**, agregá una nota de gestión (ej. *"María (Admin): Se coordinó plomero para hoy a las 16:00"*) y editá o limpiá campos opcionales.
4. **Caso 2 — Consultar estado con Ana**:
   - Volvé a `/agents` y preguntale: *"Ana, tengo la incidencia INC-0001, ¿en qué estado está?"* → responde **En curso** y comparte la última nota de gestión.
   - Probá preguntar por una inexistente (ej. `INC-9999`) → Ana informa que no existe y ofrece registrar una nueva.

---

## Variables de Entorno

| Variable | Requerida | Descripción | Ejemplo |
| :--- | :---: | :--- | :--- |
| `PORT` | No | Puerto del backend NestJS | `3000` |
| `MONGODB_URI` | Sí | URI de conexión a MongoDB | `mongodb://localhost:27017/incidencias` |
| `CORS_ORIGIN` | No | Orígenes permitidos (separados por coma) | `http://localhost:5173` |
| `ELEVENLABS_API_KEY` | Sí | API key privada de ElevenLabs (**solo backend**) | `sk_...` |
| `ELEVENLABS_AGENT_ID` | No | ID de Ana generado por `agent:setup` (auto-provisiona si falta) | `agent_...` |
| `ELEVENLABS_VOICE_ID` | No | Voz específica en español para Ana (auto-selecciona si falta) | `FGY2WhTYpPnrIDTdsKH5` |
| `VITE_API_URL` | No | URL base de la API REST para Vite | `http://localhost:3000/api/v1` |
| `VITE_WS_URL` | No | URL del servidor Socket.IO para Vite | `http://localhost:3000` |

---

## Endpoints de la API REST (`/api/v1`)

Documentación interactiva disponible en **`/api/docs`** (Swagger).

| Método | Ruta | Descripción |
| :--- | :--- | :--- |
| `GET` | `/api/v1/health` | Healthcheck del servicio y estado real de conexión a MongoDB |
| `POST` | `/api/v1/incidents` | Crear incidencia en estado `inicializado` con código atómico `INC-XXXX` |
| `GET` | `/api/v1/incidents` | Listar incidencias con filtros (`status`, `urgency`, `source`, `search`) y paginación (`page`, `limit`) |
| `GET` | `/api/v1/incidents/:id` | Consultar detalle por código (`INC-0042`, `inc 42`, `42`) o `_id` |
| `PATCH` | `/api/v1/incidents/:id` | Editar datos extra (`unit`, `reporterName`, `reason`, `urgency`, `assignedTo`, `category`, `reporterPhone`, `reporterEmail`; `""` limpia campos opcionales) |
| `PATCH` | `/api/v1/incidents/:id/status` | Cambiar estado (`inicializado`, `en_curso`, `finalizado`) |
| `POST` | `/api/v1/incidents/:id/notes` | Agregar nota de gestión (`author`, `content`, `nextSteps?`) |
| `GET` | `/api/v1/agents/status` | Metadatos seguros del agente Ana (modelos, idioma, estado de configuración) |
| `GET` | `/api/v1/agents/signed-url` | Genera una `signed_url` temporal de ElevenLabs sin exponer la API key |

---

## Tests (Backend)

```bash
cd backend

# 23 tests unitarios (IncidentsService, AgentsService, EventsGateway, HealthController y normalizador de voz)
npm test

# 6 flujos E2E completos (Supertest + MongoDB 7 real en memoria con mongodb-memory-server)
npm run test:e2e
```

---

## Arquitectura y Decisiones Técnicas

### Arquitectura General
Se eligió un **Monolito Modular Orientado a Eventos** en el backend (NestJS) y una arquitectura **Feature-Based** en el frontend (React + Vite), evitando la sobre-ingeniería de microservicios pero manteniendo fronteras limpias que facilitan escalar el sistema:

```text
Frontend (React + Vite · Feature-Based)
  ├── /incidencias & /incidencias/:id  ──HTTP/WS──► Backend NestJS (Monolito Modular)
  └── /agents (ElevenLabs React SDK)   ──WSS──────► ElevenLabs Agents (Ana)
          └─ Client Tools (create_incident / get_incident_status) ──HTTP──► NestJS ──► MongoDB 7

Flujo interno en Backend (NestJS):
  DTO + ValidationPipe → Controller → Service → Repository → MongoDB
                                         │
                                    EventEmitter2 (eventos de dominio)
                                         ├──► EventsGateway (Socket.IO tiempo real)
                                         └──► [Futuro] WhatsApp / Email / Webhooks
```

### Elección de Librerías (Justificación)

| Categoría | Elección | Por qué se eligió | Alternativas descartadas |
| :--- | :--- | :--- | :--- |
| **ODM (MongoDB)** | **Mongoose** (`@nestjs/mongoose`) + Repository Pattern | Integración nativa con NestJS, índices compuestos declarativos, subdocumentos embebidos (`notes[]`) y soporte directo para `$inc` atómico (`counters`) evitando colisiones en `INC-XXXX`. Encapsularlo en `IncidentsRepository` facilita tests unitarios. | *Prisma* (más limitado en MongoDB para `$inc`, `$unset` y subdocumentos) y *driver nativo* (exceso de boilerplate). |
| **UI y Estilos** | **Tailwind CSS v4** + `lucide-react` + Design Tokens CSS | Bundle muy liviano (`~7 KB` CSS gzip), diseño **Bento Grid & Editorial limpio**, 100% responsive (sidebar fija en desktop + drawer/bottom-bar en móvil) y switch **Claro / Oscuro** desde variables CSS semánticas en `index.css`. | *MUI / Ant Design* (bundles más pesados y estética rígida para personalizar un Kanban + estudio de voz). |
| **Manejo de Estado** | **TanStack Query** + **Zustand** | Separación clara entre **server state** (TanStack Query: caché, optimistic updates con rollback en drag & drop, sync con Socket.IO, sin reintentos en `4xx`) y **client UI state** (Zustand: filtros, tema y toasts). | *Redux Toolkit* (boilerplate innecesario cuando la mayoría del estado vive en MongoDB). |
| **Drag & Drop** | **`@dnd-kit/core`** | Estándar moderno compatible con React 19 y `StrictMode`, liviano y accesible. Se combina con `PointerSensor` (`distance: 6`) y `DragOverlay` sin anidar elementos interactivos, más selector rápido de estado en móvil y detalle. | *`react-beautiful-dnd`* (deprecada por Atlassian). |

### Decisiones Clave del Agente de Voz Ana y Escalabilidad
- **Token Broker (`signed_url`)**: `ELEVENLABS_API_KEY` vive exclusivamente en el backend; el frontend pide `GET /api/v1/agents/signed-url` para abrir la sesión WebSocket.
- **Client Tools en vez de Server Webhooks**: `create_incident` y `get_incident_status` se ejecutan desde `@elevenlabs/react` contra nuestra API REST real, funcionando igual en `localhost`, `docker compose up` y producción sin túneles como ngrok.
- **Audio + Chat en tiempo real + Ondas `<canvas>`**: se activaron `internal_tentative_agent_response` y `agent_response_correction` con deduplicación compuesta (`${role}:${event_id}`), junto a un visualizador de frecuencias nativo conectado a `getOutputByteFrequencyData()` / `getInputByteFrequencyData()`.
- **Normalización tolerante a voz**: `normalizeIncidentCode` interpreta `"42"`, `"inc 42"` o `"INC-0042"` como `"INC-0042"`.
- **Code-splitting (`React.lazy`)**: el SDK de voz solo se descarga al entrar en `/agents`, manteniendo liviano `/incidencias`.
- **Escalabilidad (WhatsApp, RBAC y multi-instancia)**:
  - *Notificaciones futuras (WhatsApp / Email)*: `IncidentsService` emite eventos de dominio (`incident.status_changed` con `previousStatus` y `newStatus`) y el esquema ya guarda `reporterPhone`; sumar WhatsApp es agregar un listener `@OnEvent` sin tocar `IncidentsService` (Open/Closed).
  - *Roles / Autenticación*: se omitió login deliberadamente para agilizar la evaluación; las rutas separadas (`/incidencias` vs `/agents`) y `httpClient.ts` centralizado permiten añadir JWT + RBAC (`ADMIN` / `VECINO`) en una sola capa.
  - *Escalado horizontal*: backend stateless y `SocketIoAdapter` listo para conectar `@socket.io/redis-adapter`.

---

## Estructura del Proyecto

```text
.
├── backend/
│   ├── src/
│   │   ├── common/filters/      # GlobalExceptionFilter (HTTP + Mongoose)
│   │   ├── config/              # env.validation.ts y cors.util.ts
│   │   └── modules/
│   │       ├── agents/          # agents.{module,controller,service}.ts, clients/, definitions/, scripts/
│   │       ├── events/          # events.{module,gateway}.ts, adapters/socket-io.adapter.ts
│   │       ├── health/          # health.{module,controller}.ts (check real de MongoDB)
│   │       └── incidents/       # incidents.{module,controller,service,repository}.ts, dto/, schemas/, enums/, events/, utils/
│   ├── test/                    # Suite E2E (Supertest + mongodb-memory-server)
│   └── Dockerfile
├── frontend/
│   ├── src/
│   │   ├── app/                 # App.tsx (Router, QueryClient, lazy routes) y Layout.tsx (Sidebar + Drawer)
│   │   ├── shared/              # httpClient, socketClient, themeStore, toastStore y primitivos UI
│   │   └── features/
│   │       ├── incidents/       # Bento KPIs, Kanban, Cards, CreateModal, DetailPage, hooks y realtime
│   │       └── voice-agent/     # /agents, AudioWaveformVisualizer (<canvas>), Client Tools y chat en vivo
│   ├── nginx.conf               # SPA fallback, gzip + reverse proxy /api y /socket.io
│   ├── vercel.json              # SPA rewrites para Vercel
│   └── Dockerfile
├── docs/
│   ├── DECISIONES_Y_VERSIONES.md  # Bitácora ADR completa por versiones + auditoría QA
│   └── DIAGRAMAS.md               # Diagramas Mermaid de arquitectura, ERD y secuencias
├── docker-compose.yml
├── render.yaml
└── .env.example
```

---

## Deploy en Producción (HTTPS)

> **Importante**: los navegadores exigen **HTTPS** (o `localhost`) para habilitar el micrófono.

1. **Base de datos (MongoDB Atlas)**: crear un cluster gratuito M0 y copiar la URI en `MONGODB_URI`.
2. **Backend (Render)**: importar el repositorio (detecta `render.yaml` + `backend/Dockerfile`) y cargar `MONGODB_URI`, `ELEVENLABS_API_KEY`, `ELEVENLABS_AGENT_ID` y `CORS_ORIGIN=https://<tu-frontend>.vercel.app`.
3. **Frontend (Vercel)**: importar la carpeta `frontend/` (`vercel.json` ya configurado) con:
   - `VITE_API_URL=https://<tu-backend>.onrender.com/api/v1`
   - `VITE_WS_URL=https://<tu-backend>.onrender.com`
