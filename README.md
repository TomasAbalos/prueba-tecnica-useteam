# Sistema de Gestión de Incidencias · Consorcio + Agente de Voz Ana

Sistema Full Stack para la gestión de incidencias de un edificio de departamentos, compuesto por:
1. **Tablero Kanban (`/incidencias` y `/incidencias/:id`)**: gestión visual en tres columnas (`Inicializado`, `En curso`, `Finalizado`), drag & drop con persistencia en MongoDB, edición de datos extra, notas de gestión y actualización en **tiempo real por WebSockets**.
2. **Agente de voz Ana (`/agents`)**: asistente conversacional de voz bidireccional construido con **ElevenLabs Agents** (`gemini-3.5-flash` + `eleven_flash_v2_5` + idioma `es`), conectado a datos reales del backend para registrar incidencias con código único (`INC-XXXX`) y consultar estados + última nota de gestión.

---

## Stack Tecnológico

| Capa | Tecnología |
| :--- | :--- |
| **Frontend** | React 19 + Vite 6 + TypeScript + Tailwind CSS v4 |
| **Backend** | NestJS 11 + TypeScript + Swagger/OpenAPI |
| **Base de datos** | MongoDB 7 + Mongoose (con Patrón Repository) |
| **Tiempo real** | Socket.IO + `@nestjs/event-emitter` |
| **Agente de voz** | ElevenLabs Agents API + `@elevenlabs/react` |
| **Testing** | Jest (unitarios) + Supertest + `mongodb-memory-server` (E2E) |
| **Infraestructura** | Docker Compose multi-stage + Nginx reverse proxy |

---

## Inicio Rápido con Docker Compose (1 comando)

