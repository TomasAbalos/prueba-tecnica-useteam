import { useDraggable } from '@dnd-kit/core';
import { CSS } from '@dnd-kit/utilities';
import {
  Building2,
  Calendar,
  GripVertical,
  MessageSquareText,
  Mic,
  User,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { Badge } from '../../../shared/ui/Badge';
import { formatShortDate } from '../../../shared/utils/date.util';
import {
  URGENCY_META,
  type Incident,
} from '../types/incident.types';

interface IncidentCardProps {
  incident: Incident;
  isOverlay?: boolean;
}

export function IncidentCard({
  incident,
  isOverlay = false,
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

  return (
    <div
      ref={setNodeRef}
      style={style}
      {...listeners}
      {...attributes}
      className={`group rounded-xl border bg-white p-4 transition-all select-none ${
        isOverlay
          ? 'rotate-1 cursor-grabbing border-indigo-300 shadow-xl ring-2 ring-indigo-500/20'
          : isDragging
            ? 'opacity-40 border-dashed border-indigo-300'
            : 'cursor-grab border-slate-200/90 shadow-2xs hover:border-indigo-200 hover:shadow-md active:cursor-grabbing'
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="font-mono text-xs font-semibold tracking-tight text-indigo-700">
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
        <GripVertical className="h-4 w-4 shrink-0 text-slate-300 transition-colors group-hover:text-slate-400" />
      </div>

      <p className="mt-2.5 line-clamp-3 text-sm leading-snug font-medium text-slate-800">
        {incident.reason}
      </p>

      <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
        <span className="inline-flex items-center gap-1 font-medium text-slate-700">
          <Building2 className="h-3.5 w-3.5 text-slate-400" />
          {incident.unit}
        </span>
        <span className="inline-flex items-center gap-1">
          <User className="h-3.5 w-3.5 text-slate-400" />
          {incident.reporterName}
        </span>
      </div>

      <div className="mt-3.5 flex items-center justify-between border-t border-slate-100 pt-2.5 text-xs text-slate-400">
        <div className="flex items-center gap-3">
          <span className="inline-flex items-center gap-1">
            <Calendar className="h-3.5 w-3.5" />
            {formatShortDate(incident.createdAt)}
          </span>
          <span className="inline-flex items-center gap-1">
            <MessageSquareText className="h-3.5 w-3.5" />
            {incident.notes?.length ?? 0}
          </span>
        </div>

        <Link
          to={`/incidencias/${encodeURIComponent(incident.code)}`}
          onPointerDown={(event) => event.stopPropagation()}
          className="font-medium text-indigo-600 transition-colors hover:text-indigo-800"
        >
          Ver detalle →
        </Link>
      </div>
    </div>
  );
}
