# Gestión de Incidencias + Agente de Voz Ana

Sistema full stack para gestionar incidencias de un edificio de departamentos.

Tiene dos módulos conectados al mismo backend y a la misma base MongoDB:
- **`/incidencias` y `/incidencias/:id`**: tablero Kanban (`Inicializado`, `En curso`, `Finalizado`) para la administración, con drag & drop, creación manual, vista de detalle editable, notas de gestión y sincronización en tiempo real por WebSockets.
- **`/agents`**: sección donde vecinos e inquilinos hablan por voz con **Ana** (armada con ElevenLabs Agents) para reportar una incidencia nueva y recibir su código real (`INC-XXXX`), o consultar el estado y la última nota de una ya cargada.

---

## Cómo correrlo

### Con Docker Compose (recomendado)

Requisitos: Docker Desktop y una API key de ElevenLabs.

1. Crear el archivo `.env` a partir del ejemplo:
   ```bash
   cp .env.example .env
   ```
2. Cargar la `ELEVENLABS_API_KEY` en `.env`:
   ```env
   ELEVENLABS_API_KEY=tu_api_key
   ```
   Si dejás `ELEVENLABS_AGENT_ID` vacío, el backend busca o crea a Ana automáticamente la primera vez que se solicita una sesión. Si preferís crearla antes manualmente, tenés el script `agent:setup` abajo.
3. Levantar MongoDB, backend y frontend:
   ```bash
   docker compose up --build
   ```

Queda disponible en:
- Tablero Kanban: `http://localhost:5173/incidencias`
- Agente de voz Ana: `http://localhost:5173/agents`
- Swagger de la API: `http://localhost:3000/api/docs`
- Healthcheck: `http://localhost:3000/api/v1/health`

### En local sin Docker

Requisitos: Node.js 20+ y una instancia de MongoDB corriendo (local o Atlas).

1. Copiar `.env.example` a `.env` en la raíz y completar `MONGODB_URI` y `ELEVENLABS_API_KEY`.
2. Levantar el backend:
   ```bash
   cd backend
   npm install
   npm run agent:setup
   npm run start:dev
   ```
3. En otra terminal, levantar el frontend:
   ```bash
   cd frontend
   npm install
   npm run dev
   ```

### Crear o actualizar a Ana por código

El script crea (o actualiza si ya existe) las dos Client Tools (`create_incident` y `get_incident_status`) y el agente Ana usando los modelos pedidos (`gemini-3.5-flash`, `eleven_flash_v2_5` e idioma `es`):

```bash
# Local
cd backend && npm run agent:setup

# Dentro de Docker
docker compose exec backend npm run agent:setup:prod
```

Al terminar imprime el `ELEVENLABS_AGENT_ID` para guardarlo en `.env`.

---

## Variables de entorno

| Variable | Obligatoria | Uso | Ejemplo |
| :--- | :---: | :--- | :--- |
| `PORT` | No | Puerto del backend NestJS | `3000` |
| `MONGODB_URI` | Sí | Conexión a MongoDB | `mongodb://localhost:27017/incidencias` |
| `CORS_ORIGIN` | No | Orígenes habilitados (separados por coma) | `http://localhost:5173` |
| `ELEVENLABS_API_KEY` | Sí | API key de ElevenLabs (solo la usa el backend) | `sk_...` |
| `ELEVENLABS_AGENT_ID` | No | ID del agente Ana (se autogenera si está vacío) | `agent_...` |
| `ELEVENLABS_VOICE_ID` | No | Voz puntual en español (si falta, elige una automáticamente) | `FGY2WhTYpPnrIDTdsKH5` |
| `VITE_API_URL` | No | URL base de la API para el frontend | `http://localhost:3000/api/v1` |
| `VITE_WS_URL` | No | URL de Socket.IO para el frontend | `http://localhost:3000` |

---

## Flujo para probarlo

1. Abrir `/incidencias` y `/agents` en dos pestañas.
2. En `/agents`, tocar **Hablar con Ana**, aceptar el micrófono y contar un problema (por ejemplo: *"Hola Ana, soy Juan Pérez del 5° A y tengo una filtración de agua en el baño"*).
3. Ana consulta o infiere la urgencia, registra la incidencia en MongoDB y devuelve el código real (`INC-0001`). La tarjeta aparece sola en la columna **Inicializado** del tablero sin recargar la página.
4. Arrastrar `INC-0001` a **En curso** (en celular se puede mover con el selector de la tarjeta), entrar al detalle (`/incidencias/INC-0001`), cargar una nota de gestión y editar o borrar cualquier campo opcional.
5. Volver a `/agents` y preguntarle a Ana por `INC-0001`: informa el estado actual y la última nota cargada. Si se pregunta por un código que no existe (`INC-9999`), avisa y ofrece cargar una nueva.

