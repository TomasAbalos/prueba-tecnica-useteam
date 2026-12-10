import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { getSocket } from '../../../shared/api/socketClient';
import { useToastStore } from '../../../shared/store/toastStore';
import type {
  Incident,
  PaginatedIncidentsResponse,
} from '../types/incident.types';
import { INCIDENTS_QUERY_KEY, incidentDetailKey } from './useIncidents';

export function useIncidentsRealtime() {
  const queryClient = useQueryClient();
  const addToast = useToastStore((s) => s.addToast);
  const [connected, setConnected] = useState<boolean>(() => getSocket().connected);

  useEffect(() => {
    const socket = getSocket();

    const upsertIncident = (incoming: Incident) => {
      queryClient.setQueryData<PaginatedIncidentsResponse>(
        INCIDENTS_QUERY_KEY,
        (prev) => {
          if (!prev) return prev;
          const exists = prev.data.some((item) => item.code === incoming.code);
          if (exists) {
            return {
              ...prev,
              data: prev.data.map((item) =>
                item.code === incoming.code ? incoming : item,
              ),
            };
          }
          return {
            ...prev,
            data: [incoming, ...prev.data],
            meta: { ...prev.meta, total: prev.meta.total + 1 },
          };
        },
      );

      queryClient.setQueryData<Incident>(
        incidentDetailKey(incoming.code),
        incoming,
      );
      queryClient.setQueryData<Incident>(
        incidentDetailKey(incoming._id),
        incoming,
      );
    };

    const handleConnect = () => setConnected(true);
    const handleDisconnect = () => setConnected(false);

    const handleCreated = (incident: Incident) => {
      upsertIncident(incident);
      if (incident.source === 'ana') {
        addToast({
          variant: 'voice',
          title: `Ana registró ${incident.code}`,
          description: `${incident.unit} · ${incident.reporterName} — ${incident.reason}`,
        });
      }
    };

    const handleUpdated = (incident: Incident) => {
      upsertIncident(incident);
    };

    const handleStatusChanged = (payload: { incident: Incident }) => {
      if (payload?.incident) {
        upsertIncident(payload.incident);
      }
    };

    const handleNoteAdded = (payload: { incident: Incident }) => {
      if (payload?.incident) {
        upsertIncident(payload.incident);
      }
    };

    socket.on('connect', handleConnect);
    socket.on('disconnect', handleDisconnect);
    socket.on('incident:created', handleCreated);
    socket.on('incident:updated', handleUpdated);
    socket.on('incident:status_changed', handleStatusChanged);
    socket.on('incident:note_added', handleNoteAdded);

    return () => {
      socket.off('connect', handleConnect);
      socket.off('disconnect', handleDisconnect);
      socket.off('incident:created', handleCreated);
      socket.off('incident:updated', handleUpdated);
      socket.off('incident:status_changed', handleStatusChanged);
      socket.off('incident:note_added', handleNoteAdded);
    };
  }, [queryClient, addToast]);

  return { connected };
}
