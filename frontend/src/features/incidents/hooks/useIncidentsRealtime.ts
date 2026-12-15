import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { getSocket } from '../../../shared/api/socketClient';
import { useToastStore } from '../../../shared/store/toastStore';
import type { Incident } from '../types/incident.types';
import { INCIDENTS_QUERY_KEY, syncIncidentInCache } from './useIncidents';

export function useIncidentsRealtime() {
  const queryClient = useQueryClient();
  const addToast = useToastStore((s) => s.addToast);
  const [connected, setConnected] = useState<boolean>(() => getSocket().connected);
  const wasDisconnectedRef = useRef(false);

  useEffect(() => {
    const socket = getSocket();

    const handleConnect = () => {
      setConnected(true);
      if (wasDisconnectedRef.current) {
        wasDisconnectedRef.current = false;
        queryClient.invalidateQueries({ queryKey: INCIDENTS_QUERY_KEY });
      }
    };

    const handleDisconnect = () => {
      wasDisconnectedRef.current = true;
      setConnected(false);
    };

    const handleCreated = (incident: Incident) => {
      syncIncidentInCache(queryClient, incident);
      if (incident.source === 'ana') {
        addToast({
          variant: 'voice',
          title: `Ana registró ${incident.code}`,
          description: `${incident.unit} · ${incident.reporterName} — ${incident.reason}`,
        });
      }
    };

    const handleUpdated = (incident: Incident) => {
      syncIncidentInCache(queryClient, incident);
    };

    const handleStatusChanged = (payload: { incident: Incident }) => {
      if (payload?.incident) {
        syncIncidentInCache(queryClient, payload.incident);
      }
    };

    const handleNoteAdded = (payload: { incident: Incident }) => {
      if (payload?.incident) {
        syncIncidentInCache(queryClient, payload.incident);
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