### Requisitos
- [Docker Desktop](https://www.docker.com/products/docker-desktop/)
- Una API key válida de ElevenLabs

### Pasos
1. Copiá el archivo de variables de entorno:
   ```bash
   cp .env.example .env
   ```
2. Editá `.env` y completá `ELEVENLABS_API_KEY`:
   ```env
   ELEVENLABS_API_KEY=tu_api_key_de_elevenlabs
   ```
   *(Opcional: podés dejar `ELEVENLABS_AGENT_ID` vacío — el backend provisiona/localiza a Ana automáticamente al primer inicio de sesión, o podés ejecutar el script de setup abajo.)*
3. Levantá todo el stack (**MongoDB + Backend + Frontend**):
   ```bash
   docker compose up --build
   ```
4. Abrí en tu navegador:
   - **Tablero Kanban**: http://localhost:5173/incidencias
   - **Agente de voz Ana**: http://localhost:5173/agents
   - **Swagger / OpenAPI**: http://localhost:3000/api/docs
   - **Healthcheck**: http://localhost:3000/api/v1/health

### Crear / actualizar el agente Ana por código (opcional explícito)
El proyecto incluye un script CLI idempotente que crea (o actualiza si ya existe) las Client Tools (`create_incident` y `get_incident_status`) y el agente **Ana** con los modelos obligatorios (`gemini-3.5-flash`, `eleven_flash_v2_5`, `es`):

```bash
# En desarrollo local:
cd backend
npm run agent:setup

# O dentro de Docker:
docker compose exec backend npm run agent:setup:prod
```

El script imprime el `ELEVENLABS_AGENT_ID` generado para que puedas fijarlo en `.env`.

---

## Desarrollo Local (sin Docker)

### Requisitos
- Node.js v20+
- MongoDB local en `mongodb://localhost:27017/incidencias` (o MongoDB Atlas)

### 1. Variables de entorno
Copiá `.env.example` a `.env` en la raíz y configurá `MONGODB_URI` y `ELEVENLABS_API_KEY`.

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
| `GET` | `/api/v1/health` | Healthcheck del servicio y conexión a MongoDB |
| `POST` | `/api/v1/incidents` | Crear incidencia en estado `inicializado` con código atómico `INC-XXXX` |
| `GET` | `/api/v1/incidents` | Listar incidencias con filtros (`status`, `urgency`, `source`, `search`) y paginación (`page`, `limit`) |
| `GET` | `/api/v1/incidents/:id` | Consultar detalle por código (`INC-0042`, `inc 42`, `42`) o `_id` |
| `PATCH` | `/api/v1/incidents/:id` | Editar datos de la incidencia y campos extra (`assignedTo`, `category`, `reporterPhone`, etc.) |
| `PATCH` | `/api/v1/incidents/:id/status` | Cambiar estado (`inicializado`, `en_curso`, `finalizado`) |
| `POST` | `/api/v1/incidents/:id/notes` | Agregar nota de gestión (`author`, `content`, `nextSteps?`) |
| `GET` | `/api/v1/agents/status` | Metadatos seguros del agente Ana (modelos, idioma, estado de configuración) |
| `GET` | `/api/v1/agents/signed-url` | Genera una `signed_url` temporal de ElevenLabs sin exponer la API key |

---

## Tests (Backend)

```bash
cd backend

# Tests unitarios (servicios, normalizador de códigos de voz, gateway WebSocket y módulo ElevenLabs)
npm test

# Tests E2E completos (Supertest + MongoDB real en memoria con mongodb-memory-server)
npm run test:e2e
```

---

## Decisiones Técnicas y Escalabilidad

El registro completo de decisiones arquitectónicas versión por versión (ADRs con alternativas evaluadas y descartadas) se encuentra en [docs/DECISIONES_Y_VERSIONES.md](./docs/DECISIONES_Y_VERSIONES.md). A continuación se resumen las elecciones principales:

### 1. ODM: Mongoose (`@nestjs/mongoose`) + Patrón Repository
- **Por qué**: integración nativa con NestJS, esquemas con índices compuestos (`{ status: 1, createdAt: -1 }`, `{ urgency: 1, status: 1 }`, `{ unit: 1, createdAt: -1 }`), subdocumentos embebidos para `notes[]`, y soporte directo de operaciones atómicas `$inc` sobre la colección `counters` para garantizar códigos secuenciales `INC-0001` sin colisiones bajo concurrencia.
- **Escalabilidad**: encapsular las queries en `IncidentsRepository` desacopla la lógica de negocio del ODM y simplifica los tests unitarios.

### 2. UI: Tailwind CSS v4 + `lucide-react` + Design Tokens Bento Grid & Editorial
- **Por qué**: bundle muy liviano, control visual total sobre el Kanban y la consola de voz, sin arrastrar librerías pesadas como MUI o Ant Design. Los primitivos (`Badge`, `Button`, `Modal`, `ToastContainer`, `ErrorBoundary`) viven centralizados en `src/shared/ui/` sobre variables CSS semánticas que habilitan **Editorial Claro / Oscuro** y diseño **100% responsive** (sidebar fija en desktop + drawer y barra inferior en móvil).

### 3. Manejo de Estado: TanStack Query + Zustand
- **Por qué**: separación limpia entre **server state** (`@tanstack/react-query`: caché, loading/error, optimistic updates con rollback en el drag & drop y sincronización con Socket.IO) y **client UI state** (`Zustand`: filtros activos, tema claro/oscuro y notificaciones en vivo), evitando el boilerplate de Redux Toolkit.

### 4. Drag & Drop: `@dnd-kit/core`
- **Por qué**: estándar moderno en React 18/19, liviano, accesible y compatible con `StrictMode` (a diferencia de la deprecada `react-beautiful-dnd`). Se combina con `PointerSensor` (`distance: 6`) y `DragOverlay` para no interferir con los clics hacia el detalle, además de ofrecer un selector rápido de estado en móvil y en `/incidencias/:id`.

### 5. Agente de Voz Ana: Client Tools + `signed_url` + Normalización tolerante a voz
- **Seguridad**: el frontend solicita `GET /api/v1/agents/signed-url` al backend NestJS; `ELEVENLABS_API_KEY` jamás llega al navegador.
- **Client Tools (`@elevenlabs/react`)**: Ana ejecuta `create_incident` y `get_incident_status` a través del cliente contra nuestra API REST real. Esto permite que funcione **100% en `localhost`, Docker Compose y producción** sin túneles externos (como ngrok) y usando siempre datos reales de MongoDB.
- **Audio + Chat en tiempo real + Ondas `<canvas>`**: se muestran respuestas en vivo mientras Ana habla junto a un visualizador de frecuencias reactivo nativo (`AudioWaveformVisualizer`).
- **Robustez para voz**: el backend normaliza entradas transcritas como `"42"`, `"inc 42"` o `"INC-0042"` al formato oficial `INC-0042` antes de buscar en MongoDB.
- **Performance**: `/agents` se carga con `React.lazy`, manteniendo el bundle inicial de `/incidencias` liviano.

### 6. Arquitectura Orientada a Eventos y Escalabilidad (WhatsApp / RBAC / Multi-instancia)
- `IncidentsService` **no** conoce a WebSockets ni a canales externos: solo emite eventos de dominio tipados (`incident.created`, `incident.updated`, `incident.status_changed` con `previousStatus`/`newStatus`, `incident.note_added`) vía `@nestjs/event-emitter`.
- `EventsGateway` (Socket.IO) es el primer consumidor de esos eventos.
- **Cómo sumar notificaciones por WhatsApp mañana**: el esquema `Incident` ya contempla `reporterPhone` y el evento `incident.status_changed` entrega `previousStatus` y `newStatus`. Agregar un módulo de WhatsApp/Email consiste únicamente en crear un listener `@OnEvent('incident.status_changed')` sin modificar `IncidentsService` (Principio Open/Closed).
- **Acceso directo y futuro RBAC**: se omitió login deliberadamente para agilizar la evaluación de `/incidencias` y `/agents`; la separación por rutas/módulos y el cliente HTTP centralizado (`httpClient.ts`) permiten sumar JWT + roles (`ADMIN` / `VECINO`) sin refactorizar el dominio.
- **Escalado horizontal**: `SocketIoAdapter` centraliza la configuración de Socket.IO y sirve como punto único para enchufar `@socket.io/redis-adapter` si se despliegan múltiples réplicas del backend.

---

## Estructura del Proyecto

```text
.
├── backend/
│   ├── src/
│   │   ├── common/          # Filtro global de excepciones HTTP/Mongoose
│   │   ├── config/          # Validación de variables de entorno y CORS
│   │   └── modules/
│   │       ├── agents/      # ElevenLabsClient, definición de Ana, signed-url y script agent:setup
│   │       ├── events/      # SocketIoAdapter y EventsGateway (@OnEvent -> WebSockets)
│   │       ├── health/      # Healthcheck /api/v1/health (con verificación real de MongoDB)
│   │       └── incidents/   # Controller, Service, Repository, Schemas, DTOs, Eventos y Utils
│   ├── test/                # Suite E2E (Supertest + mongodb-memory-server)
│   └── Dockerfile
├── frontend/
│   ├── src/
│   │   ├── app/             # Router, Layout responsive (Sidebar + Drawer), QueryClient y code-splitting
│   │   ├── shared/          # httpClient, socketClient, themeStore, toastStore y primitivos UI
│   │   └── features/
│   │       ├── incidents/   # Bento KPIs, Kanban, Cards, CreateModal, DetailPage, hooks y realtime
│   │       └── voice-agent/ # Estudio de voz /agents, ondas <canvas>, Client Tools y chat en vivo
│   ├── nginx.conf           # SPA fallback, gzip + reverse proxy /api y /socket.io
│   ├── vercel.json          # SPA rewrites para Vercel
│   └── Dockerfile
├── docs/
│   ├── DECISIONES_Y_VERSIONES.md  # Bitácora ADR completa por versiones
│   └── DIAGRAMAS.md               # Diagramas Mermaid de arquitectura, ERD y secuencias
├── docker-compose.yml
├── render.yaml
└── .env.example
```

---

## Deploy en Producción (HTTPS)

> **Importante**: los navegadores exigen **HTTPS** (o `localhost`) para conceder acceso al micrófono.

1. **Base de datos**: crear un cluster gratuito en **MongoDB Atlas** y copiar el `MONGODB_URI`.
2. **Backend (Render)**: importar el repositorio (detecta automáticamente `render.yaml` + `backend/Dockerfile`) y cargar `MONGODB_URI`, `ELEVENLABS_API_KEY`, `ELEVENLABS_AGENT_ID` y `CORS_ORIGIN=https://<tu-frontend>.vercel.app`.
3. **Frontend (Vercel)**: importar la carpeta `frontend/` (`vercel.json` ya configurado) con:
   - `VITE_API_URL=https://<tu-backend>.onrender.com/api/v1`
   - `VITE_WS_URL=https://<tu-backend>.onrender.com`
