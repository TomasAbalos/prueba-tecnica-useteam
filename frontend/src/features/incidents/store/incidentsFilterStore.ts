import { create } from 'zustand';
import type {
  IncidentSource,
  IncidentUrgency,
} from '../types/incident.types';

interface IncidentsFilterState {
  search: string;
  urgency: IncidentUrgency | 'all';
  source: IncidentSource | 'all';
  setSearch: (value: string) => void;
  setUrgency: (value: IncidentUrgency | 'all') => void;
  setSource: (value: IncidentSource | 'all') => void;
  resetFilters: () => void;
}

export const useIncidentsFilterStore = create<IncidentsFilterState>((set) => ({
  search: '',
  urgency: 'all',
  source: 'all',
  setSearch: (search) => set({ search }),
  setUrgency: (urgency) => set({ urgency }),
  setSource: (source) => set({ source }),
  resetFilters: () => set({ search: '', urgency: 'all', source: 'all' }),
}));
