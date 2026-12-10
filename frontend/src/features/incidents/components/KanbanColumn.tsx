import { useDroppable } from '@dnd-kit/core';
import type { Incident, IncidentStatus } from '../types/incident.types';
import { IncidentCard } from './IncidentCard';

interface KanbanColumnProps {
  id: IncidentStatus;
  label: string;
  description: string;
  dotColor: string;
  headerBg: string;
  incidents: Incident[];
}

export function KanbanColumn({
  id,
  label,
  description,
  dotColor,
  headerBg,
  incidents,
}: KanbanColumnProps) {
  const { setNodeRef, isOver } = useDroppable({ id });

  return (
    <section
      ref={setNodeRef}
      className={`flex min-h-[540px] flex-col rounded-2xl border transition-colors ${
        isOver
          ? 'border-indigo-400 bg-indigo-50/40 ring-2 ring-indigo-500/15'
          : 'border-slate-200/80 bg-slate-100/60'
      }`}
    >
      <header
        className={`flex items-center justify-between rounded-t-2xl border-b px-4 py-3 ${headerBg}`}
      >
        <div className="flex items-center gap-2.5">
          <span className={`h-2.5 w-2.5 rounded-full ${dotColor}`} />
          <div>
            <h2 className="text-sm font-semibold text-slate-900">{label}</h2>
            <p className="text-xs text-slate-500">{description}</p>
          </div>
        </div>
        <span className="inline-flex h-6 min-w-6 items-center justify-center rounded-full bg-white px-2 text-xs font-semibold text-slate-700 shadow-2xs ring-1 ring-slate-200">
          {incidents.length}
        </span>
      </header>

      <div className="flex flex-1 flex-col gap-3 p-3">
        {incidents.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center rounded-xl border border-dashed border-slate-300/80 px-4 py-10 text-center text-xs text-slate-400">
            <p className="font-medium text-slate-500">Sin incidencias aquí</p>
            <p className="mt-1">Arrastrá una tarjeta para moverla a {label}</p>
          </div>
        ) : (
          incidents.map((incident) => (
            <IncidentCard key={incident.code} incident={incident} />
          ))
        )}
      </div>
    </section>
  );
}
