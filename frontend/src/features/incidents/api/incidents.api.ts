import { httpRequest } from '../../../shared/api/httpClient';
import type {
  CreateIncidentPayload,
  CreateNotePayload,
  Incident,
  IncidentStatus,
  PaginatedIncidentsResponse,
  UpdateIncidentPayload,
} from '../types/incident.types';

export const incidentsApi = {
  list: () => httpRequest<PaginatedIncidentsResponse>('/incidents?limit=200'),

  getById: (id: string) =>
    httpRequest<Incident>(`/incidents/${encodeURIComponent(id)}`),

  create: (payload: CreateIncidentPayload) =>
    httpRequest<Incident>('/incidents', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  update: (id: string, payload: UpdateIncidentPayload) =>
    httpRequest<Incident>(`/incidents/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  updateStatus: (id: string, status: IncidentStatus) =>
    httpRequest<Incident>(`/incidents/${encodeURIComponent(id)}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    }),

  addNote: (id: string, payload: CreateNotePayload) =>
    httpRequest<Incident>(`/incidents/${encodeURIComponent(id)}/notes`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
};
