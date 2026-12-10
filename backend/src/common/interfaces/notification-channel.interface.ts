/**
 * Contrato extensible para futuros canales de notificación externa
 * (por ejemplo: WhatsApp, Email, SMS o Push).
 *
 * Para integrar un nuevo canal sin modificar IncidentsService, basta con crear
 * un módulo que implemente esta interfaz y escuche los eventos de dominio
 * (`incident.created`, `incident.status_changed`, `incident.note_added`).
 */
export interface NotificationPayload {
  recipient: string;
  subject?: string;
  message: string;
  metadata?: Record<string, unknown>;
}

export interface NotificationChannel {
  readonly channelName: string;
  send(payload: NotificationPayload): Promise<void>;
}
