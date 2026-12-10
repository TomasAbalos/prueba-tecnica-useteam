import { Logger } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import {
  OnGatewayConnection,
  OnGatewayDisconnect,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import {
  INCIDENT_EVENTS,
  IncidentCreatedEvent,
  IncidentNoteAddedEvent,
  IncidentStatusChangedEvent,
  IncidentUpdatedEvent,
} from '../incidents/events/incident.events';

export const WS_EVENTS = {
  INCIDENT_CREATED: 'incident:created',
  INCIDENT_UPDATED: 'incident:updated',
  INCIDENT_STATUS_CHANGED: 'incident:status_changed',
  INCIDENT_NOTE_ADDED: 'incident:note_added',
} as const;

@WebSocketGateway({
  transports: ['websocket', 'polling'],
})
export class EventsGateway implements OnGatewayConnection, OnGatewayDisconnect {
  private readonly logger = new Logger(EventsGateway.name);

  @WebSocketServer()
  server: Server;

  handleConnection(client: Socket) {
    this.logger.debug(`WS client connected: ${client.id}`);
  }

  handleDisconnect(client: Socket) {
    this.logger.debug(`WS client disconnected: ${client.id}`);
  }

  @OnEvent(INCIDENT_EVENTS.CREATED)
  handleIncidentCreated(event: IncidentCreatedEvent) {
    this.server?.emit(WS_EVENTS.INCIDENT_CREATED, event.incident);
  }

  @OnEvent(INCIDENT_EVENTS.UPDATED)
  handleIncidentUpdated(event: IncidentUpdatedEvent) {
    this.server?.emit(WS_EVENTS.INCIDENT_UPDATED, event.incident);
  }

  @OnEvent(INCIDENT_EVENTS.STATUS_CHANGED)
  handleIncidentStatusChanged(event: IncidentStatusChangedEvent) {
    this.server?.emit(WS_EVENTS.INCIDENT_STATUS_CHANGED, {
      incident: event.incident,
      previousStatus: event.previousStatus,
      newStatus: event.newStatus,
    });
  }

  @OnEvent(INCIDENT_EVENTS.NOTE_ADDED)
  handleIncidentNoteAdded(event: IncidentNoteAddedEvent) {
    this.server?.emit(WS_EVENTS.INCIDENT_NOTE_ADDED, {
      incident: event.incident,
      note: event.note,
    });
  }
}
