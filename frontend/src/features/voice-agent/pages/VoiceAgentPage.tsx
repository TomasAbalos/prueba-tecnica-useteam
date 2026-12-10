import { ConversationProvider, type MessagePayload } from '@elevenlabs/react';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft } from 'lucide-react';
import { useCallback, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useToastStore } from '../../../shared/store/toastStore';
import { agentsApi } from '../api/agents.api';
import { AnaSessionWorkspace } from '../components/AnaSessionWorkspace';
import type {
  AgentIncidentActivity,
  TranscriptEntry,
} from '../types/voice-agent.types';

export function VoiceAgentPage() {
  const addToast = useToastStore((s) => s.addToast);

  const { data: agentStatus } = useQuery({
    queryKey: ['agent-status'],
    queryFn: agentsApi.getStatus,
    staleTime: 30_000,
  });

  const [transcript, setTranscript] = useState<TranscriptEntry[]>([]);
  const [activities, setActivities] = useState<AgentIncidentActivity[]>([]);
  const seenEventIdsRef = useRef<Set<number>>(new Set());

  const appendSystemMessage = useCallback((text: string) => {
    setTranscript((prev) => [
      ...prev,
      {
        id: `sys-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        role: 'system',
        text,
        timestamp: new Date().toISOString(),
      },
    ]);
  }, []);

  const appendUserTypedMessage = useCallback((text: string) => {
    setTranscript((prev) => [
      ...prev,
      {
        id: `typed-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        role: 'user',
        text,
        timestamp: new Date().toISOString(),
      },
    ]);
  }, []);

  const handleMessage = useCallback((payload: MessagePayload) => {
    if (!payload.message?.trim()) return;
    if (
      typeof payload.event_id === 'number' &&
      seenEventIdsRef.current.has(payload.event_id)
    ) {
      return;
    }
    if (typeof payload.event_id === 'number') {
      seenEventIdsRef.current.add(payload.event_id);
    }

    setTranscript((prev) => [
      ...prev,
      {
        id: `msg-${payload.event_id ?? Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        role: payload.role === 'agent' ? 'agent' : 'user',
        text: payload.message.trim(),
        timestamp: new Date().toISOString(),
      },
    ]);
  }, []);

  const handleConnect = useCallback(() => {
    appendSystemMessage('Conectado con Ana. Ya podés hablar.');
  }, [appendSystemMessage]);

  const handleDisconnect = useCallback(() => {
    appendSystemMessage('Sesión con Ana desconectada.');
  }, [appendSystemMessage]);

  const handleError = useCallback(
    (message: string) => {
      addToast({
        variant: 'error',
        title: 'Error en la sesión de voz',
        description: message,
      });
    },
    [addToast],
  );

  const handleActivity = useCallback((activity: AgentIncidentActivity) => {
    setActivities((prev) => [activity, ...prev]);
  }, []);

  const handleClearSession = useCallback(() => {
    seenEventIdsRef.current.clear();
    setTranscript([]);
  }, []);

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div>
          <Link
            to="/incidencias"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 transition-colors hover:text-indigo-600"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Volver al tablero de incidencias
          </Link>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">
            Atención al vecino por voz
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Hablá con Ana para registrar una nueva incidencia o consultar el
            estado real de un reporte existente.
          </p>
        </div>
      </div>

      <ConversationProvider
        onMessage={handleMessage}
        onConnect={handleConnect}
        onDisconnect={handleDisconnect}
        onError={handleError}
      >
        <AnaSessionWorkspace
          agentStatus={agentStatus}
          transcript={transcript}
          activities={activities}
          onActivity={handleActivity}
          onSystemMessage={appendSystemMessage}
          onUserTypedMessage={appendUserTypedMessage}
          onClearSession={handleClearSession}
        />
      </ConversationProvider>
    </div>
  );
}
