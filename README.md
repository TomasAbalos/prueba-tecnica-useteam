# Gestión de incidencias + agente de voz Ana

Sistema para gestionar incidencias de un edificio de departamentos, dividido en dos pantallas que usan el mismo backend (NestJS) y la misma base de datos (MongoDB):

- `/incidencias` y `/incidencias/:id`: tablero Kanban con las columnas `Inicializado`, `En curso` y `Finalizado`. Permite crear incidencias, arrastrarlas entre estados, editar datos extra y cargar notas de gestión. Se actualiza en vivo por WebSockets.
- `/agents`: sección para hablar por voz con Ana (ElevenLabs Agents). Puede registrar incidencias nuevas devolviendo el código real (`INC-XXXX`) o consultar el estado y la última nota de una incidencia ya cargada.

## Levantar con Docker

Necesitás Docker Desktop y una API key de ElevenLabs.

```bash
cp .env.example .env
```

Editá `.env` y pegá tu clave en `ELEVENLABS_API_KEY`. Después corré:

```bash
docker compose up --build
```

Con eso levantan MongoDB, el backend y el frontend (Nginx hace proxy de `/api` y `/socket.io`):

- Tablero: `http://localhost:5173/incidencias`
- Agente Ana: `http://localhost:5173/agents`
- Swagger: `http://localhost:3000/api/docs`

Si dejás `ELEVENLABS_AGENT_ID` vacío, el backend busca o crea a Ana automáticamente por código la primera vez que se abre una sesión de voz. Si preferís crearla o actualizarla antes de forma manual:

```bash
docker compose exec backend npm run agent:setup:prod
```

## Correr en local (sin Docker)

Requisitos: Node 20+ y MongoDB corriendo (local o Atlas).

1. Copiá `.env.example` a `.env` en la raíz y completá `MONGODB_URI` y `ELEVENLABS_API_KEY`.
2. Backend:
   ```bash
   cd backend
   npm install
   npm run agent:setup
   npm run start:dev
   ```
3. Frontend (en otra terminal):
   ```bash
   cd frontend
   npm install
   npm run dev
   ```

El script `agent:setup` crea o actualiza las tools (`create_incident` y `get_incident_status`) y el agente Ana con los modelos requeridos (`gemini-3.5-flash`, `eleven_flash_v2_5` e idioma `es`), y al terminar imprime el `ELEVENLABS_AGENT_ID` para copiar al `.env`.

## Variables de entorno

Las variables están detalladas en `.env.example`:

- `PORT`: puerto del backend (por defecto `3000`).
- `MONGODB_URI`: URI de MongoDB (por defecto `mongodb://localhost:27017/incidencias`).
- `CORS_ORIGIN`: orígenes permitidos separados por coma (por defecto `http://localhost:5173`).
- `ELEVENLABS_API_KEY`: API key de ElevenLabs (solo la lee el backend, nunca llega al navegador).
- `ELEVENLABS_AGENT_ID`: opcional, el ID de Ana generado por `agent:setup`.
- `ELEVENLABS_VOICE_ID`: opcional, voz en español para Ana (si queda vacío elige una disponible).
- `VITE_API_URL` y `VITE_WS_URL`: URLs del backend para Vite en desarrollo o deploy separado.

## Tests

```bash
cd backend
npm test           # 23 tests unitarios (Jest)
npm run test:e2e   # 6 tests E2E con Supertest y mongodb-memory-server
```

## Endpoints principales (`/api/v1`)

La doc completa está en `/api/docs`:

- `GET /api/v1/health`: estado del servidor y conexión a MongoDB.
- `POST /api/v1/incidents`: crea una incidencia en `inicializado` con código `INC-XXXX`.
- `GET /api/v1/incidents`: lista incidencias con filtros (`status`, `urgency`, `source`, `search`) y paginación.
- `GET /api/v1/incidents/:id`: busca por código (`INC-0042`, `inc 42`, `42`) o por `_id`.
- `PATCH /api/v1/incidents/:id`: edita datos extra (mandar `""` borra campos opcionales con `$unset`).
- `PATCH /api/v1/incidents/:id/status`: cambia el estado.
- `POST /api/v1/incidents/:id/notes`: agrega una nota de gestión.
- `GET /api/v1/agents/status`: devuelve modelos e idioma configurados de Ana.
- `GET /api/v1/agents/signed-url`: devuelve una `signed_url` temporal de ElevenLabs.

## Decisiones técnicas

