export enum IncidentUrgency {
  BAJA = 'baja',
  MEDIA = 'media',
  ALTA = 'alta',
}

export enum IncidentStatus {
  INICIALIZADO = 'inicializado',
  EN_CURSO = 'en_curso',
  FINALIZADO = 'finalizado',
}

export enum IncidentSource {
  WEB = 'web',
  ANA = 'ana',
}

export const INCIDENT_STATUS_LABELS: Record<IncidentStatus, string> = {
  [IncidentStatus.INICIALIZADO]: 'Inicializado',
  [IncidentStatus.EN_CURSO]: 'En curso',
  [IncidentStatus.FINALIZADO]: 'Finalizado',
};

export const INCIDENT_URGENCY_LABELS: Record<IncidentUrgency, string> = {
  [IncidentUrgency.BAJA]: 'Baja',
  [IncidentUrgency.MEDIA]: 'Media',
  [IncidentUrgency.ALTA]: 'Alta',
};
