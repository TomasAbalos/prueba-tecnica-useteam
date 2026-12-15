# Versiones y decisiones técnicas

Notas que fui llevando por versión mientras armaba el proyecto: qué elegí en cada parte, por qué y qué opciones descarté.

## v0.1 - Planteo inicial y stack

- **Un solo repositorio (`backend/` y `frontend/`)**: dejé las dos apps juntas con `docker-compose.yml` y `.env.example` en la raíz para levantar todo de una y mantener sincronizados los cambios de API y frontend. Descarté separar en dos repos (complica Docker y la revisión) y también Turborepo/Nx porque para dos proyectos agrega config de más.
- **Mongoose en vez de Prisma**: elegí `@nestjs/mongoose` porque en NestJS sale andando rápido con decoradores de esquema, índices compuestos y subdocumentos embebidos (`notes[]`), y maneja bien `findOneAndUpdate` con `$inc` para generar los códigos `INC-0001`. Descarté Prisma porque con MongoDB es más limitado para `$inc`/`$unset` y arrays de subdocumentos. Puse las queries en `IncidentsRepository` para poder testear `IncidentsService` con mocks sin depender directo de Mongoose.
- **ElevenLabs con `signed_url` y Client Tools**: el agente Ana se crea por código (`agent:setup`) con `gemini-3.5-flash`, `eleven_flash_v2_5` e idioma `es`. Para no exponer `ELEVENLABS_API_KEY` en el navegador, el backend pide una `signed_url` temporal. Para conectar a Ana con MongoDB elegí Client Tools desde `@elevenlabs/react` en vez de webhooks desde los servidores de ElevenLabs, porque los webhooks no llegan a `localhost` ni a `docker compose up` sin usar ngrok.
- **Tiempo real con EventEmitter + Socket.IO**: `IncidentsService` solo emite eventos internos (`@nestjs/event-emitter`) y `EventsGateway` los escucha para mandarlos por Socket.IO. Lo preferí antes que polling y antes de inyectar el gateway directo en el servicio, porque si mañana hay que mandar un WhatsApp o un mail cuando cambia una incidencia solo se suma otro listener.
- **Frontend (Tailwind v4, `@dnd-kit/core`, TanStack Query, Zustand)**: Tailwind + `lucide-react` para evitar el peso de MUI/Ant Design; `@dnd-kit/core` porque funciona en React 19 y StrictMode (a diferencia de `react-beautiful-dnd`, deprecada); TanStack Query para caché, optimistic updates y sync por WebSocket; Zustand solo para filtros, toasts y tema en vez de Redux Toolkit.

## v0.2 - Base del repo y NestJS

- `.gitignore` bloqueando `.env`, `backend/.env` y `frontend/.env` desde el primer commit para no filtrar nunca la API key de ElevenLabs.
- Prefijo `/api/v1`, `ValidationPipe` con `whitelist` y `forbidNonWhitelisted`, `GlobalExceptionFilter`, Swagger en `/api/docs` y `/api/v1/health`.
- Validación de variables de entorno al arrancar (`env.validation.ts`) para detectar errores de config temprano en vez de leer `process.env` suelto.

## v0.3 - Módulo de incidencias y MongoDB

- **Códigos `INC-XXXX` sin colisiones**: colección `counters` con `$inc` atómico. No usé `countDocuments() + 1` porque se rompe si dos usuarios crean al mismo tiempo o si se borra un documento, ni `ObjectId` porque es imposible dictarlo por voz.
- **Búsqueda tolerante a transcripción de voz**: `normalizeIncidentCode()` transforma `"42"`, `"inc 42"`, `"INC42"` o `"INC-0042"` al formato oficial `INC-0042`.
- **Campos listos para crecer**: agregué `reporterPhone` y `reporterEmail` opcionales en el esquema e incluí `previousStatus` y `newStatus` en `IncidentStatusChangedEvent`, pensando en si después piden avisos por WhatsApp o correo. También dejé índices compuestos (`status + createdAt`, `urgency + status`, `unit + createdAt`) y paginación en `GET /incidents`.

## v0.4 - Socket.IO y tests

- Armé `SocketIoAdapter` leyendo `CORS_ORIGIN` desde `ConfigService` (evitando `origin: '*'` fijo y dejando el lugar listo para `@socket.io/redis-adapter` si se corren varias instancias).
- Sumé tests unitarios con mocks del repositorio y tests E2E con Supertest contra un MongoDB 7 real en memoria (`mongodb-memory-server`), para probar DTOs, filtros, índices y el contador `$inc` sin requerir un Mongo externo levantado.

## v0.5 - Módulo de ElevenLabs (Ana)

- Definición de Ana centralizada en `ana.definition.ts` y cliente HTTP propio (`ElevenLabsClient`) usando el `fetch` nativo de Node 20+.
- Las dos tools (`create_incident` y `get_incident_status`) se crean por API con `expects_response: true` para que Ana siempre espere el resultado real de la base antes de responder.
- `npm run agent:setup` es idempotente (actualiza si ya existen para no duplicar agentes). Además dejé auto-provisión lazy en `getSignedUrl()` por si alguien corre `docker compose up` solo con `ELEVENLABS_API_KEY` y sin haber corrido el script antes. No expuse un endpoint público `POST /agents/setup` para que nadie externo pueda modificar la cuenta de ElevenLabs.

## v0.6 y v0.7 - Frontend Kanban, detalle y voz

