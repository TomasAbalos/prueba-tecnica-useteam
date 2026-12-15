import {
  useConversationControls,
  useConversationInput,
  useConversationMode,
  useConversationStatus,
} from '@elevenlabs/react';
import {
  AlertCircle,
  CheckCircle2,
  ExternalLink,
  Loader2,
  Mic,
  MicOff,
  PhoneCall,
  PhoneOff,
  Search,
  Send,
  Volume2,
} from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { useToastStore } from '../../../shared/store/toastStore';
import { Badge } from '../../../shared/ui/Badge';
import { Button } from '../../../shared/ui/Button';
import { formatDateTime, formatTime } from '../../../shared/utils/date.util';
import { STATUS_LABELS } from '../../incidents/types/incident.types';
import { agentsApi, type AgentStatusResponse } from '../api/agents.api';
import { useAnaClientTools } from '../tools/useAnaClientTools';
import type {
  AgentIncidentActivity,
  TranscriptEntry,
} from '../types/voice-agent.types';
import {
  AudioWaveformVisualizer,
  type VisualizerMode,
} from './AudioWaveformVisualizer';

interface AnaSessionWorkspaceProps {
  agentStatus?: AgentStatusResponse;
  agentStatusError?: string | null;
  transcript: TranscriptEntry[];
  streamingAgentText: string;
  activities: AgentIncidentActivity[];
  onActivity: (activity: AgentIncidentActivity) => void;
  onSystemMessage: (text: string) => void;
  onUserTypedMessage: (text: string) => void;
  onClearSession: () => void;
}