- **ODM (Mongoose)**: elegí `@nestjs/mongoose` porque encaja directo con NestJS, permite definir índices compuestos y subdocumentos para las notas, y hace simple el contador secuencial de códigos `INC-XXXX` con `$inc` atómico en una colección `counters`. Descarté Prisma porque en MongoDB es más limitado para `$inc`/`$unset` y documentos embebidos. Puse las queries en `IncidentsRepository` para separar Mongoose de `IncidentsService` y poder testear el servicio con mocks.
- **UI (Tailwind CSS v4 + lucide-react)**: en vez de sumar MUI o Ant Design, usé Tailwind con componentes base propios en `src/shared/ui/` y variables CSS para soportar modo claro y oscuro. El layout es responsive: sidebar fija en escritorio y menú drawer + barra inferior en celular.
- **Estado (TanStack Query + Zustand)**: casi todo el estado viene del servidor, así que TanStack Query se encarga de la caché, los optimistic updates al arrastrar tarjetas (con rollback si falla la API) y la sincronización con WebSockets. Zustand queda solo para filtros del tablero, toasts y tema, evitando armar Redux para algo chico.
- **Drag and drop (`@dnd-kit/core`)**: funciona bien en React 19 y StrictMode (a diferencia de `react-beautiful-dnd`, que ya no se mantiene). En móvil y en la vista de detalle también dejé un selector de estado para no depender del drag en pantallas chicas.
- **Agente de voz Ana**: para no exponer `ELEVENLABS_API_KEY` en el cliente, el frontend pide una `signed_url` al backend antes de abrir la sesión. Para consultar y guardar incidencias reales elegí Client Tools en `@elevenlabs/react` en lugar de webhooks desde ElevenLabs, porque así anda igual en `localhost` y en Docker sin necesitar ngrok. En el backend normalizo códigos que suelen venir mal transcritos por voz (`"42"`, `"inc 42"` -> `"INC-0042"`). La ruta `/agents` carga con `React.lazy` para no sumar el peso del SDK de audio al tablero.
- **Eventos y escalabilidad**: `IncidentsService` emite eventos internos con `@nestjs/event-emitter` (`incident.created`, `incident.status_changed`, `incident.updated`, `incident.note_added`) y `EventsGateway` los escucha para enviarlos por Socket.IO. Con esto, si más adelante hay que mandar un WhatsApp o un mail cuando cambia una incidencia (el modelo ya guarda `reporterPhone`), solo se agrega otro listener sin tocar el servicio principal. Para múltiples instancias del backend, `SocketIoAdapter` deja listo el lugar donde enchufar Redis. No agregué login para que sea directo probar `/incidencias` y `/agents`, aunque las rutas y `httpClient.ts` ya están separados por si a futuro se suma JWT y roles.

Si querés ver el detalle de cada cambio por versión y los diagramas de arquitectura:
- [docs/DECISIONES_Y_VERSIONES.md](./docs/DECISIONES_Y_VERSIONES.md)
- [docs/DIAGRAMAS.md](./docs/DIAGRAMAS.md)

## Estructura

```text
backend/
  src/
    common/filters/       GlobalExceptionFilter
    config/               validación de .env y CORS
    modules/
      agents/             módulo ElevenLabs, definición de Ana y script agent:setup
      events/             EventsGateway (Socket.IO) y SocketIoAdapter
      health/             healthcheck HTTP + MongoDB
      incidents/          controller, service, repository, dto, schemas, events y utils
  test/                   tests E2E
frontend/
  src/
    app/                  App (router + QueryClient) y Layout responsive
    shared/               httpClient, socketClient, stores (theme/toast) y UI base
    features/
      incidents/          Kanban, KPIs, modal de alta, detalle, hooks y realtime
      voice-agent/        pantalla /agents, Client Tools, chat en vivo y ondas de audio
docs/                     bitácora de versiones y diagramas Mermaid
docker-compose.yml
render.yaml
.env.example
```

## Deploy

Para usar el micrófono fuera de `localhost` hace falta HTTPS. Dejé listas las configs base para desplegarlo:

- **MongoDB Atlas**: cluster gratuito M0 -> copiar URI en `MONGODB_URI`.
- **Render (backend)**: usa `render.yaml` (`backend/Dockerfile`) con `MONGODB_URI`, `ELEVENLABS_API_KEY`, `ELEVENLABS_AGENT_ID` y `CORS_ORIGIN`.
- **Vercel (frontend)**: apuntar a la carpeta `frontend/` (incluye `vercel.json` para las rutas SPA) con `VITE_API_URL` y `VITE_WS_URL`.
