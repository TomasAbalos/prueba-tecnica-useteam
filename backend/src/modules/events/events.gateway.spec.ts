import { Server } from 'socket.io';
import { IncidentStatus } from '../incidents/enums/incident.enums';
import {
  IncidentCreatedEvent,
  IncidentNoteAddedEvent,
  IncidentStatusChangedEvent,
  IncidentUpdatedEvent,
} from '../incidents/events/incident.events';
import { IncidentDocument } from '../incidents/schemas/incident.schema';
import { EventsGateway, WS_EVENTS } from './events.gateway';

describe('EventsGateway', () => {
  let gateway: EventsGateway;
  let emitMock: jest.Mock;

  const mockIncident = {
    code: 'INC-0001',
    unit: '5° A',
    status: IncidentStatus.INICIALIZADO,
  } as IncidentDocument;

  beforeEach(() => {
    gateway = new EventsGateway();
    emitMock = jest.fn();
    gateway.server = { emit: emitMock } as unknown as Server;
  });

  it('should broadcast incident:created', () => {
    gateway.handleIncidentCreated(new IncidentCreatedEvent(mockIncident));
    expect(emitMock).toHaveBeenCalledWith(
      WS_EVENTS.INCIDENT_CREATED,
      mockIncident,
    );
  });

  it('should broadcast incident:updated', () => {
    gateway.handleIncidentUpdated(new IncidentUpdatedEvent(mockIncident));
    expect(emitMock).toHaveBeenCalledWith(
      WS_EVENTS.INCIDENT_UPDATED,
      mockIncident,
    );
  });

  it('should broadcast incident:status_changed with transition payload', () => {
    gateway.handleIncidentStatusChanged(
      new IncidentStatusChangedEvent(
        mockIncident,
        IncidentStatus.INICIALIZADO,
        IncidentStatus.EN_CURSO,
      ),
    );
    expect(emitMock).toHaveBeenCalledWith(WS_EVENTS.INCIDENT_STATUS_CHANGED, {
      incident: mockIncident,
      previousStatus: IncidentStatus.INICIALIZADO,
      newStatus: IncidentStatus.EN_CURSO,
    });
  });

  it('should broadcast incident:note_added', () => {
    const note = {
      author: 'Admin',
      content: 'Revisado',
      createdAt: new Date(),
    };
    gateway.handleIncidentNoteAdded(
      new IncidentNoteAddedEvent(mockIncident, note),
    );
    expect(emitMock).toHaveBeenCalledWith(WS_EVENTS.INCIDENT_NOTE_ADDED, {
      incident: mockIncident,
      note,
    });
  });
});
