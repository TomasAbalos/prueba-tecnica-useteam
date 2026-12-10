export type IncidentUrgency = 'baja' | 'media' | 'alta';
export type IncidentStatus = 'inicializado' | 'en_curso' | 'finalizado';
export type IncidentSource = 'web' | 'ana';

export interface ManagementNote {
  _id?: string;
  author: string;
  content: string;
  nextSteps?: string;
  createdAt: string;
}

export interface Incident {
  _id: string;
  code: string;
  unit: string;
  reporterName: string;
  reporterPhone?: string;
  reporterEmail?: string;
  reason: string;
  urgency: IncidentUrgency;
  status: IncidentStatus;
  source: IncidentSource;
  assignedTo?: string;
  category?: string;
  notes: ManagementNote[];
  createdAt: string;
  updatedAt: string;
}

export interface PaginatedIncidentsResponse {
  data: Incident[];
  meta: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

export interface CreateIncidentPayload {
  unit: string;
  reporterName: string;
  reason: string;
  urgency: IncidentUrgency;
  source?: IncidentSource;
  reporterPhone?: string;
  reporterEmail?: string;
  category?: string;
  assignedTo?: string;
}

export interface UpdateIncidentPayload {
  unit?: string;
  reporterName?: string;
  reason?: string;
  urgency?: IncidentUrgency;
  reporterPhone?: string;
  reporterEmail?: string;
  category?: string;
  assignedTo?: string;
}

export interface CreateNotePayload {
  author: string;
  content: string;
  nextSteps?: string;
}

export const STATUS_COLUMNS: {
  id: IncidentStatus;
  label: string;
  description: string;
  dotColor: string;
  headerBg: string;
}[] = [
  {
    id: 'inicializado',
    label: 'Inicializado',
    description: 'Recién reportadas',
    dotColor: 'bg-sky-500',
    headerBg: 'bg-sky-50/70 border-sky-100',
  },
  {
    id: 'en_curso',
    label: 'En curso',
    description: 'En gestión activa',
    dotColor: 'bg-amber-500',
    headerBg: 'bg-amber-50/70 border-amber-100',
  },
  {
    id: 'finalizado',
    label: 'Finalizado',
    description: 'Resueltas',
    dotColor: 'bg-emerald-500',
    headerBg: 'bg-emerald-50/70 border-emerald-100',
  },
];

export const URGENCY_META: Record<
  IncidentUrgency,
  { label: string; tone: 'emerald' | 'amber' | 'red' }
> = {
  baja: { label: 'Baja', tone: 'emerald' },
  media: { label: 'Media', tone: 'amber' },
  alta: { label: 'Alta', tone: 'red' },
};

export const STATUS_LABELS: Record<IncidentStatus, string> = {
  inicializado: 'Inicializado',
  en_curso: 'En curso',
  finalizado: 'Finalizado',
};