---

## API REST (`/api/v1`)

La documentación interactiva queda expuesta en `/api/docs`.

| Método | Endpoint | Qué hace |
| :--- | :--- | :--- |
| `GET` | `/api/v1/health` | Verifica el servidor y la conexión con MongoDB |
| `POST` | `/api/v1/incidents` | Crea una incidencia en `inicializado` con código secuencial `INC-XXXX` |
| `GET` | `/api/v1/incidents` | Lista incidencias con filtros (`status`, `urgency`, `source`, `search`) y paginación |
| `GET` | `/api/v1/incidents/:id` | Busca por código (`INC-0042`, `inc 42`, `42`) o por `_id` de MongoDB |
| `PATCH` | `/api/v1/incidents/:id` | Edita campos y datos extra (enviar `""` limpia campos opcionales con `$unset`) |
| `PATCH` | `/api/v1/incidents/:id/status` | Cambia el estado (`inicializado`, `en_curso`, `finalizado`) |
| `POST` | `/api/v1/incidents/:id/notes` | Agrega una nota de gestión (`author`, `content`, `nextSteps`) |
| `GET` | `/api/v1/agents/status` | Devuelve modelos e idioma configurados de Ana sin exponer credenciales |
| `GET` | `/api/v1/agents/signed-url` | Pide una `signed_url` temporal a ElevenLabs para abrir la sesión de voz |

---

## Tests

```bash
cd backend

# 23 tests unitarios (servicios, normalizador de códigos, gateway WS y módulo ElevenLabs)
npm test

# 6 tests E2E contra un MongoDB 7 real en memoria (Supertest + mongodb-memory-server)
npm run test:e2e
```

---

## Decisiones técnicas y arquitectura

### Por qué elegí cada librería

- **ODM — Mongoose (`@nestjs/mongoose`)**: tiene soporte directo en NestJS, permite declarar índices compuestos y subdocumentos embebidos (`notes[]`) sin fricción, y resuelve muy bien el contador secuencial atómico de códigos `INC-XXXX` usando `findOneAndUpdate` con `$inc` en una colección `counters`. Descarté Prisma porque en MongoDB todavía es más rígido con `$inc`/`$unset` y subdocumentos embebidos. Encapsulé las queries en `IncidentsRepository` para que `IncidentsService` no dependa directo de Mongoose y sea fácil de testear con mocks.
- **UI — Tailwind CSS v4 + `lucide-react`**: preferí evitar librerías pesadas como MUI o Ant Design para tener control total del layout del Kanban y de la pantalla de voz, manteniendo el CSS final liviano (~7 KB gzip). Armé los componentes base en `src/shared/ui/` sobre variables CSS semánticas (`index.css`), lo que simplificó sumar el switch de tema Claro/Oscuro y adaptar el diseño a celular, tablet y escritorio (sidebar fija en desktop, drawer y barra inferior en móvil).
- **Estado — TanStack Query + Zustand**: como casi todo el estado vive en el backend, TanStack Query resuelve caché, loading/errores, optimistic updates con rollback al mover tarjetas y sincronización con WebSockets (desactivando reintentos automáticos en respuestas `4xx`). Para el estado puramente de interfaz (filtros del tablero, toasts y tema) usé Zustand en lugar de Redux Toolkit, que hubiese agregado bastante código innecesario para este alcance.
- **Drag & Drop — `@dnd-kit/core`**: funciona bien con React 19 y `StrictMode`, a diferencia de `react-beautiful-dnd` que está deprecada. Lo configuré con `PointerSensor` (`distance: 6`) y `DragOverlay`, separando la zona arrastrable del footer de cada tarjeta para no anidar enlaces dentro de elementos con `role="button"`. En pantallas chicas se suma un selector de estado por tarjeta para no tener que arrastrar haciendo scroll.

### Cómo está armado el sistema y por qué

