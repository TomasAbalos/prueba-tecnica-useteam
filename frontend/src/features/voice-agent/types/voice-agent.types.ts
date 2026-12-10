import type { Incident } from '../../incidents/types/incident.types';

export interface TranscriptEntry {
  id: string;
  role: 'user' | 'agent' | 'system';
  text: string;
  timestamp: string;
}

export interface AgentIncidentActivity {
  id: string;
  action: 'created' | 'consulted' | 'not_found';
  code: string;
  incident?: Incident;
  message: string;
  timestamp: string;
}

export interface CreateIncidentToolInput {
  reporterName: string;
  unit: string;
  reason: string;
  urgency: string;
  reporterPhone?: string;
}

export interface GetIncidentStatusToolInput {
  code: string;
}