- Carpetas por feature (`app/`, `shared/`, `features/incidents/`, `features/voice-agent/`).
- Optimistic updates al mover tarjetas en el Kanban con rollback si falla el `PATCH`.
- `httpClient` y `socketClient` aceptan URLs absolutas (local / deploy separado) y relativas (`/api/v1` detrás de Nginx en Docker).
- En `/agents` usé `ConversationProvider`, hooks granulares de `@elevenlabs/react` y validación en runtime de los parámetros que pasa el LLM en `useAnaClientTools`, manejando el `404` para que Ana ofrezca registrar una incidencia nueva.
- `/agents` carga con `React.lazy` para que el SDK de audio no sume peso al tablero.

## v0.8 - Docker Compose y archivos de deploy

- Dockerfiles multi-stage (`node:20-alpine` con usuario `node` en backend; build Vite + `nginx:alpine` en frontend con `gzip`, fallback SPA y proxy para `/api/` y `/socket.io/`).
- `docker-compose.yml` con healthchecks encadenados (`mongodb` -> `backend` -> `frontend`).
- Configs base `frontend/vercel.json` y `render.yaml` para poder desplegar con HTTPS (los navegadores bloquean el micrófono por HTTP fuera de `localhost`).

## v0.9 - Chat de voz en tiempo real

Al probar a Ana noté que faltaban respuestas suyas en el chat: en el WebSocket de ElevenLabs, `user_transcript` y `agent_response` usan numeraciones de `event_id` independientes, así que deduplicar solo por `event_id` descartaba mensajes de Ana.

Lo corregí activando `internal_tentative_agent_response` y `agent_response_correction` en Ana, deduplicando por `${role}:${event_id}` (reseteado al conectar cada llamada), mostrando una burbuja mientras habla y corrigiendo el texto si el usuario la interrumpe.

## v0.9.1 - Bugs encontrados probando en vivo y correcciones

1. **No se podían borrar campos opcionales al editar (`/incidencias/:id`)**: al vaciar `Categoría`, `Responsable`, `Teléfono` o `Email`, el frontend mandaba `undefined` y MongoDB dejaba el valor viejo. Lo cambié para enviar `""`, aceptar `""`/`null` en `UpdateIncidentDto` (con `@ValidateIf` en `@IsEmail()`) y aplicar `$unset` en MongoDB. Quedó cubierto con tests unitarios y E2E.
2. **Reintentos innecesarios en `404`**: React Query reintentaba las consultas a códigos inexistentes dejando skeletons varios segundos. Desactivé reintentos para cualquier `4xx` y ajusté el mensaje de error.
3. **Doble pedido de `signed-url` al iniciar llamada**: agregué un `useRef` síncrono (`startingRef`) además del state `starting` para bloquear clics repetidos.
4. **Elementos interactivos anidados**: había `<button>` dentro de `<Link>` y `<Link>` dentro del `div` draggable con `role="button"`. Sumé `ButtonLink` en `shared/ui/Button.tsx` y separé la zona arrastrable del footer de la tarjeta.
5. **Filtros y uso en pantallas chicas**: el resumen ahora muestra `"Mostrando X de Y"` cuando hay filtros activos y cada tarjeta tiene un selector rápido de estado en `< lg`.

## v0.9.2 - Ajustes de calidad y estabilidad

- **Backend**: trim de strings antes de `@IsNotEmpty()` (`dto-transforms.util.ts`) para evitar HTTP `500` con espacios en blanco; manejo de `ValidationError`, `CastError` (`400`) y clave duplicada `11000` (`409`) en `GlobalExceptionFilter`; chequeo estricto de `ObjectId` hex de 24 caracteres en `findByIdentifier`; filtro `source` en `GET /incidents`; check real de MongoDB en `/api/v1/health`; `enableShutdownHooks()`; timeout en `ElevenLabsClient`; `noUnusedLocals` y `noUnusedParameters` activos en `tsconfig.json`.
- **Frontend**: `try/catch` en las mutaciones `mutateAsync`; detección de cambios (`isDirty`) en el detalle para que un evento WebSocket no pise lo que se está editando; resincronización al reconectar Socket.IO; `useUpdateIncidentStatus` pasado por props desde el tablero en vez de instanciarlo por cada tarjeta; `ErrorBoundary`; `Content-Type` solo en requests con body; `manualChunks` en Vite y versión fija `@elevenlabs/react@^1.26.1`.

## v0.9.3 - Rediseño visual, responsive y limpieza final

- **Tema Claro / Oscuro y responsive**: pasé los colores a variables CSS en `index.css` con persistencia en `localStorage` (`themeStore.ts` + script inicial en `index.html`). En escritorio usa sidebar lateral fija; en celular/tablet pasa a header compacto, drawer lateral, barra inferior rápida y modal tipo bottom-sheet. Sumé tarjetas resumen arriba del Kanban y rediseñé las tarjetas con barra lateral por urgencia y avatar con iniciales.
- **Ondas de audio en `/agents`**: armé `AudioWaveformVisualizer` en `<canvas>` conectado a `getInputByteFrequencyData()` y `getOutputByteFrequencyData()` del SDK, sin dependencias extra.
- **Limpieza de dependencias y carpetas**: saqué 4 dependencias que no se usaban en `backend/package.json` (`dotenv`, `@nestjs/schematics`, `ts-loader`, `tsconfig-paths`), borré código sin importar (`notification-channel.interface.ts` y `dotColor`/`headerBg` en `STATUS_COLUMNS`) y aplané las subcarpetas de un solo archivo (`controllers/`, `services/`, `repositories/`) en `backend/src/modules/` para dejar los 4 módulos con la misma estructura estándar de NestJS.