- **Backend modular desacoplado por eventos**: en lugar de dividir esto en microservicios sin necesidad, armé un backend modular en NestJS (`incidents`, `agents`, `events`, `health`). `IncidentsService` no conoce a Socket.IO: solo emite eventos internos con `@nestjs/event-emitter` (`incident.created`, `incident.status_changed` con estado anterior y nuevo, `incident.updated`, `incident.note_added`). `EventsGateway` escucha esos eventos y avisa al tablero por WebSocket. Si mañana hay que mandar un WhatsApp o un mail cuando cambia una incidencia (el esquema ya guarda `reporterPhone`), basta con sumar otro listener de esos eventos sin tocar `IncidentsService`. Si el backend escala a varias instancias, `SocketIoAdapter` ya centraliza la configuración para enchufar `@socket.io/redis-adapter`.
- **Seguridad y Client Tools en ElevenLabs**: la API key de ElevenLabs nunca sale del backend; el frontend pide una `signed_url` temporal a `/api/v1/agents/signed-url`. Para conectar a Ana con MongoDB elegí **Client Tools** en `@elevenlabs/react` en lugar de webhooks desde los servidores de ElevenLabs: de esta forma funciona igual en `localhost`, en `docker compose up` y en producción, sin depender de ngrok ni exponer puertos locales. Además, `normalizeIncidentCode` acepta variantes de transcripción de voz como `"42"`, `"inc 42"` o `"INC-0042"`.
- **Chat en vivo + visualizador de audio**: en `/agents` el chat muestra en tiempo real lo que dice el vecino y lo que responde Ana (usando deduplicación por `${role}:${event_id}`, respuestas tentativas y correcciones por interrupción), acompañado por un `<canvas>` conectado directo a `getInputByteFrequencyData()` y `getOutputByteFrequencyData()` del SDK. La ruta `/agents` carga con `React.lazy` para que el bundle de audio no penalice la carga del tablero.
- **Acceso directo a ambas rutas**: dejé `/incidencias` y `/agents` sin pantalla de login para que sea rápido probar ambos flujos de punta a punta. La separación por features y el `httpClient` centralizado dejan el terreno armado si en producción se quiere sumar JWT y roles (`admin` / `vecino`).

Si querés ver el historial detallado de cómo se fue tomando cada decisión versión por versión y los diagramas de arquitectura:
- [docs/DECISIONES_Y_VERSIONES.md](./docs/DECISIONES_Y_VERSIONES.md)
- [docs/DIAGRAMAS.md](./docs/DIAGRAMAS.md)

---

## Estructura del repositorio

```text
.
├── backend/
│   ├── src/
│   │   ├── common/filters/      # GlobalExceptionFilter (HTTP y errores de Mongoose)
│   │   ├── config/              # Validación de variables de entorno y CORS
│   │   └── modules/
│   │       ├── agents/          # agents.{module,controller,service}.ts, clients/, definitions/, scripts/
│   │       ├── events/          # events.{module,gateway}.ts y adapters/socket-io.adapter.ts
│   │       ├── health/          # health.{module,controller}.ts
│   │       └── incidents/       # incidents.{module,controller,service,repository}.ts, dto/, schemas/, enums/, events/, utils/
│   ├── test/                    # Tests E2E con Supertest y mongodb-memory-server
│   └── Dockerfile
├── frontend/
│   ├── src/
│   │   ├── app/                 # App.tsx y Layout.tsx
│   │   ├── shared/              # httpClient, socketClient, stores (theme/toast) y UI base
│   │   └── features/
│   │       ├── incidents/       # Tablero Kanban, KPIs, cards, modal, detalle, hooks y realtime
│   │       └── voice-agent/     # Pantalla /agents, Client Tools, chat en vivo y visualizador de ondas
│   ├── nginx.conf               # SPA fallback, gzip y proxy para /api y /socket.io
│   ├── vercel.json              # Rewrites SPA para Vercel
│   └── Dockerfile
├── docs/
│   ├── DECISIONES_Y_VERSIONES.md
│   └── DIAGRAMAS.md
├── docker-compose.yml
├── render.yaml
└── .env.example
```

---

## Deploy (HTTPS)

Para usar el micrófono fuera de `localhost` el navegador exige HTTPS. El repo deja los archivos base listos:

1. **MongoDB Atlas**: crear un cluster M0 y tomar la URI para `MONGODB_URI`.
2. **Backend (Render)**: importar el repo usando `render.yaml` (`backend/Dockerfile`) y setear `MONGODB_URI`, `ELEVENLABS_API_KEY`, `ELEVENLABS_AGENT_ID` y `CORS_ORIGIN=https://<tu-frontend>.vercel.app`.
3. **Frontend (Vercel)**: desplegar la carpeta `frontend/` (`vercel.json` incluido) con `VITE_API_URL=https://<tu-backend>.onrender.com/api/v1` y `VITE_WS_URL=https://<tu-backend>.onrender.com`.
