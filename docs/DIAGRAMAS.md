# Diagramas del Proyecto · Gestión de Incidencias & Agente de Voz Ana

Documentación visual generada a partir del código fuente real del repositorio (`backend/`, `frontend/`, `docker-compose.yml`, `render.yaml` y `docs/DECISIONES_Y_VERSIONES.md`).

> Todos los diagramas están escritos en **Mermaid** para renderizarse de forma nativa en GitHub, VS Code y visores Markdown compatibles.

---

## Índice

1. [Arquitectura General del Sistema](#1-arquitectura-general-del-sistema)
2. [Modelo de Datos y Colecciones MongoDB (ERD)](#2-modelo-de-datos-y-colecciones-mongodb-erd)
3. [Arquitectura Interna del Backend (Clases, Capas y Eventos)](#3-arquitectura-interna-del-backend-clases-capas-y-eventos)
4. [Arquitectura del Frontend y Separación de Estado](#4-arquitectura-del-frontend-y-separación-de-estado)
5. [Secuencia: Sesión con Ana, Alta de Incidencia y Tiempo Real](#5-secuencia-sesión-con-ana-alta-de-incidencia-y-tiempo-real)
6. [Secuencia: Consulta de Estado por Voz y Normalización](#6-secuencia-consulta-de-estado-por-voz-y-normalización)
7. [Secuencia: Drag & Drop en Kanban (Optimistic Update y Rollback)](#7-secuencia-drag--drop-en-kanban-optimistic-update-y-rollback)
8. [Máquinas de Estado (Incidencia y Llamada con Ana)](#8-máquinas-de-estado-incidencia-y-llamada-con-ana)
9. [Flujo Idempotente de Provisión de Ana (`agent:setup` / Lazy)](#9-flujo-idempotente-de-provisión-de-ana-agentsetup--lazy)
10. [Topología de Despliegue (Docker Compose vs Producción HTTPS)](#10-topología-de-despliegue-docker-compose-vs-producción-https)

---

## 1. Arquitectura General del Sistema

Vista panorámica de contenedores, protocolos de comunicación y punto de extensión desacoplado para futuros canales de notificación.

```mermaid
flowchart TD
    actor_user(["Vecino / Administrador - Navegador Web"])

    subgraph frontend_layer ["Frontend SPA · React 19 + Vite 6 + Tailwind v4"]
        ui_kanban["Tablero Kanban (/incidencias) + Detalle (/incidencias/:id)"]
        ui_voice["Consola de Voz Ana (/agents · React.lazy)"]
        fe_tools["Client Tools (create_incident, get_incident_status)"]
        fe_http["httpClient (REST /api/v1)"]
        fe_ws["socketClient (Socket.IO)"]
    end

    subgraph proxy_layer ["Reverse Proxy (Docker Compose)"]
        nginx["Nginx (:5173 -> :80) · SPA + /api/ + /socket.io/"]
    end

    subgraph backend_layer ["Backend · NestJS 11 (:3000)"]
        pipes["ValidationPipe + GlobalExceptionFilter + Swagger (/api/docs)"]
        inc_ctrl["IncidentsController (/api/v1/incidents)"]
        inc_svc["IncidentsService (Lógica de dominio)"]
        inc_repo["IncidentsRepository (Mongoose + $inc)"]
        ag_ctrl["AgentsController (/api/v1/agents)"]
        ag_svc["AgentsService + ElevenLabsClient"]
        health_ctrl["HealthController (/api/v1/health)"]
        ev_bus["EventEmitter2 (Eventos de dominio)"]
        ev_gw["EventsGateway + SocketIoAdapter"]
        future_notif["Futuro: NotificationsModule (WhatsApp / Email / SMS)"]
    end

    subgraph external_layer ["Datos y Servicios Externos"]
        mongodb[("MongoDB 7 · DB incidencias (incidents, counters)")]
        eleven_rest["ElevenLabs REST API (/v1/convai/*)"]
        eleven_ws["ElevenLabs ConvAI WebSocket (gemini-3.5-flash + eleven_flash_v2_5 · es)"]
    end

    actor_user --> ui_kanban
    actor_user --> ui_voice

    ui_kanban --> fe_http
    ui_kanban --> fe_ws
    ui_voice --> fe_tools
    ui_voice --> fe_http
    fe_tools --> fe_http
    ui_voice <-->|"Audio bidireccional + transcripción + tool calls (WSS)"| eleven_ws

    fe_http -->|"HTTP /api/v1/*"| nginx
    fe_ws <-->|"WebSocket /socket.io/*"| nginx
    nginx --> pipes
    nginx <--> ev_gw

    pipes --> inc_ctrl
    pipes --> ag_ctrl
    pipes --> health_ctrl

    inc_ctrl --> inc_svc
    inc_svc --> inc_repo
    inc_repo --> mongodb
    inc_svc -->|"incident.created / updated / status_changed / note_added"| ev_bus

    ev_bus -->|"@OnEvent"| ev_gw
    ev_bus -.->|"@OnEvent (extensión Open/Closed)"| future_notif

    ag_ctrl --> ag_svc
    ag_svc -->|"HTTPS + xi-api-key (solo backend)"| eleven_rest
    eleven_rest -.->|"Emite signed_url temporal"| eleven_ws
```

---

## 2. Modelo de Datos y Colecciones MongoDB (ERD)

Esquemas Mongoose definidos en `backend/src/modules/incidents/schemas/` (`counter.schema.ts` e `incident.schema.ts`).

```mermaid
erDiagram
    COUNTER {
        ObjectId _id PK
        string name UK "Valor fijo: incident_code"
        number seq "Secuencia atómica via $inc"
    }

    INCIDENT {
        ObjectId _id PK
        string code UK "Formato INC-0001 (indexado)"
        string unit "Unidad o departamento (required)"
        string reporterName "Nombre del vecino (required)"
        string reporterPhone "Opcional · limpiable con $unset"
        string reporterEmail "Opcional · limpiable con $unset"
        string reason "Descripción del problema (required)"
        enum urgency "baja | media | alta (default: media)"
        enum status "inicializado | en_curso | finalizado"
        enum source "web | ana (default: web)"
        string assignedTo "Opcional · limpiable con $unset"
        string category "Opcional · limpiable con $unset"
        Date createdAt "Timestamp automático"
        Date updatedAt "Timestamp automático"
    }

    MANAGEMENT_NOTE {
        ObjectId _id PK "Subdocumento embebido en notes[]"
        string author "Quién registró la nota (required)"
        string content "Qué se hizo (required)"
        string nextSteps "Próximos pasos (opcional)"
        Date createdAt "Fecha de registro"
    }

    COUNTER ||--o{ INCIDENT : "genera código secuencial"
    INCIDENT ||--o{ MANAGEMENT_NOTE : "embebe en notes[]"
```

**Índices configurados en `IncidentSchema`:**
- `{ code: 1 }` (`unique: true`) — resolución directa por código normalizado (`INC-XXXX`).
- `{ status: 1, createdAt: -1 }` — ordenamiento eficiente por columna del tablero Kanban.
- `{ urgency: 1, status: 1 }` — filtros combinados y conteo de urgencias abiertas.
- `{ unit: 1, createdAt: -1 }` — historial de incidencias por departamento/unidad.

---

## 3. Arquitectura Interna del Backend (Clases, Capas y Eventos)

Desacoplamiento entre la capa HTTP, el dominio (`IncidentsService`), el acceso a datos (`IncidentsRepository`), el bus de eventos internos (`EventEmitter2`), WebSockets (`EventsGateway`) y la integración con ElevenLabs (`AgentsService`).

```mermaid
classDiagram
    class IncidentsController {
        +create(dto: CreateIncidentDto)
        +findAll(query: QueryIncidentsDto)
        +findOne(id: string)
        +update(id: string, dto: UpdateIncidentDto)
        +updateStatus(id: string, dto: UpdateIncidentStatusDto)
        +addNote(id: string, dto: CreateNoteDto)
    }

    class IncidentsService {
        -CLEARABLE_OPTIONAL_FIELDS: Set~string~
        +create(dto: CreateIncidentDto) IncidentDocument
        +findAll(query: QueryIncidentsDto) PaginatedIncidents
        +findOne(identifier: string) IncidentDocument
        +update(identifier: string, dto: UpdateIncidentDto) IncidentDocument
        +updateStatus(identifier: string, dto: UpdateIncidentStatusDto) IncidentDocument
        +addNote(identifier: string, dto: CreateNoteDto) IncidentDocument
    }

    class IncidentsRepository {
        +getNextSequence() number
        +create(payload: Partial~Incident~) IncidentDocument
        +findAll(query: QueryIncidentsDto) PaginatedIncidents
        +findByIdentifier(identifier: string) IncidentDocument
        +updateFields(id: ObjectId, fields: Partial~Incident~, unsetFields: Array~string~) IncidentDocument
        +updateStatus(id: ObjectId, status: IncidentStatus) IncidentDocument
        +addNote(id: ObjectId, note: ManagementNote) IncidentDocument
    }

    class EventEmitter2 {
        +emit(event: string, payload: object)
    }

    class EventsGateway {
        +server: Server
        +handleConnection(client: Socket)
        +handleDisconnect(client: Socket)
        +handleIncidentCreated(event: IncidentCreatedEvent)
        +handleIncidentUpdated(event: IncidentUpdatedEvent)
        +handleIncidentStatusChanged(event: IncidentStatusChangedEvent)
        +handleIncidentNoteAdded(event: IncidentNoteAddedEvent)
    }

    class SocketIoAdapter {
        -allowedOrigins: Array~string~
        +createIOServer(port: number, options: ServerOptions)
    }

    class FutureNotificationsModule {
        <<extension point>>
        +onIncidentStatusChanged(event)
    }

    class AgentsController {
        +getStatus()
        +getSignedUrl()
    }

    class AgentsService {
        -resolvedAgentId: string
        -provisioningPromise: Promise~ProvisionedAgentResult~
        +getStatus()
        +pickBestSpanishVoice(voices: Array~ElevenLabsVoice~)
        +provisionAnaAgent() ProvisionedAgentResult
        +getSignedUrl() SignedUrlResult
    }

    class ElevenLabsClient {
        +listVoices()
        +listTools()
        +createClientTool(tool)
        +updateClientTool(toolId, tool)
        +listAgents()
        +createAgent(definition, voiceId, toolIds)
        +updateAgent(agentId, definition, voiceId, toolIds)
        +getSignedUrl(agentId)
    }

    IncidentsController --> IncidentsService
    IncidentsService --> IncidentsRepository
    IncidentsService --> EventEmitter2 : emite eventos de dominio
    EventEmitter2 ..> EventsGateway : OnEvent hacia WS broadcast
    SocketIoAdapter ..> EventsGateway : configura CORS y futuro Redis
    EventEmitter2 ..> FutureNotificationsModule : punto de extensión futuro (WhatsApp / Email)

    AgentsController --> AgentsService
    AgentsService --> ElevenLabsClient
```

**Mapeo de Eventos de Dominio → Eventos Socket.IO:**

| Evento interno (`EventEmitter2`) | Evento WebSocket (`EventsGateway`) | Payload retransmitido |
| :--- | :--- | :--- |
| `incident.created` | `incident:created` | `incident` |
| `incident.updated` | `incident:updated` | `incident` |
| `incident.status_changed` | `incident:status_changed` | `{ incident, previousStatus, newStatus }` |
| `incident.note_added` | `incident:note_added` | `{ incident, note }` |

---

## 4. Arquitectura del Frontend y Separación de Estado

Organización por *features* (`incidents`, `voice-agent`, `shared`), code-splitting en `/agents` y separación estricta entre **Server State** (TanStack Query), **Client UI State** (Zustand) y **Voice Session State** (`@elevenlabs/react`).

```mermaid
flowchart TD
    app_root["App.tsx · QueryClientProvider (retry sin 4xx) + BrowserRouter"]
    layout["Layout.tsx · Header + NavLink + Estado WS 'En vivo' + ToastContainer"]

    subgraph routes_grp ["Rutas SPA"]
        r_root["/ -> Redirect a /incidencias"]
        r_board["/incidencias · IncidentsBoardPage"]
        r_detail["/incidencias/:id · IncidentDetailPage"]
        r_agents["/agents · VoiceAgentPage (React.lazy + Suspense)"]
    end

    subgraph ui_inc ["Feature: incidents"]
        dnd["DndContext + PointerSensor (distance: 6) + DragOverlay"]
        cols["KanbanColumn x3 (Inicializado, En curso, Finalizado)"]
        card["IncidentCard (drag surface + footer accesible + select móvil)"]
        modal["CreateIncidentModal"]
        detail_forms["Formulario editable (limpieza con '') + Timeline de Notas"]
    end

    subgraph ui_voice ["Feature: voice-agent"]
        conv_prov["ConversationProvider (@elevenlabs/react)"]
        ana_ws["AnaSessionWorkspace (llamada, mute, chat audio+texto, actividad)"]
        ana_tools["useAnaClientTools (create_incident, get_incident_status)"]
    end

    subgraph state_layer ["Capas de Estado y Transporte"]
        rq["TanStack Query · Server State (['incidents'], ['incidents', id], ['agent-status'])"]
        zustand_f["Zustand · useIncidentsFilterStore (search, urgency, source)"]
        zustand_t["Zustand · useToastStore (toasts con auto-dismiss 4.5s)"]
        rt_hook["useIncidentsRealtime (escucha Socket.IO -> upsertIncident en QueryClient)"]
        http_cli["httpClient.ts (fetch + ApiError)"]
        ws_cli["socketClient.ts (singleton socket.io-client)"]
    end

    app_root --> layout
    layout --> r_root
    layout --> r_board
    layout --> r_detail
    layout --> r_agents
    layout --> rt_hook
    layout --> zustand_t

    r_board --> dnd
    dnd --> cols
    cols --> card
    r_board --> modal
    r_board --> rq
    r_board --> zustand_f

    r_detail --> detail_forms
    r_detail --> rq

    r_agents --> conv_prov
    conv_prov --> ana_ws
    ana_ws --> ana_tools
    ana_tools --> rq
    ana_tools --> http_cli

    rq --> http_cli
    rt_hook --> ws_cli
    rt_hook --> rq
    rt_hook --> zustand_t
```

---

## 5. Secuencia: Sesión con Ana, Alta de Incidencia y Tiempo Real

Flujo completo desde que un vecino inicia la llamada en `/agents` hasta que Ana registra una incidencia real en MongoDB y el tablero `/incidencias` se actualiza en vivo en cualquier pestaña abierta.

```mermaid
sequenceDiagram
    actor Vecino
    participant AgentsUI as Frontend (/agents + useAnaClientTools)
    participant Backend as NestJS (Agents + Incidents + EventsGateway)
    participant Mongo as MongoDB (counters + incidents)
    participant Eleven as ElevenLabs Cloud (API + ConvAI WS)
    participant Tablero as Otra pestaña (/incidencias)

    Vecino->>AgentsUI: Clic en "Hablar con Ana" (lock startingRef)
    AgentsUI->>Vecino: getUserMedia({ audio: true }) y libera pista temporal
    AgentsUI->>Backend: GET /api/v1/agents/signed-url

    opt ELEVENLABS_AGENT_ID vacío (auto-provisión lazy)
        Backend->>Eleven: Sincroniza tools + voz + agente Ana (xi-api-key)
        Eleven-->>Backend: agent_id de Ana
    end

    Backend->>Eleven: GET /v1/convai/conversation/get-signed-url?agent_id=...
    Eleven-->>Backend: { signed_url }
    Backend-->>AgentsUI: { signedUrl, agentId, agentName }

    AgentsUI->>Eleven: startSession({ signedUrl, connectionType: "websocket" })
    Eleven-->>AgentsUI: onConnect + audio saludo inicial (firstMessage)
    AgentsUI-->>Vecino: Reproduce voz de Ana y muestra burbuja en chat

    Vecino->>Eleven: Reporta por voz nombre, unidad, motivo y urgencia
    Eleven-->>AgentsUI: user_transcript + tentative_agent_response (dedup role:event_id)

    Note over Eleven: LLM reúne reporterName, unit, reason y urgency
    Eleven->>AgentsUI: Client Tool call create_incident(params) [expects_response: true]
    AgentsUI->>AgentsUI: Valida parámetros y normaliza urgency en runtime
    AgentsUI->>Backend: POST /api/v1/incidents { ..., source: "ana" }

    Backend->>Mongo: counters.findOneAndUpdate(incident_code, $inc: 1)
    Mongo-->>Backend: seq (ej. 42)
    Backend->>Mongo: incidents.save({ code: "INC-0042", status: "inicializado", source: "ana" })
    Mongo-->>Backend: Documento persistido

    Backend->>Backend: EventEmitter2.emit("incident.created")
    Backend-->>Tablero: Socket.IO emit "incident:created"
    Tablero->>Tablero: upsertIncident en TanStack Query + Toast violeta "Ana registró INC-0042"

    Backend-->>AgentsUI: 201 Created (INC-0042)
    AgentsUI->>AgentsUI: Registra actividad real e invalida ['incidents']
    AgentsUI-->>Eleven: Tool response JSON { success: true, code: "INC-0042", status: "Inicializado" }
    Eleven-->>Vecino: Ana confirma por voz el código real INC-0042
```

---

## 6. Secuencia: Consulta de Estado por Voz y Normalización

Cómo Ana consulta incidencias reales tolerando variaciones típicas del dictado por voz (`"42"`, `"inc 42"`, `"INC-0042"`) y compartiendo la última nota de gestión.

```mermaid
sequenceDiagram
    actor Vecino
    participant Eleven as ElevenLabs ConvAI (Ana)
    participant Tools as useAnaClientTools (/agents)
    participant Backend as IncidentsController / Service / Repository
    participant Mongo as MongoDB (incidents)

    Vecino->>Eleven: "Ana, tengo la incidencia 42, ¿en qué estado está?"
    Eleven->>Tools: Client Tool call get_incident_status({ code: "42" })
    Tools->>Backend: GET /api/v1/incidents/42
    Backend->>Backend: normalizeIncidentCode("42") -> "INC-0042"
    Backend->>Mongo: findOne({ code: "INC-0042" }) (fallback findById si es ObjectId)

    alt Incidencia encontrada (200 OK)
        Mongo-->>Backend: IncidentDocument (status + notes[])
        Backend-->>Tools: 200 OK { code, status, unit, assignedTo, notes }
        Tools->>Tools: Extrae última nota (author, content, nextSteps) y registra actividad "consulted"
        Tools-->>Eleven: JSON { found: true, code: "INC-0042", status: "En curso", lastNote }
        Eleven-->>Vecino: Informa estado actual real y resumen de última nota de gestión
    else No existe (404 Not Found)
        Mongo-->>Backend: null
        Backend-->>Tools: 404 NotFoundException
        Tools->>Tools: Captura ApiError(404) y registra actividad "not_found"
        Tools-->>Eleven: JSON { found: false, code: "42", message: "No existe..." }
        Eleven-->>Vecino: Avisa que no existe y ofrece verificar el código o crear una nueva
    end
```

---

## 7. Secuencia: Drag & Drop en Kanban (Optimistic Update y Rollback)

Cambio de estado instantáneo en el tablero `/incidencias` mediante `@dnd-kit/core`, con recuperación automática ante errores y sincronización multi-pestaña por WebSockets.

```mermaid
sequenceDiagram
    actor Admin as Administrador (Pestaña A)
    participant Kanban as IncidentsBoardPage (@dnd-kit/core)
    participant Cache as TanStack Query Cache
    participant Backend as IncidentsService + EventsGateway
    participant Mongo as MongoDB (incidents)
    participant Peer as Otra pestaña (Pestaña B)

    Admin->>Kanban: Arrastra tarjeta INC-0001 de Inicializado a En curso
    Kanban->>Cache: useUpdateIncidentStatus.onMutate()
    Cache->>Cache: cancelQueries + guarda snapshot previousList + actualiza status optimista
    Cache-->>Admin: Tarjeta se mueve al instante en UI

    Kanban->>Backend: PATCH /api/v1/incidents/INC-0001/status { status: "en_curso" }
    Backend->>Mongo: findByIdentifier("INC-0001")

    alt Estado cambió y persistencia OK (200 OK)
        Backend->>Mongo: findByIdAndUpdate($set: { status: "en_curso" })
        Mongo-->>Backend: Incident actualizado
        Backend->>Backend: EventEmitter2.emit("incident.status_changed", prev, next)
        Backend-->>Peer: Socket.IO emit "incident:status_changed"
        Peer->>Peer: upsertIncident actualiza columna en vivo
        Backend-->>Cache: 200 OK (Incident confirmado)
        Cache->>Cache: onSuccess confirma lista/detalle + Toast info
    else Error de red o HTTP 4xx/5xx
        Backend-->>Cache: Error HTTP / fallo de red
        Cache->>Cache: onError restaura snapshot previousList (rollback) + Toast error
        Cache-->>Admin: Tarjeta vuelve a su columna original
    end
```

---

## 8. Máquinas de Estado (Incidencia y Llamada con Ana)

### 8.1 Ciclo de vida de una Incidencia (`IncidentStatus`)

```mermaid
stateDiagram-v2
    [*] --> inicializado : Alta Web (source=web) o Ana (source=ana) con código INC-XXXX

    state "Inicializado (inicializado)" as inicializado
    state "En curso (en_curso)" as en_curso
    state "Finalizado (finalizado)" as finalizado

    inicializado --> en_curso : PATCH /:id/status (Drag & Drop o selector)
    inicializado --> finalizado : PATCH /:id/status
    en_curso --> finalizado : PATCH /:id/status
    en_curso --> inicializado : PATCH /:id/status (reapertura)
    finalizado --> en_curso : PATCH /:id/status (reapertura)
    finalizado --> inicializado : PATCH /:id/status

    note right of en_curso
        En cualquier estado se pueden:
        - Editar datos (PATCH /:id con $set / $unset)
        - Agregar notas (POST /:id/notes con $push)
        - Consultar por voz con Ana
    end note
```

### 8.2 Estados de la Sesión de Voz con Ana (`/agents`)

```mermaid
stateDiagram-v2
    [*] --> disconnected

    state "Desconectada - Lista para hablar" as disconnected
    state "Conectando - getUserMedia + signed-url + WS" as connecting
    state "Conectada - Sesión activa" as connected {
        [*] --> speaking : Saludo inicial (firstMessage)
        state "Ana hablando (streamingAgentText)" as speaking
        state "Escuchando (micrófono activo o silenciado)" as listening
        speaking --> listening : Fin de audio o interrupción
        listening --> speaking : Respuesta de Ana (o tras Client Tool)
    }
    state "Error - localError o status error" as call_error

    disconnected --> connecting : Clic en "Hablar con Ana" (guard startingRef)
    connecting --> connected : onConnect (limpia seenEventKeysRef)
    connecting --> call_error : Sin micrófono / falta API Key / fallo de red
    connected --> disconnected : Clic en "Finalizar llamada" o onDisconnect
    connected --> call_error : Error en WebSocket ElevenLabs
    call_error --> connecting : Reintentar llamada
```

---

## 9. Flujo Idempotente de Provisión de Ana (`agent:setup` / Lazy)

Lógica compartida en `AgentsService.provisionAnaAgent()` ejecutada tanto por el CLI (`npm run agent:setup` / `agent:setup:prod`) como de forma automática en el primer `GET /api/v1/agents/signed-url` si `ELEVENLABS_AGENT_ID` no está definido.

```mermaid
flowchart TD
    start_node(["Inicio: CLI agent:setup o GET /agents/signed-url sin agentId"])
    lock_check{"¿Existe provisioningPromise activa?"}
    reuse_prom["Reutiliza promesa en curso (evita duplicados concurrentes)"]
    list_tools["GET /v1/convai/tools (lista Client Tools existentes)"]
    loop_tools{"Cada tool (create_incident, get_incident_status): ¿existe en ElevenLabs?"}
    upd_tool["PATCH /v1/convai/tools/:id (actualiza contrato)"]
    crt_tool["POST /v1/convai/tools (crea con expects_response=true)"]
    voice_check{"¿ELEVENLABS_VOICE_ID configurado?"}
    use_env_voice["Usa ELEVENLABS_VOICE_ID"]
    pick_voice["GET /v1/voices -> pickBestSpanishVoice (femenina es > cualquier es > lista preferida > femenina > primera)"]
    agent_check{"¿Existe resolvedAgentId o agente 'Ana - Atención al Vecino'?"}
    upd_agent["PATCH /v1/convai/agents/:id (gemini-3.5-flash + eleven_flash_v2_5 + es + tool_ids + client_events)"]
    crt_agent["POST /v1/convai/agents/create (gemini-3.5-flash + eleven_flash_v2_5 + es + tool_ids + client_events)"]
    done_node(["Cachea resolvedAgentId y retorna ProvisionedAgentResult"])

    start_node --> lock_check
    lock_check -->|"Sí"| reuse_prom
    lock_check -->|"No"| list_tools
    list_tools --> loop_tools
    loop_tools -->|"Existe"| upd_tool
    loop_tools -->|"No existe"| crt_tool
    upd_tool --> voice_check
    crt_tool --> voice_check
    voice_check -->|"Sí"| use_env_voice
    voice_check -->|"No"| pick_voice
    use_env_voice --> agent_check
    pick_voice --> agent_check
    agent_check -->|"Sí"| upd_agent
    agent_check -->|"No"| crt_agent
    upd_agent --> done_node
    crt_agent --> done_node
```

---

## 10. Topología de Despliegue (Docker Compose vs Producción HTTPS)

Comparativa entre el stack local de 1 comando (`docker compose up --build`) y el despliegue en la nube con HTTPS obligatorio para el acceso al micrófono del navegador (`vercel.json` + `render.yaml`).

```mermaid
flowchart LR
    subgraph local_docker ["Entorno Local · Docker Compose (docker-compose.yml)"]
        direction LR
        dev_browser(["Navegador http://localhost:5173"])
        c_fe["Contenedor incidencias-frontend · nginx:alpine (5173:80) · VITE_API_URL=/api/v1"]
        c_be["Contenedor incidencias-backend · node:20-alpine (:3000) · HEALTHCHECK /api/v1/health"]
        c_db[("Contenedor incidencias-mongodb · mongo:7 (:27017) · vol mongodb_data")]

        dev_browser -->|"HTTP + WS mismo origin"| c_fe
        c_fe -->|"/api/ y /socket.io/ proxy_pass"| c_be
        c_be -->|"depends_on: service_healthy"| c_db
    end

    subgraph prod_cloud ["Entorno Producción · HTTPS (Requerido para Micrófono)"]
        direction LR
        prod_browser(["Navegador https://app.vercel.app"])
        vercel["Vercel · SPA estática (vercel.json rewrites)"]
        render["Render · Docker incidencias-backend (render.yaml · TLS + WS · /api/v1/health)"]
        atlas[("MongoDB Atlas · mongodb+srv://")]

        prod_browser -->|"HTTPS"| vercel
        prod_browser -->|"HTTPS REST + WSS Socket.IO (CORS_ORIGIN)"| render
        render -->|"TLS"| atlas
    end

    eleven_cloud["ElevenLabs Cloud · HTTPS API + WSS ConvAI"]

    c_be -->|"xi-api-key"| eleven_cloud
    dev_browser <-->|"WSS signed_url"| eleven_cloud
    render -->|"xi-api-key"| eleven_cloud
    prod_browser <-->|"WSS signed_url"| eleven_cloud
```
