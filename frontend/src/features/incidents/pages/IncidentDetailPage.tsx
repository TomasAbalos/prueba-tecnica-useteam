import {
  ArrowLeft,
  Calendar,
  Clock,
  MessageSquarePlus,
  Mic,
  Save,
  UserCheck,
} from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ApiError } from '../../../shared/api/httpClient';
import { Badge } from '../../../shared/ui/Badge';
import { Button, ButtonLink } from '../../../shared/ui/Button';
import { formatDateTime } from '../../../shared/utils/date.util';
import {
  useAddIncidentNote,
  useIncidentDetail,
  useUpdateIncident,
  useUpdateIncidentStatus,
} from '../hooks/useIncidents';
import {
  STATUS_COLUMNS,
  URGENCY_META,
  type Incident,
  type IncidentStatus,
  type IncidentUrgency,
} from '../types/incident.types';

export function IncidentDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { data: incident, isLoading, isError, error } = useIncidentDetail(id);

  const updateIncidentMutation = useUpdateIncident(id ?? '');
  const updateStatusMutation = useUpdateIncidentStatus();
  const addNoteMutation = useAddIncidentNote(id ?? '');

  const [unit, setUnit] = useState('');
  const [reporterName, setReporterName] = useState('');
  const [reason, setReason] = useState('');
  const [urgency, setUrgency] = useState<IncidentUrgency>('media');
  const [assignedTo, setAssignedTo] = useState('');
  const [category, setCategory] = useState('');
  const [reporterPhone, setReporterPhone] = useState('');
  const [reporterEmail, setReporterEmail] = useState('');

  const [noteAuthor, setNoteAuthor] = useState('');
  const [noteContent, setNoteContent] = useState('');
  const [noteNextSteps, setNoteNextSteps] = useState('');

  const syncedIncidentIdRef = useRef<string | null>(null);

  const isDirty = Boolean(
    incident &&
      (unit.trim() !== incident.unit ||
        reporterName.trim() !== incident.reporterName ||
        reason.trim() !== incident.reason ||
        urgency !== incident.urgency ||
        assignedTo.trim() !== (incident.assignedTo ?? '') ||
        category.trim() !== (incident.category ?? '') ||
        reporterPhone.trim() !== (incident.reporterPhone ?? '') ||
        reporterEmail.trim() !== (incident.reporterEmail ?? '')),
  );

  const isDirtyRef = useRef(isDirty);
  isDirtyRef.current = isDirty;

  const hydrateForm = (source: Incident) => {
    setUnit(source.unit);
    setReporterName(source.reporterName);
    setReason(source.reason);
    setUrgency(source.urgency);
    setAssignedTo(source.assignedTo ?? '');
    setCategory(source.category ?? '');
    setReporterPhone(source.reporterPhone ?? '');
    setReporterEmail(source.reporterEmail ?? '');
    syncedIncidentIdRef.current = source._id;
  };

  useEffect(() => {
    if (!incident) return;
    if (syncedIncidentIdRef.current !== incident._id || !isDirtyRef.current) {
      hydrateForm(incident);
    }
  }, [incident]);

  const handleSaveDetails = async (event: FormEvent) => {
    event.preventDefault();
    if (!incident || !isDirty) return;

    try {
      const updated = await updateIncidentMutation.mutateAsync({
        unit: unit.trim(),
        reporterName: reporterName.trim(),
        reason: reason.trim(),
        urgency,
        assignedTo: assignedTo.trim(),
        category: category.trim(),
        reporterPhone: reporterPhone.trim(),
        reporterEmail: reporterEmail.trim(),
      });
      hydrateForm(updated);
    } catch {
      // El error ya se notifica al usuario mediante el toast de useUpdateIncident
    }
  };

  const handleStatusChange = (newStatus: IncidentStatus) => {
    if (!incident || incident.status === newStatus) return;
    updateStatusMutation.mutate({ id: incident.code, status: newStatus });
  };

  const handleAddNote = async (event: FormEvent) => {
    event.preventDefault();
    if (!noteAuthor.trim() || !noteContent.trim()) return;

    try {
      await addNoteMutation.mutateAsync({
        author: noteAuthor.trim(),
        content: noteContent.trim(),
        nextSteps: noteNextSteps.trim() || undefined,
      });

      setNoteContent('');
      setNoteNextSteps('');
    } catch {
      // El error ya se notifica al usuario mediante el toast de useAddIncidentNote
    }
  };

  if (isLoading) {
    return (
      <div className="space-y-5">
        <div className="h-10 w-56 animate-pulse rounded-2xl bg-[var(--bg-subtle)]" />
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="h-96 animate-pulse rounded-3xl bg-[var(--bg-subtle)] lg:col-span-7" />
          <div className="h-96 animate-pulse rounded-3xl bg-[var(--bg-subtle)] lg:col-span-5" />
        </div>
      </div>
    );
  }

  if (isError || !incident) {
    const isNotFound = error instanceof ApiError && error.statusCode === 404;
    return (
      <div className="bento-card rounded-3xl p-8 text-center">
        <p className="editorial-title text-lg font-bold text-[var(--ink-primary)]">
          No encontramos la incidencia "{id}"
        </p>
        <p className="mx-auto mt-1.5 max-w-md text-sm text-[var(--ink-secondary)]">
          {isNotFound
            ? 'Verificá que el código sea correcto o volvé al tablero para ver todas las incidencias registradas.'
            : error instanceof Error
              ? error.message
              : 'Verificá el código e intentá de nuevo.'}
        </p>
        <div className="mt-5">
          <ButtonLink to="/incidencias" variant="secondary">
            <ArrowLeft className="h-4 w-4" />
            Volver al tablero
          </ButtonLink>
        </div>
      </div>
    );
  }

  const urgencyMeta = URGENCY_META[incident.urgency] ?? URGENCY_META.media;

  return (
    <div className="space-y-7">
      {/* Header Editorial */}
      <header className="flex flex-col justify-between gap-4 border-b border-[var(--border-soft)] pb-6 lg:flex-row lg:items-end">
        <div className="space-y-2.5">
          <Link
            to="/incidencias"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--ink-muted)] transition-colors hover:text-[var(--ink-primary)]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Volver al tablero
          </Link>

          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="editorial-title font-mono text-2xl font-extrabold text-[var(--ink-primary)] sm:text-3xl">
              {incident.code}
            </h1>
            <Badge tone={urgencyMeta.tone}>Urgencia {urgencyMeta.label}</Badge>
            {incident.source === 'ana' && (
              <Badge tone="violet">
                <Mic className="h-3 w-3" />
                Registrada por Ana
              </Badge>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[var(--ink-muted)]">
            <span className="inline-flex items-center gap-1.5">
              <Calendar className="h-3.5 w-3.5" />
              Creada: {formatDateTime(incident.createdAt)}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Clock className="h-3.5 w-3.5" />
              Actualizada: {formatDateTime(incident.updatedAt)}
            </span>
          </div>
        </div>

        <div className="flex flex-col gap-1.5 sm:flex-row sm:items-center">
          <span className="text-xs font-semibold text-[var(--ink-muted)]">
            Estado:
          </span>
          <div
            role="group"
            aria-label="Cambiar estado de la incidencia"
            className="grid w-full grid-cols-3 gap-1 rounded-2xl border border-[var(--border-soft)] bg-[var(--bg-surface)] p-1 sm:inline-flex sm:w-auto"
          >
            {STATUS_COLUMNS.map((col) => {
              const active = incident.status === col.id;
              return (
                <button
                  key={col.id}
                  type="button"
                  aria-pressed={active}
                  disabled={updateStatusMutation.isPending}
                  onClick={() => handleStatusChange(col.id)}
                  className={`cursor-pointer rounded-xl px-3 py-2 text-xs font-semibold transition-all ${
                    active
                      ? 'bg-[var(--accent-ink)] text-[var(--accent-ink-fg)]'
                      : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                  }`}
                >
                  {col.label}
                </button>
              );
            })}
          </div>
        </div>
      </header>

      {/* Bento Grid 2 columnas */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Bento Izquierdo: Ficha editable */}
        <section className="bento-card rounded-3xl p-5 sm:p-7 lg:col-span-7">
          <div className="mb-5">
            <h2 className="editorial-title text-base font-bold text-[var(--ink-primary)]">
              Ficha de la incidencia
            </h2>
            <p className="mt-0.5 text-xs text-[var(--ink-secondary)]">
              Editá la información principal o completá datos extra de gestión y
              contacto.
            </p>
          </div>

          <form onSubmit={handleSaveDetails} className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="detail-unit"
                  className="mb-1.5 block text-xs font-semibold text-[var(--ink-secondary)]"
                >
                  Unidad / Departamento
                </label>
                <input
                  id="detail-unit"
                  type="text"
                  required
                  maxLength={50}
                  value={unit}
                  onChange={(e) => setUnit(e.target.value)}
                  className="editorial-input px-3.5 py-2.5 text-sm"
                />
              </div>

              <div>
                <label
                  htmlFor="detail-reporter"
                  className="mb-1.5 block text-xs font-semibold text-[var(--ink-secondary)]"
                >
                  Vecino que reporta
                </label>
                <input
                  id="detail-reporter"
                  type="text"
                  required
                  maxLength={120}
                  value={reporterName}
                  onChange={(e) => setReporterName(e.target.value)}
                  className="editorial-input px-3.5 py-2.5 text-sm"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="detail-reason"
                className="mb-1.5 block text-xs font-semibold text-[var(--ink-secondary)]"
              >
                Motivo / Descripción del problema
              </label>
              <textarea
                id="detail-reason"
                required
                maxLength={1000}
                rows={4}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                className="editorial-input resize-none px-3.5 py-2.5 text-sm"
              />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div>
                <label
                  htmlFor="detail-urgency"
                  className="mb-1.5 block text-xs font-semibold text-[var(--ink-secondary)]"
                >
                  Urgencia
                </label>
                <select
                  id="detail-urgency"
                  value={urgency}
                  onChange={(e) =>
                    setUrgency(e.target.value as IncidentUrgency)
                  }
                  className="editorial-input px-3.5 py-2.5 text-sm"
                >
                  <option value="baja">Baja</option>
                  <option value="media">Media</option>
                  <option value="alta">Alta</option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="detail-category"
                  className="mb-1.5 block text-xs font-semibold text-[var(--ink-secondary)]"
                >
                  Categoría
                </label>
                <input
                  id="detail-category"
                  type="text"
                  maxLength={80}
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  placeholder="Ej. Plomería"
                  className="editorial-input px-3.5 py-2.5 text-sm"
                />
              </div>

              <div>
                <label
                  htmlFor="detail-assigned"
                  className="mb-1.5 block text-xs font-semibold text-[var(--ink-secondary)]"
                >
                  Responsable asignado
                </label>
                <input
                  id="detail-assigned"
                  type="text"
                  maxLength={120}
                  value={assignedTo}
                  onChange={(e) => setAssignedTo(e.target.value)}
                  placeholder="Ej. Carlos"
                  className="editorial-input px-3.5 py-2.5 text-sm"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 border-t border-[var(--border-soft)] pt-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="detail-phone"
                  className="mb-1.5 block text-xs font-medium text-[var(--ink-muted)]"
                >
                  Teléfono / WhatsApp del vecino
                </label>
                <input
                  id="detail-phone"
                  type="text"
                  maxLength={40}
                  value={reporterPhone}
                  onChange={(e) => setReporterPhone(e.target.value)}
                  placeholder="+54 9 11 5555-1234"
                  className="editorial-input px-3.5 py-2.5 text-sm"
                />
              </div>

              <div>
                <label
                  htmlFor="detail-email"
                  className="mb-1.5 block text-xs font-medium text-[var(--ink-muted)]"
                >
                  Email del vecino
                </label>
                <input
                  id="detail-email"
                  type="email"
                  value={reporterEmail}
                  onChange={(e) => setReporterEmail(e.target.value)}
                  placeholder="vecino@ejemplo.com"
                  className="editorial-input px-3.5 py-2.5 text-sm"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
              {isDirty && (
                <span className="text-xs font-medium text-[var(--med-fg)]">
                  Tenés cambios sin guardar
                </span>
              )}
              <Button
                type="submit"
                disabled={!isDirty || updateIncidentMutation.isPending}
              >
                <Save className="h-4 w-4" />
                {updateIncidentMutation.isPending
                  ? 'Guardando...'
                  : 'Guardar cambios'}
              </Button>
            </div>
          </form>
        </section>

        {/* Bento Derecho: Notas de gestión */}
        <section className="bento-card flex flex-col rounded-3xl p-5 sm:p-7 lg:col-span-5">
          <div className="mb-4 flex items-center justify-between gap-2">
            <div>
              <h2 className="editorial-title text-base font-bold text-[var(--ink-primary)]">
                Notas de gestión
              </h2>
              <p className="mt-0.5 text-xs text-[var(--ink-secondary)]">
                Ana comparte la última nota cuando el vecino consulta el estado.
              </p>
            </div>
            <Badge tone="indigo">{incident.notes?.length ?? 0}</Badge>
          </div>

          <form
            onSubmit={handleAddNote}
            className="space-y-3 rounded-2xl border border-[var(--border-soft)] bg-[var(--bg-subtle)] p-4"
          >
            <div>
              <label
                htmlFor="note-author"
                className="mb-1 block text-xs font-semibold text-[var(--ink-secondary)]"
              >
                Quién la tomó / Autor *
              </label>
              <input
                id="note-author"
                type="text"
                required
                maxLength={120}
                value={noteAuthor}
                onChange={(e) => setNoteAuthor(e.target.value)}
                placeholder="Ej. María (Administración)"
                className="editorial-input px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label
                htmlFor="note-content"
                className="mb-1 block text-xs font-semibold text-[var(--ink-secondary)]"
              >
                Qué se hizo *
              </label>
              <textarea
                id="note-content"
                required
                maxLength={1500}
                rows={2}
                value={noteContent}
                onChange={(e) => setNoteContent(e.target.value)}
                placeholder="Ej. Se coordinó visita del plomero de guardia para hoy a las 16:00."
                className="editorial-input resize-none px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label
                htmlFor="note-next-steps"
                className="mb-1 block text-xs font-medium text-[var(--ink-muted)]"
              >
                Próximos pasos (opcional)
              </label>
              <input
                id="note-next-steps"
                type="text"
                maxLength={500}
                value={noteNextSteps}
                onChange={(e) => setNoteNextSteps(e.target.value)}
                placeholder="Ej. Confirmar reparación con el vecino"
                className="editorial-input px-3 py-2 text-sm"
              />
            </div>

            <Button
              type="submit"
              size="sm"
              className="w-full"
              disabled={addNoteMutation.isPending}
            >
              <MessageSquarePlus className="h-4 w-4" />
              {addNoteMutation.isPending
                ? 'Agregando nota...'
                : 'Agregar nota de gestión'}
            </Button>
          </form>

          <div className="mt-5 flex-1 space-y-3 overflow-y-auto">
            {!incident.notes || incident.notes.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-[var(--border-strong)] px-4 py-8 text-center text-xs text-[var(--ink-muted)]">
                Todavía no hay notas registradas para esta incidencia.
              </div>
            ) : (
              [...incident.notes].reverse().map((note, idx) => (
                <article
                  key={note._id ?? `${note.createdAt}-${idx}`}
                  className="rounded-2xl border border-[var(--border-soft)] bg-[var(--bg-subtle)]/55 p-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="inline-flex items-center gap-1.5 font-bold text-[var(--ink-primary)]">
                      <UserCheck className="h-3.5 w-3.5 text-[var(--ana-fg)]" />
                      {note.author}
                    </span>
                    <span className="font-mono text-[11px] text-[var(--ink-muted)]">
                      {formatDateTime(note.createdAt)}
                    </span>
                  </div>
                  <p className="mt-2 text-sm leading-relaxed text-[var(--ink-secondary)]">
                    {note.content}
                  </p>
                  {note.nextSteps && (
                    <p className="mt-2.5 rounded-xl border border-[var(--med-border)] bg-[var(--med-bg)] px-3 py-2 text-xs text-[var(--med-fg)]">
                      <span className="font-bold">Próximos pasos:</span>{' '}
                      {note.nextSteps}
                    </p>
                  )}
                </article>
              ))
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
