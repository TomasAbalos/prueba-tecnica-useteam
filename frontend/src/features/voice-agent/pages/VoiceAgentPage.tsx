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

  const { data: agentStatus, error: agentStatusQueryError } = useQuery({
    queryKey: ['agent-status'],
    queryFn: agentsApi.getStatus,
    staleTime: 30_000,
  });

  const agentStatusError =
    agentStatusQueryError instanceof Error
      ? agentStatusQueryError.message
      : null;

  const [transcript, setTranscript] = useState<TranscriptEntry[]>([]);
  const [streamingAgentText, setStreamingAgentText] = useState<string>('');
  const [activities, setActivities] = useState<AgentIncidentActivity[]>([]);

  // Clave compuesta `${role}:${event_id}` por sesión para no descartar respuestas
  // de Ana que compartan número de event_id con la transcripción del vecino.
  const seenEventKeysRef = useRef<Set<string>>(new Set());
  const lastTypedUserMessageRef = useRef<{ text: string; at: number } | null>(
    null,
  );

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
    lastTypedUserMessageRef.current = { text: text.trim(), at: Date.now() };
    setTranscript((prev) => [
      ...prev,
      {
        id: `typed-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        role: 'user',
        text: text.trim(),
        timestamp: new Date().toISOString(),
      },
    ]);
  }, []);

  const handleMessage = useCallback((payload: MessagePayload) => {
    const cleaned = payload.message?.trim();
    if (!cleaned) return;

    const role: 'agent' | 'user' = payload.role === 'agent' ? 'agent' : 'user';

    if (typeof payload.event_id === 'number') {
      const eventKey = `${role}:${payload.event_id}`;
      if (seenEventKeysRef.current.has(eventKey)) {
        return;
      }
      seenEventKeysRef.current.add(eventKey);
    }

    // Evita duplicar si el usuario envió un mensaje escrito y luego llegó el eco
    if (role === 'user' && lastTypedUserMessageRef.current) {
      const { text, at } = lastTypedUserMessageRef.current;
      if (text === cleaned && Date.now() - at < 4000) {
        lastTypedUserMessageRef.current = null;
        return;
      }
    }

    if (role === 'agent') {
      setStreamingAgentText('');
    }

    setTranscript((prev) => [
      ...prev,
      {
        id: `msg-${role}-${payload.event_id ?? Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        role,
        text: cleaned,
        timestamp: new Date().toISOString(),
      },
    ]);
  }, []);

  const handleAgentChatResponsePart = useCallback(
    (part: { text?: string; type?: string }) => {
      if (part.type === 'start') {
        setStreamingAgentText(part.text ?? '');
        return;
      }
      if (part.type === 'delta' && part.text) {
        setStreamingAgentText((prev) => prev + part.text);
        return;
      }
      if (part.type === 'stop') {
        setStreamingAgentText((prev) => {
          const finalText = (prev + (part.text ?? '')).trim();
          return finalText;
        });
      }
    },
    [],
  );

  const handleDebug = useCallback((props: unknown) => {
    if (!props || typeof props !== 'object') return;
    const event = props as { type?: string; response?: string };
    if (
      event.type === 'tentative_agent_response' &&
      typeof event.response === 'string' &&
      event.response.trim()
    ) {
      setStreamingAgentText(event.response.trim());
    }
  }, []);

  const handleAgentResponseCorrection = useCallback(
    (correction: {
      original_agent_response?: string;
      corrected_agent_response?: string;
    }) => {
      const corrected = correction.corrected_agent_response?.trim();
      if (!corrected) return;

      setStreamingAgentText('');
      setTranscript((prev) => {
        const next = [...prev];
        for (let i = next.length - 1; i >= 0; i -= 1) {
          if (next[i].role === 'agent') {
            next[i] = { ...next[i], text: corrected };
            return next;
          }
        }
        return next;
      });
    },
    [],
  );

  const handleConnect = useCallback(() => {
    seenEventKeysRef.current.clear();
    setStreamingAgentText('');
    appendSystemMessage('Conectado con Ana. Ya podés hablar.');
  }, [appendSystemMessage]);

  const handleDisconnect = useCallback(() => {
    setStreamingAgentText('');
    appendSystemMessage('Llamada con Ana finalizada.');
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
    seenEventKeysRef.current.clear();
    setStreamingAgentText('');
    setTranscript([]);
  }, []);

  return (
    <div className="space-y-7">
      <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <Link
            to="/incidencias"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--ink-muted)] transition-colors hover:text-[var(--ink-primary)]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Volver al tablero
          </Link>
          <p className="mt-2 text-[11px] font-semibold tracking-widest text-[var(--ana-fg)] uppercase">
            ElevenLabs Agents · Voz Bidireccional
          </p>
          <h1 className="editorial-title mt-1 text-2xl font-extrabold text-[var(--ink-primary)] sm:text-3xl">
            Atención al vecino por voz
          </h1>
          <p className="mt-1 text-xs text-[var(--ink-secondary)] sm:text-sm">
            Hablá con Ana para registrar una nueva incidencia o consultar el
            estado real de un reporte existente.
          </p>
        </div>

        {agentStatus && (
          <div className="flex w-fit flex-wrap items-center gap-2 rounded-2xl border border-[var(--border-soft)] bg-[var(--bg-surface)] px-3.5 py-2 font-mono text-[11px] text-[var(--ink-secondary)]">
            <span>{agentStatus.models.llm}</span>
            <span className="text-[var(--ink-muted)]">·</span>
            <span>{agentStatus.models.tts}</span>
            <span className="text-[var(--ink-muted)]">·</span>
            <span>{agentStatus.language.toUpperCase()}</span>
          </div>
        )}
      </header>

      <ConversationProvider
        onMessage={handleMessage}
        onAgentChatResponsePart={handleAgentChatResponsePart}
        onAgentResponseCorrection={handleAgentResponseCorrection}
        onDebug={handleDebug}
        onConnect={handleConnect}
        onDisconnect={handleDisconnect}
        onError={handleError}
      >
        <AnaSessionWorkspace
          agentStatus={agentStatus}
          agentStatusError={agentStatusError}
          transcript={transcript}
          streamingAgentText={streamingAgentText}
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
