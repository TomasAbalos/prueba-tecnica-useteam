import { IncidentStatus } from '../enums/incident.enums';
import { IncidentDocument, ManagementNote } from '../schemas/incident.schema';

export const INCIDENT_EVENTS = {
  CREATED: 'incident.created',
  UPDATED: 'incident.updated',
  STATUS_CHANGED: 'incident.status_changed',
  NOTE_ADDED: 'incident.note_added',
} as const;

export class IncidentCreatedEvent {
  constructor(public readonly incident: IncidentDocument) {}
}

export class IncidentUpdatedEvent {
  constructor(public readonly incident: IncidentDocument) {}
}

export class IncidentStatusChangedEvent {
  constructor(
    public readonly incident: IncidentDocument,
    public readonly previousStatus: IncidentStatus,
    public readonly newStatus: IncidentStatus,
  ) {}
}

export class IncidentNoteAddedEvent {
  constructor(
    public readonly incident: IncidentDocument,
    public readonly note: ManagementNote,
  ) {}
}
