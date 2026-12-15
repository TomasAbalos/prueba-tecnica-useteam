# Diagramas

Dos diagramas rápidos (en Mermaid, se renderizan directo en GitHub) para ver cómo se conectan las piezas del proyecto.

## 1. Arquitectura general

```mermaid
flowchart LR
    user["Navegador (/incidencias y /agents)"]

    subgraph docker ["Docker Compose / Stack"]
        nginx["Frontend React + Vite (Nginx :5173)"]
        api["Backend NestJS (:3000 /api/v1)"]
        mongo[("MongoDB 7")]
    end

    eleven["ElevenLabs Agents (Ana)"]

    user -->|HTTP / WebSocket| nginx
    nginx -->|/api y /socket.io| api
    api -->|Mongoose| mongo
    api -.->|GET signed-url / agent:setup| eleven
    user <-->|Audio + Client Tools WSS| eleven
```

## 2. Flujo de voz con Ana y actualización en vivo

```mermaid
sequenceDiagram
    actor Vecino
    participant Agents as Frontend (/agents)
    participant API as Backend (NestJS)
    participant DB as MongoDB
    participant Ana as ElevenLabs (Ana)
    participant Board as Tablero (/incidencias)

    Vecino->>Agents: Clic en "Hablar con Ana"
    Agents->>API: GET /api/v1/agents/signed-url
    API->>Ana: Solicita signed_url (usa ELEVENLABS_API_KEY)
    Ana-->>Agents: Conexión WSS establecida

    Vecino->>Ana: Cuenta el problema (nombre, unidad, motivo)
    Ana->>Agents: Client Tool create_incident(...)
    Agents->>API: POST /api/v1/incidents (source: "ana")
    API->>DB: Incrementa counter ($inc) y guarda INC-XXXX
    API-->>Board: Socket.IO "incident:created" (aparece en vivo)
    API-->>Agents: Devuelve { code: "INC-0001", status: "inicializado" }
    Agents-->>Ana: Resultado real de la tool
    Ana-->>Vecino: Confirma por voz y chat el código INC-0001
```