export function AnaSessionWorkspace({
  agentStatus,
  agentStatusError,
  transcript,
  streamingAgentText,
  activities,
  onActivity,
  onSystemMessage,
  onUserTypedMessage,
  onClearSession,
}: AnaSessionWorkspaceProps) {
  const {
    startSession,
    endSession,
    sendUserMessage,
    getInputByteFrequencyData,
    getOutputByteFrequencyData,
  } = useConversationControls();
  const { status, message: statusError } = useConversationStatus();
  const { isSpeaking, isListening } = useConversationMode();
  const { isMuted, setMuted } = useConversationInput();
  const addToast = useToastStore((s) => s.addToast);

  const [starting, setStarting] = useState(false);
  const startingRef = useRef(false);
  const isMountedRef = useRef(true);
  const [localError, setLocalError] = useState<string | null>(null);
  const [draftText, setDraftText] = useState('');
  const transcriptEndRef = useRef<HTMLDivElement | null>(null);

  // Registra las Client Tools de Ana (create_incident y get_incident_status)
  useAnaClientTools({ onActivity });

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    transcriptEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [transcript, streamingAgentText]);

  const isConnected = status === 'connected';
  const isConnecting = status === 'connecting' || starting;

  const visualizerMode: VisualizerMode = isConnecting
    ? 'connecting'
    : isConnected
      ? isSpeaking
        ? 'speaking'
        : 'listening'
      : 'idle';

  const handleStartCall = async () => {
    if (startingRef.current || isConnected || status === 'connecting') {
      return;
    }
    startingRef.current = true;
    setLocalError(null);
    setStarting(true);

    try {
      if (!navigator.mediaDevices?.getUserMedia) {
        throw new Error(
          'Tu navegador no permite acceso al micrófono (asegurate de usar localhost o HTTPS).',
        );
      }

      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      // Liberamos el stream temporal; el SDK abrirá su propia pista de audio
      stream.getTracks().forEach((track) => track.stop());

      if (!isMountedRef.current) return;

      onSystemMessage('Obteniendo sesión segura con Ana...');
      const { signedUrl } = await agentsApi.getSignedUrl();

      if (!isMountedRef.current) return;

      startSession({
        signedUrl,
        connectionType: 'websocket',
      });
    } catch (error) {
      if (!isMountedRef.current) return;
      const msg =
        error instanceof Error
          ? error.message
          : 'No se pudo iniciar la llamada con Ana.';
      setLocalError(msg);
      addToast({
        variant: 'error',
        title: 'Error al conectar con Ana',
        description: msg,
      });
    } finally {
      startingRef.current = false;
      if (isMountedRef.current) {
        setStarting(false);
      }
    }
  };

  const handleEndCall = () => {
    endSession();
  };

  const handleSendText = (event: FormEvent) => {
    event.preventDefault();
    const cleaned = draftText.trim();
    if (!cleaned || !isConnected) return;

    try {
      sendUserMessage(cleaned);
      onUserTypedMessage(cleaned);
      setDraftText('');
    } catch {
      addToast({
        variant: 'error',
        title: 'No se pudo enviar el mensaje',
        description: 'La sesión con Ana ya no está activa.',
      });
    }
  };

  const displayError =
    localError ||
    (status === 'error' ? statusError : null) ||
    agentStatusError ||
    null;

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
      {/* Bento Izquierdo (5 cols): Estudio de voz + Visualizador de ondas */}
      <section className="bento-card flex flex-col justify-between gap-6 rounded-3xl p-5 sm:p-7 lg:col-span-5">
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11px] font-semibold tracking-wider text-[var(--ink-muted)] uppercase">
              Estudio de voz
            </span>
            <Badge
              tone={
                isConnected
                  ? isSpeaking
                    ? 'violet'
                    : 'emerald'
                  : isConnecting
                    ? 'amber'
                    : status === 'error'
                      ? 'red'
                      : 'slate'
              }
            >
              {isConnected
                ? isSpeaking
                  ? 'Ana hablando'
                  : isListening
                    ? 'Escuchando'
                    : 'Conectada'
                : isConnecting
                  ? 'Conectando...'
                  : status === 'error'
                    ? 'Error'
                    : 'Lista para hablar'}
            </Badge>
          </div>

          {/* Visualizador de ondas reactivo en tiempo real */}
          <div className="flex flex-col items-center justify-center gap-3 rounded-3xl border border-[var(--border-soft)] bg-[var(--bg-subtle)] px-4 py-6 text-center">
            <AudioWaveformVisualizer
              mode={visualizerMode}
              isMuted={isMuted}
              getInputByteFrequencyData={getInputByteFrequencyData}
              getOutputByteFrequencyData={getOutputByteFrequencyData}
            />
            <div className="space-y-1">
              <h2 className="editorial-title text-base font-bold text-[var(--ink-primary)]">
                Ana · Atención al Vecino
              </h2>
              <p className="mx-auto max-w-xs text-xs leading-relaxed text-[var(--ink-secondary)]">
                {isConnected
                  ? isSpeaking
                    ? 'Ana te está respondiendo por voz y texto en tiempo real.'
                    : isMuted
                      ? 'Tu micrófono está silenciado.'
                      : 'Hablá con naturalidad; Ana escucha y consulta el sistema en vivo.'
                  : 'Iniciá una llamada de voz para reportar un problema o consultar el estado de una incidencia.'}
              </p>
            </div>
          </div>

          {displayError && (
            <div className="flex items-start gap-2 rounded-2xl border border-[var(--high-border)] bg-[var(--high-bg)] p-3.5 text-xs text-[var(--high-fg)]">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{displayError}</span>
            </div>
          )}

          {agentStatus && !agentStatus.configured && (
            <div className="flex items-start gap-2 rounded-2xl border border-[var(--med-border)] bg-[var(--med-bg)] p-3.5 text-xs text-[var(--med-fg)]">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>
                Falta configurar <code>ELEVENLABS_API_KEY</code> en el backend.
              </span>
            </div>
          )}

          {/* Controles principales */}
          <div className="flex flex-col gap-2.5 sm:flex-row">
            {!isConnected ? (
              <Button
                size="lg"
                className="flex-1"
                disabled={isConnecting || agentStatus?.configured === false}
                onClick={handleStartCall}
              >
                {isConnecting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Conectando con Ana...
                  </>
                ) : (
                  <>
                    <PhoneCall className="h-4 w-4" />
                    Hablar con Ana
                  </>
                )}
              </Button>
            ) : (
              <>
                <Button
                  size="lg"
                  variant="danger"
                  className="flex-1"
                  onClick={handleEndCall}
                >
                  <PhoneOff className="h-4 w-4" />
                  Finalizar llamada
                </Button>
                <Button
                  size="lg"
                  variant="secondary"
                  onClick={() => setMuted(!isMuted)}
                  title={isMuted ? 'Activar micrófono' : 'Silenciar micrófono'}
                >
                  {isMuted ? (
                    <>
                      <MicOff className="h-4 w-4 text-[var(--high-fg)]" />
                      Silenciado
                    </>
                  ) : (
                    <>
                      <Mic className="h-4 w-4 text-[var(--low-fg)]" />
                      Micrófono
                    </>
                  )}
                </Button>
              </>
            )}
          </div>
        </div>

        {/* Frases de ejemplo */}
        <div className="space-y-2.5 border-t border-[var(--border-soft)] pt-5">
          <p className="text-[11px] font-semibold tracking-wider text-[var(--ink-muted)] uppercase">
            Probá decirle a Ana
          </p>
          <div className="space-y-2 text-xs text-[var(--ink-secondary)]">
            <div className="rounded-2xl bg-[var(--bg-subtle)] p-3.5">
              <span className="font-bold text-[var(--ink-primary)]">
                Caso 1 · Registrar:
              </span>{' '}
              "Hola Ana, soy Juan Pérez del 5° A y tengo una filtración de agua
              en el baño."
            </div>
            <div className="rounded-2xl bg-[var(--bg-subtle)] p-3.5">
              <span className="font-bold text-[var(--ink-primary)]">
                Caso 2 · Consultar:
              </span>{' '}
              "Ana, tengo la incidencia INC-0001, ¿en qué estado está?"
            </div>
          </div>
        </div>
      </section>

      {/* Bento Derecho (7 cols): Chat en tiempo real + Acciones reales en MongoDB */}
      <div className="flex flex-col gap-5 lg:col-span-7">
        {/* Chat en vivo */}
        <section className="bento-card flex h-[400px] flex-col rounded-3xl sm:h-[430px]">
          <header className="flex items-center justify-between border-b border-[var(--border-soft)] px-5 py-4 sm:px-6">
            <div>
              <h3 className="editorial-title text-sm font-bold text-[var(--ink-primary)]">
                Chat en tiempo real · Audio + Texto
              </h3>
              <p className="text-xs text-[var(--ink-muted)]">
                Cada intervención del vecino y de Ana queda plasmada al instante
              </p>
            </div>
            {transcript.length > 0 && !isConnected && (
              <Button variant="ghost" size="sm" onClick={onClearSession}>
                Limpiar
              </Button>
            )}
          </header>

          <div className="flex-1 space-y-3 overflow-y-auto px-5 py-4 sm:px-6">
            {transcript.length === 0 && !streamingAgentText ? (
              <div className="flex h-full flex-col items-center justify-center text-center text-xs text-[var(--ink-muted)]">
                <Mic className="mb-2.5 h-6 w-6 opacity-50" />
                <p className="font-semibold text-[var(--ink-secondary)]">
                  Aún no comenzó la conversación
                </p>
                <p className="mt-1 max-w-xs">
                  Tocá "Hablar con Ana" para iniciar la llamada. Ana te saludará
                  por voz y su respuesta aparecerá acá en vivo.
                </p>
              </div>
            ) : (
              <>
                {transcript.map((entry) => {
                  if (entry.role === 'system') {
                    return (
                      <div key={entry.id} className="text-center">
                        <span className="inline-block rounded-full bg-[var(--bg-subtle)] px-3 py-1 text-[11px] text-[var(--ink-muted)]">
                          {entry.text}
                        </span>
                      </div>
                    );
                  }

                  const isAgent = entry.role === 'agent';
                  const timeLabel = formatTime(entry.timestamp);

                  return (
                    <div
                      key={entry.id}
                      className={`flex ${isAgent ? 'justify-start' : 'justify-end'}`}
                    >
                      <div
                        className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm ${
                          isAgent
                            ? 'rounded-tl-sm border border-[var(--ana-border)] bg-[var(--ana-bg)] text-[var(--ink-primary)]'
                            : 'rounded-tr-sm bg-[var(--accent-ink)] text-[var(--accent-ink-fg)]'
                        }`}
                      >
                        <div className="mb-1 flex items-center justify-between gap-3">
                          <span
                            className={`inline-flex items-center gap-1 text-[10px] font-bold tracking-wide uppercase ${
                              isAgent ? 'text-[var(--ana-fg)]' : 'opacity-75'
                            }`}
                          >
                            {isAgent && <Volume2 className="h-3 w-3" />}
                            {isAgent ? 'Ana' : 'Vecino'}
                          </span>
                          <span
                            className={`font-mono text-[10px] ${
                              isAgent ? 'text-[var(--ink-muted)]' : 'opacity-70'
                            }`}
                          >
                            {timeLabel}
                          </span>
                        </div>
                        <p className="leading-relaxed">{entry.text}</p>
                      </div>
                    </div>
                  );
                })}

                {streamingAgentText && (
                  <div className="flex justify-start">
                    <div className="max-w-[85%] rounded-2xl rounded-tl-sm border border-[var(--ana-border)] bg-[var(--ana-bg)] px-4 py-3 text-sm text-[var(--ink-primary)]">
                      <div className="mb-1 flex items-center gap-1.5 text-[10px] font-bold tracking-wide text-[var(--ana-fg)] uppercase">
                        <Volume2 className="h-3 w-3 animate-pulse" />
                        Ana · hablando en vivo
                      </div>
                      <p className="leading-relaxed">{streamingAgentText}</p>
                    </div>
                  </div>
                )}
              </>
            )}
            <div ref={transcriptEndRef} />
          </div>

          <form
            onSubmit={handleSendText}
            className="flex items-center gap-2 border-t border-[var(--border-soft)] px-4 py-3 sm:px-5"
          >
            <input
              type="text"
              disabled={!isConnected}
              value={draftText}
              onChange={(e) => setDraftText(e.target.value)}
              placeholder={
                isConnected
                  ? 'Opcional: escribí un código o mensaje complementario...'
                  : 'Iniciá la llamada de voz para conversar con Ana'
              }
              className="editorial-input flex-1 px-3.5 py-2 text-xs disabled:opacity-55 sm:text-sm"
            />
            <Button
              type="submit"
              size="sm"
              variant="secondary"
              disabled={!isConnected || !draftText.trim()}
              aria-label="Enviar mensaje"
            >
              <Send className="h-3.5 w-3.5" />
            </Button>
          </form>
        </section>

        {/* Acciones reales en MongoDB */}
        <section className="bento-card rounded-3xl p-5 sm:p-6">
          <div className="mb-3.5 flex items-center justify-between gap-2">
            <div>
              <h3 className="editorial-title text-sm font-bold text-[var(--ink-primary)]">
                Acciones en el sistema (datos reales)
              </h3>
              <p className="text-xs text-[var(--ink-muted)]">
                Cada incidencia creada o consultada por Ana se refleja en vivo
                en MongoDB y el tablero.
              </p>
            </div>
            <Link
              to="/incidencias"
              className="shrink-0 text-xs font-bold text-[var(--ana-fg)] hover:underline"
            >
              Ver tablero →
            </Link>
          </div>

          {activities.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[var(--border-strong)] px-4 py-6 text-center text-xs text-[var(--ink-muted)]">
              Cuando Ana registre o consulte una incidencia, aparecerá acá con
              su código real y acceso directo al detalle.
            </div>
          ) : (
            <div className="space-y-2.5">
              {activities.map((item) => (
                <div
                  key={item.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--border-soft)] bg-[var(--bg-subtle)] p-3.5"
                >
                  <div className="flex min-w-0 items-start gap-2.5">
                    {item.action === 'created' ? (
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[var(--low-fg)]" />
                    ) : item.action === 'consulted' ? (
                      <Search className="mt-0.5 h-4 w-4 shrink-0 text-[var(--ana-fg)]" />
                    ) : (
                      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[var(--med-fg)]" />
                    )}
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-xs font-bold text-[var(--ink-primary)]">
                          {item.code}
                        </span>
                        {item.incident && (
                          <Badge
                            tone={
                              item.action === 'created' ? 'emerald' : 'indigo'
                            }
                          >
                            {STATUS_LABELS[item.incident.status]}
                          </Badge>
                        )}
                        <span className="font-mono text-[11px] text-[var(--ink-muted)]">
                          {formatDateTime(item.timestamp)}
                        </span>
                      </div>
                      <p className="mt-0.5 text-xs text-[var(--ink-secondary)]">
                        {item.incident
                          ? `${item.incident.unit} · ${item.incident.reporterName} — ${item.incident.reason}`
                          : item.message}
                      </p>
                    </div>
                  </div>

                  {item.incident && (
                    <Link
                      to={`/incidencias/${encodeURIComponent(item.incident.code)}`}
                      className="inline-flex shrink-0 items-center gap-1 rounded-xl border border-[var(--border-soft)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-semibold text-[var(--ink-primary)] transition-colors hover:border-[var(--ana-border)] hover:text-[var(--ana-fg)]"
                    >
                      Abrir detalle
                      <ExternalLink className="h-3 w-3" />
                    </Link>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
