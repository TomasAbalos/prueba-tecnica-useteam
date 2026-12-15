import { useDraggable } from '@dnd-kit/core';
import { CSS } from '@dnd-kit/utilities';
import {
  Calendar,
  GripVertical,
  MessageSquareText,
  Mic,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { Badge } from '../../../shared/ui/Badge';
import { formatShortDate } from '../../../shared/utils/date.util';
import {
  STATUS_COLUMNS,
  URGENCY_META,
  type Incident,
  type IncidentStatus,
  type IncidentUrgency,
} from '../types/incident.types';

const URGENCY_BAR_COLOR: Record<IncidentUrgency, string> = {
  alta: 'var(--high-bar)',
  media: 'var(--med-bar)',
  baja: 'var(--low-bar)',
};

function getInitials(name: string): string {
  const parts = name
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

interface IncidentCardProps {
  incident: Incident;
  isOverlay?: boolean;
  isStatusUpdating?: boolean;
  onStatusChange?: (id: string, status: IncidentStatus) => void;
}

export function IncidentCard({
  incident,
  isOverlay = false,
  isStatusUpdating = false,
  onStatusChange,
}: IncidentCardProps) {
  const { attributes, listeners, setNodeRef, transform, isDragging } =
    useDraggable({
      id: incident.code,
      data: { incident },
      disabled: isOverlay,
    });

  const style = transform
    ? { transform: CSS.Translate.toString(transform) }
    : undefined;

  const urgency = URGENCY_META[incident.urgency] ?? URGENCY_META.media;
  const barColor = URGENCY_BAR_COLOR[incident.urgency] ?? 'var(--med-bar)';
  const initials = getInitials(incident.reporterName);
  const notesCount = incident.notes?.length ?? 0;

  return (
    <article
      ref={setNodeRef}
      style={{
        ...style,
        boxShadow: isOverlay ? 'var(--shadow-elevated)' : 'var(--shadow-card)',
      }}
      className={`group relative overflow-hidden rounded-2xl border bg-[var(--bg-surface)] transition-all ${
        isOverlay
          ? 'rotate-1 border-[var(--ana-fg)] ring-2 ring-[var(--ana-fg)]/20'
          : isDragging
            ? 'border-dashed border-[var(--ana-fg)] opacity-40'
            : 'border-[var(--border-soft)] hover:-translate-y-0.5 hover:border-[var(--border-strong)]'
      }`}
    >
      {/* Barra lateral izquierda de prioridad por urgencia */}
      <span
        aria-hidden="true"
        className="absolute top-0 bottom-0 left-0 w-1"
        style={{ backgroundColor: barColor }}
      />

      {/* Superficie arrastrable separada del footer interactivo */}
      <div
        {...listeners}
        {...attributes}
        aria-label={`Arrastrar incidencia ${incident.code}`}
        className={`p-4 pb-3.5 pl-5 select-none ${
          isOverlay ? 'cursor-grabbing' : 'cursor-grab active:cursor-grabbing'
        }`}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="font-mono text-xs font-semibold text-[var(--ink-muted)]">
              {incident.code}
            </span>
            <Badge tone={urgency.tone}>{urgency.label}</Badge>
            {incident.source === 'ana' && (
              <Badge tone="violet">
                <Mic className="h-3 w-3" />
                Ana
              </Badge>
            )}
          </div>
          <GripVertical className="h-4 w-4 shrink-0 text-[var(--ink-muted)] opacity-45 transition-opacity group-hover:opacity-100" />
        </div>

        <p className="editorial-title mt-3 line-clamp-3 text-sm leading-snug font-semibold text-[var(--ink-primary)]">
          {incident.reason}
        </p>

        <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2">
            <span
              aria-hidden="true"
              className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[var(--bg-subtle)] text-[10px] font-bold text-[var(--ink-primary)] ring-1 ring-[var(--border-soft)]"
            >
              {initials}
            </span>
            <span className="truncate text-xs font-medium text-[var(--ink-secondary)]">
              {incident.reporterName}
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            {incident.category && (
              <span className="hidden rounded-md bg-[var(--bg-subtle)] px-2 py-0.5 text-[11px] text-[var(--ink-muted)] sm:inline-block">
                {incident.category}
              </span>
            )}
            <span className="rounded-md bg-[var(--bg-subtle)] px-2 py-0.5 text-[11px] font-bold text-[var(--ink-primary)]">
              {incident.unit}
            </span>
          </div>
        </div>
      </div>

      {/* Footer interactivo independiente del drag surface */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-soft)] px-4 py-2.5 pl-5 text-[11px] text-[var(--ink-muted)]">
        <div className="flex items-center gap-3">
          <span className="inline-flex items-center gap-1 font-mono">
            <Calendar className="h-3 w-3" />
            {formatShortDate(incident.createdAt)}
          </span>
          <span className="inline-flex items-center gap-1 font-mono">
            <MessageSquareText className="h-3 w-3" />
            {notesCount}
          </span>
        </div>

        <div className="flex items-center gap-2">
          {!isOverlay && onStatusChange && (
            <select
              aria-label={`Cambiar estado de ${incident.code}`}
              value={incident.status}
              disabled={isStatusUpdating}
              onChange={(event) => {
                const nextStatus = event.target.value as IncidentStatus;
                if (nextStatus !== incident.status) {
                  onStatusChange(incident.code, nextStatus);
                }
              }}
              className="rounded-lg border border-[var(--border-soft)] bg-[var(--bg-subtle)] px-2 py-1 text-[11px] font-semibold text-[var(--ink-primary)] focus:border-[var(--ana-fg)] focus:outline-none lg:hidden"
            >
              {STATUS_COLUMNS.map((col) => (
                <option key={col.id} value={col.id}>
                  {col.label}
                </option>
              ))}
            </select>
          )}

          <Link
            to={`/incidencias/${encodeURIComponent(incident.code)}`}
            className="font-semibold text-[var(--ink-primary)] transition-colors hover:text-[var(--ana-fg)]"
          >
            Detalle →
          </Link>
        </div>
      </div>
    </article>
  );
}
