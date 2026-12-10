import {
  ArrowLeft,
  Calendar,
  Clock,
  MessageSquarePlus,
  Mic,
  Save,
  UserCheck,
} from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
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

  useEffect(() => {
    if (!incident) return;
    setUnit(incident.unit);
    setReporterName(incident.reporterName);
    setReason(incident.reason);
    setUrgency(incident.urgency);
    setAssignedTo(incident.assignedTo ?? '');
    setCategory(incident.category ?? '');
    setReporterPhone(incident.reporterPhone ?? '');
    setReporterEmail(incident.reporterEmail ?? '');
  }, [incident]);

  const handleSaveDetails = async (event: FormEvent) => {
    event.preventDefault();
    if (!incident) return;

    await updateIncidentMutation.mutateAsync({
      unit: unit.trim(),
      reporterName: reporterName.trim(),
      reason: reason.trim(),
      urgency,
      assignedTo: assignedTo.trim(),
      category: category.trim(),
      reporterPhone: reporterPhone.trim(),
      reporterEmail: reporterEmail.trim(),
    });
  };

  const handleStatusChange = (newStatus: IncidentStatus) => {
    if (!incident || incident.status === newStatus) return;
    updateStatusMutation.mutate({ id: incident.code, status: newStatus });
  };

  const handleAddNote = async (event: FormEvent) => {
    event.preventDefault();
    if (!noteAuthor.trim() || !noteContent.trim()) return;

    await addNoteMutation.mutateAsync({
      author: noteAuthor.trim(),
      content: noteContent.trim(),
      nextSteps: noteNextSteps.trim() || undefined,
    });

    setNoteContent('');
    setNoteNextSteps('');
  };

  if (isLoading) {
    return (
      <div className="space-y-4">
        <div className="h-8 w-48 animate-pulse rounded-lg bg-slate-200" />
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="h-96 animate-pulse rounded-2xl bg-slate-200 lg:col-span-7" />
          <div className="h-96 animate-pulse rounded-2xl bg-slate-200 lg:col-span-5" />
        </div>
      </div>
    );
  }

  if (isError || !incident) {
    const isNotFound = error instanceof Error && error.message.includes('No se encontró');
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center">
        <p className="text-base font-semibold text-slate-900">
          No encontramos la incidencia "{id}"
        </p>
        <p className="mt-1 text-sm text-slate-500">
          {isNotFound
            ? 'Verificá que el código sea correcto o volvé al tablero para ver todas las incidencias registradas.'
            : error instanceof Error
              ? error.message
              : 'Verificá el código e intentá de nuevo.'}
        </p>
        <div className="mt-4">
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
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-5 sm:flex-row sm:items-center">
        <div className="space-y-2">
          <Link
            to="/incidencias"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 transition-colors hover:text-indigo-600"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Volver al tablero Kanban
          </Link>

          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="font-mono text-2xl font-bold tracking-tight text-slate-900">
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

          <div className="flex flex-wrap items-center gap-4 text-xs text-slate-500">
            <span className="inline-flex items-center gap-1">
              <Calendar className="h-3.5 w-3.5" />
              Creada: {formatDateTime(incident.createdAt)}
            </span>
            <span className="inline-flex items-center gap-1">
              <Clock className="h-3.5 w-3.5" />
              Última actualización: {formatDateTime(incident.updatedAt)}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-xs font-medium text-slate-500">Estado:</span>
          <div className="inline-flex rounded-xl bg-slate-100 p-1">
            {STATUS_COLUMNS.map((col) => {
              const active = incident.status === col.id;
              return (
                <button
                  key={col.id}
                  type="button"
                  disabled={updateStatusMutation.isPending}
                  onClick={() => handleStatusChange(col.id)}
                  className={`cursor-pointer rounded-lg px-3 py-1.5 text-xs font-medium transition-all ${
                    active
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {col.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Main grid */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Datos editables */}
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-2xs lg:col-span-7">
          <div className="mb-5">
            <h2 className="text-base font-semibold text-slate-900">
              Datos de la incidencia
            </h2>
            <p className="text-xs text-slate-500">
              Editá la información principal o completá datos extra de gestión y
              contacto.
            </p>
          </div>

          <form onSubmit={handleSaveDetails} className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Unidad / Departamento
                </label>
                <input
                  type="text"
                  required
                  value={unit}
                  onChange={(e) => setUnit(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Vecino que reporta
                </label>
                <input
                  type="text"
                  required
                  value={reporterName}
                  onChange={(e) => setReporterName(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Motivo / Descripción del problema
              </label>
              <textarea
                required
                rows={4}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                className="w-full resize-none rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Urgencia
                </label>
                <select
                  value={urgency}
                  onChange={(e) =>
                    setUrgency(e.target.value as IncidentUrgency)
                  }
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                >
                  <option value="baja">Baja</option>
                  <option value="media">Media</option>
                  <option value="alta">Alta</option>
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Categoría
                </label>
                <input
                  type="text"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  placeholder="Ej. Plomería, Electricidad"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Responsable asignado
                </label>
                <input
                  type="text"
                  value={assignedTo}
                  onChange={(e) => setAssignedTo(e.target.value)}
                  placeholder="Ej. Carlos (Mantenimiento)"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 border-t border-slate-100 pt-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600">
                  Teléfono / WhatsApp del vecino
                </label>
                <input
                  type="text"
                  value={reporterPhone}
                  onChange={(e) => setReporterPhone(e.target.value)}
                  placeholder="+54 9 11 5555-1234"
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600">
                  Email del vecino
                </label>
                <input
                  type="email"
                  value={reporterEmail}
                  onChange={(e) => setReporterEmail(e.target.value)}
                  placeholder="vecino@ejemplo.com"
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                />
              </div>
            </div>

            <div className="flex justify-end pt-2">
              <Button type="submit" disabled={updateIncidentMutation.isPending}>
                <Save className="h-4 w-4" />
                {updateIncidentMutation.isPending
                  ? 'Guardando...'
                  : 'Guardar cambios'}
              </Button>
            </div>
          </form>
        </section>

        {/* Notas de gestión */}
        <section className="flex flex-col rounded-2xl border border-slate-200 bg-white p-6 shadow-2xs lg:col-span-5">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Notas de gestión
              </h2>
              <p className="text-xs text-slate-500">
                Ana comparte la última nota cuando el vecino consulta el estado.
              </p>
            </div>
            <Badge tone="indigo">{incident.notes?.length ?? 0}</Badge>
          </div>

          <form
            onSubmit={handleAddNote}
            className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4"
          >
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Quién la tomó / Autor *
              </label>
              <input
                type="text"
                required
                value={noteAuthor}
                onChange={(e) => setNoteAuthor(e.target.value)}
                placeholder="Ej. María (Administración)"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm focus:border-indigo-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Qué se hizo *
              </label>
              <textarea
                required
                rows={2}
                value={noteContent}
                onChange={(e) => setNoteContent(e.target.value)}
                placeholder="Ej. Se coordinó visita del plomero de guardia para hoy a las 16:00."
                className="w-full resize-none rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm focus:border-indigo-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">
                Próximos pasos (opcional)
              </label>
              <input
                type="text"
                value={noteNextSteps}
                onChange={(e) => setNoteNextSteps(e.target.value)}
                placeholder="Ej. Confirmar reparación con el vecino"
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm focus:border-indigo-500 focus:outline-none"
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
              <div className="rounded-xl border border-dashed border-slate-200 px-4 py-8 text-center text-xs text-slate-400">
                Todavía no hay notas registradas para esta incidencia.
              </div>
            ) : (
              [...incident.notes].reverse().map((note, idx) => (
                <article
                  key={note._id ?? `${note.createdAt}-${idx}`}
                  className="rounded-xl border border-slate-200/80 bg-white p-3.5"
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="inline-flex items-center gap-1.5 font-semibold text-slate-800">
                      <UserCheck className="h-3.5 w-3.5 text-indigo-500" />
                      {note.author}
                    </span>
                    <span className="text-slate-400">
                      {formatDateTime(note.createdAt)}
                    </span>
                  </div>
                  <p className="mt-2 text-sm text-slate-700">{note.content}</p>
                  {note.nextSteps && (
                    <p className="mt-2 rounded-lg bg-amber-50 px-2.5 py-1.5 text-xs text-amber-800">
                      <span className="font-semibold">Próximos pasos:</span>{' '}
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
