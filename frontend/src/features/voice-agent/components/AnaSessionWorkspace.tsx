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
  Headphones,
  Loader2,
  Mic,
  MicOff,
  PhoneCall,
  PhoneOff,
  Search,
  Send,
  Sparkles,
  Volume2,
} from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { useToastStore } from '../../../shared/store/toastStore';
import { Badge } from '../../../shared/ui/Badge';
import { Button } from '../../../shared/ui/Button';
import { formatDateTime } from '../../../shared/utils/date.util';
import { STATUS_LABELS } from '../../incidents/types/incident.types';
import { agentsApi, type AgentStatusResponse } from '../api/agents.api';
import { useAnaClientTools } from '../tools/useAnaClientTools';
import type {
  AgentIncidentActivity,
  TranscriptEntry,
} from '../types/voice-agent.types';

interface AnaSessionWorkspaceProps {
  agentStatus?: AgentStatusResponse;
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
  transcript,
  streamingAgentText,
  activities,
  onActivity,
  onSystemMessage,
  onUserTypedMessage,
  onClearSession,
}: AnaSessionWorkspaceProps) {
  const { startSession, endSession, sendUserMessage } =
    useConversationControls();
  const { status, message: statusError } = useConversationStatus();
  const { isSpeaking, isListening } = useConversationMode();
  const { isMuted, setMuted } = useConversationInput();
  const addToast = useToastStore((s) => s.addToast);

  const [starting, setStarting] = useState(false);
  const startingRef = useRef(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [draftText, setDraftText] = useState('');
  const transcriptEndRef = useRef<HTMLDivElement | null>(null);

  // Registra las Client Tools de Ana (create_incident y get_incident_status)
  useAnaClientTools({ onActivity });

  useEffect(() => {
    transcriptEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [transcript, streamingAgentText]);

  const isConnected = status === 'connected';
  const isConnecting = status === 'connecting' || starting;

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

      onSystemMessage('Obteniendo sesión segura con Ana...');
      const { signedUrl } = await agentsApi.getSignedUrl();

      startSession({
        signedUrl,
        connectionType: 'websocket',
      });
    } catch (error) {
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
      setStarting(false);
    }
  };

  const handleEndCall = () => {
    endSession();
    onSystemMessage('Llamada finalizada.');
  };

  const handleSendText = (event: FormEvent) => {
    event.preventDefault();
    const cleaned = draftText.trim();
    if (!cleaned || !isConnected) return;
    sendUserMessage(cleaned);
    onUserTypedMessage(cleaned);
    setDraftText('');
  };

  const displayError = localError || (status === 'error' ? statusError : null);

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      {/* Panel de llamada con Ana */}
      <section className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 shadow-2xs lg:col-span-5">
        <div>
          <div className="flex items-center justify-between gap-2">
            <Badge tone="violet">
              <Sparkles className="h-3 w-3" />
              ElevenLabs Agents
            </Badge>
            <Badge
              tone={
                isConnected
                  ? 'emerald'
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

          {/* Esfera interactiva */}
          <div className="my-8 flex flex-col items-center text-center">
            <div className="relative flex h-36 w-36 items-center justify-center">
              {isConnected && (
                <span
                  className={`absolute inset-0 rounded-full ${
                    isSpeaking
                      ? 'animate-ping bg-violet-400/30'
                      : 'animate-pulse bg-emerald-400/20'
                  }`}
                />
              )}
              <div
                className={`relative flex h-28 w-28 items-center justify-center rounded-full shadow-lg transition-all duration-300 ${
                  isConnected
                    ? isSpeaking
                      ? 'scale-105 bg-gradient-to-br from-violet-600 to-indigo-600 text-white'
                      : 'bg-gradient-to-br from-emerald-500 to-teal-600 text-white'
                    : isConnecting
                      ? 'bg-gradient-to-br from-amber-400 to-orange-500 text-white'
                      : 'bg-gradient-to-br from-slate-800 to-slate-900 text-white'
                }`}
              >
                {isConnecting ? (
                  <Loader2 className="h-10 w-10 animate-spin" />
                ) : isConnected ? (
                  isSpeaking ? (
                    <Volume2 className="h-11 w-11" />
                  ) : (
                    <Mic className="h-11 w-11" />
                  )
                ) : (
                  <Headphones className="h-10 w-10" />
                )}
              </div>
            </div>

            <h2 className="mt-4 text-lg font-bold text-slate-900">
              Ana · Atención al Vecino
            </h2>
            <p className="mt-1 max-w-xs text-xs leading-relaxed text-slate-500">
              {isConnected
                ? isSpeaking
                  ? 'Ana te está respondiendo por voz...'
                  : isMuted
                    ? 'Tu micrófono está silenciado.'
                    : 'Hablá con naturalidad; Ana te escucha y consulta el sistema en vivo.'
                : 'Iniciá una llamada de voz para reportar un inconveniente o consultar el estado de tu incidencia.'}
            </p>
          </div>

          {displayError && (
            <div className="mb-4 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{displayError}</span>
            </div>
          )}

          {agentStatus && !agentStatus.configured && (
            <div className="mb-4 flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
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
                className="flex-1 bg-violet-600 hover:bg-violet-700 focus-visible:outline-violet-600"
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
                      <MicOff className="h-4 w-4 text-rose-600" />
                      Silenciado
                    </>
                  ) : (
                    <>
                      <Mic className="h-4 w-4 text-emerald-600" />
                      Micrófono
                    </>
                  )}
                </Button>
              </>
            )}
          </div>
        </div>

        {/* Ejemplos + info técnica */}
        <div className="mt-6 space-y-3 border-t border-slate-100 pt-5">
          <p className="text-xs font-semibold tracking-wide text-slate-500 uppercase">
            Probá decirle a Ana:
          </p>
          <div className="space-y-2 text-xs text-slate-600">
            <div className="rounded-xl bg-slate-50 p-3 ring-1 ring-slate-200/70">
              <span className="font-semibold text-slate-800">
                Caso 1 · Registrar:
              </span>{' '}
              "Hola Ana, soy Juan Pérez del 5° A y tengo una filtración de agua
              en el baño."
            </div>
            <div className="rounded-xl bg-slate-50 p-3 ring-1 ring-slate-200/70">
              <span className="font-semibold text-slate-800">
                Caso 2 · Consultar:
              </span>{' '}
              "Ana, tengo la incidencia INC-0001, ¿en qué estado está?"
            </div>
          </div>

          {agentStatus && (
            <div className="flex flex-wrap items-center gap-2 pt-2 text-[11px] text-slate-400">
              <span>LLM: {agentStatus.models.llm}</span>
              <span>•</span>
              <span>TTS: {agentStatus.models.tts}</span>
              <span>•</span>
              <span>Idioma: {agentStatus.language.toUpperCase()}</span>
            </div>
          )}
        </div>
      </section>

      {/* Panel derecho: Transcripción en vivo + Actividad real en MongoDB */}
      <div className="flex flex-col gap-6 lg:col-span-7">
        {/* Transcripción */}
        <section className="flex h-[420px] flex-col rounded-2xl border border-slate-200 bg-white shadow-2xs">
          <header className="flex items-center justify-between border-b border-slate-100 px-5 py-3.5">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                Chat en tiempo real (Audio + Texto)
              </h3>
              <p className="text-xs text-slate-500">
                Todo lo que decís y lo que responde Ana por voz queda plasmado al
                instante
              </p>
            </div>
            {transcript.length > 0 && !isConnected && (
              <Button variant="ghost" size="sm" onClick={onClearSession}>
                Limpiar
              </Button>
            )}
          </header>

          <div className="flex-1 space-y-3 overflow-y-auto px-5 py-4">
            {transcript.length === 0 && !streamingAgentText ? (
              <div className="flex h-full flex-col items-center justify-center text-center text-xs text-slate-400">
                <Mic className="mb-2 h-6 w-6 text-slate-300" />
                <p className="font-medium text-slate-500">
                  Aún no comenzó la conversación
                </p>
                <p className="mt-1 max-w-xs">
                  Presioná "Hablar con Ana" para iniciar la llamada. Ana te va a
                  saludar por voz y su mensaje aparecerá acá en vivo.
                </p>
              </div>
            ) : (
              <>
                {transcript.map((entry) => {
                  if (entry.role === 'system') {
                    return (
                      <div key={entry.id} className="text-center">
                        <span className="inline-block rounded-full bg-slate-100 px-3 py-1 text-[11px] text-slate-500">
                          {entry.text}
                        </span>
                      </div>
                    );
                  }

                  const isAgent = entry.role === 'agent';
                  const timeLabel = new Intl.DateTimeFormat('es-AR', {
                    hour: '2-digit',
                    minute: '2-digit',
                  }).format(new Date(entry.timestamp));

                  return (
                    <div
                      key={entry.id}
                      className={`flex ${isAgent ? 'justify-start' : 'justify-end'}`}
                    >
                      <div
                        className={`max-w-[82%] rounded-2xl px-4 py-2.5 text-sm shadow-2xs ${
                          isAgent
                            ? 'rounded-tl-sm bg-violet-50 text-slate-800 ring-1 ring-violet-100'
                            : 'rounded-tr-sm bg-indigo-600 text-white'
                        }`}
                      >
                        <div className="mb-0.5 flex items-center justify-between gap-3">
                          <span
                            className={`inline-flex items-center gap-1 text-[10px] font-semibold tracking-wide uppercase ${
                              isAgent ? 'text-violet-600' : 'text-indigo-200'
                            }`}
                          >
                            {isAgent && <Volume2 className="h-3 w-3" />}
                            {isAgent ? 'Ana' : 'Vecino'}
                          </span>
                          <span
                            className={`text-[10px] ${
                              isAgent ? 'text-slate-400' : 'text-indigo-200'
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
                    <div className="max-w-[82%] rounded-2xl rounded-tl-sm bg-violet-50/90 px-4 py-2.5 text-sm text-slate-800 shadow-2xs ring-1 ring-violet-200">
                      <div className="mb-0.5 flex items-center gap-1.5 text-[10px] font-semibold tracking-wide text-violet-600 uppercase">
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

          {/* Envío opcional de texto durante llamada activa */}
          <form
            onSubmit={handleSendText}
            className="flex items-center gap-2 border-t border-slate-100 px-4 py-3"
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
              className="flex-1 rounded-lg border border-slate-200 px-3 py-1.5 text-sm focus:border-violet-500 focus:outline-none disabled:bg-slate-50 disabled:text-slate-400"
            />
            <Button
              type="submit"
              size="sm"
              variant="secondary"
              disabled={!isConnected || !draftText.trim()}
            >
              <Send className="h-3.5 w-3.5" />
            </Button>
          </form>
        </section>

        {/* Actividad real de Ana contra MongoDB */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
          <div className="mb-3 flex items-center justify-between">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                Acciones en el sistema (datos reales)
              </h3>
              <p className="text-xs text-slate-500">
                Cada incidencia creada o consultada por Ana se refleja en vivo
                en MongoDB y el tablero.
              </p>
            </div>
            <Link
              to="/incidencias"
              className="text-xs font-medium text-indigo-600 hover:text-indigo-800"
            >
              Ver tablero →
            </Link>
          </div>

          {activities.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-200 px-4 py-6 text-center text-xs text-slate-400">
              Cuando Ana registre o consulte una incidencia, aparecerá acá con
              su código real y acceso directo al detalle.
            </div>
          ) : (
            <div className="space-y-2.5">
              {activities.map((item) => (
                <div
                  key={item.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200/80 bg-slate-50/70 p-3.5"
                >
                  <div className="flex items-start gap-2.5">
                    {item.action === 'created' ? (
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                    ) : item.action === 'consulted' ? (
                      <Search className="mt-0.5 h-4 w-4 shrink-0 text-indigo-600" />
                    ) : (
                      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                    )}
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-xs font-bold text-slate-900">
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
                        <span className="text-[11px] text-slate-400">
                          {formatDateTime(item.timestamp)}
                        </span>
                      </div>
                      <p className="mt-0.5 text-xs text-slate-600">
                        {item.incident
                          ? `${item.incident.unit} · ${item.incident.reporterName} — ${item.incident.reason}`
                          : item.message}
                      </p>
                    </div>
                  </div>

                  {item.incident && (
                    <Link
                      to={`/incidencias/${encodeURIComponent(item.incident.code)}`}
                      className="inline-flex items-center gap-1 rounded-lg bg-white px-2.5 py-1.5 text-xs font-medium text-indigo-600 shadow-2xs ring-1 ring-slate-200 transition-colors hover:bg-indigo-50"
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
