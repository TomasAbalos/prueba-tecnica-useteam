import { useDroppable } from '@dnd-kit/core';
import type { Incident, IncidentStatus } from '../types/incident.types';
import { IncidentCard } from './IncidentCard';

const COLUMN_DOT_VAR: Record<IncidentStatus, string> = {
  inicializado: 'var(--sky-bar)',
  en_curso: 'var(--med-bar)',
  finalizado: 'var(--low-bar)',
};

interface KanbanColumnProps {
  id: IncidentStatus;
  label: string;
  description: string;
  incidents: Incident[];
  isStatusUpdating: boolean;
  onStatusChange: (id: string, status: IncidentStatus) => void;
}

export function KanbanColumn({
  id,
  label,
  description,
  incidents,
  isStatusUpdating,
  onStatusChange,
}: KanbanColumnProps) {
  const { setNodeRef, isOver } = useDroppable({ id });

  return (
    <section className="flex flex-col gap-3">
      <header className="flex items-center justify-between px-1">
        <div className="flex items-center gap-2.5">
          <span
            className="h-2.5 w-2.5 rounded-full"
            style={{ backgroundColor: COLUMN_DOT_VAR[id] }}
          />
          <div>
            <div className="flex items-center gap-2">
              <h2 className="editorial-title text-sm font-bold text-[var(--ink-primary)]">
                {label}
              </h2>
              <span className="rounded-full bg-[var(--bg-subtle)] px-2 py-0.5 font-mono text-[11px] font-semibold text-[var(--ink-secondary)]">
                {incidents.length}
              </span>
            </div>
            <p className="text-[11px] text-[var(--ink-muted)]">{description}</p>
          </div>
        </div>
      </header>

      <div
        ref={setNodeRef}
        className={`flex min-h-[260px] flex-1 flex-col gap-3.5 rounded-3xl border p-3 transition-all lg:min-h-[500px] ${
          isOver
            ? 'border-[var(--ana-fg)] bg-[var(--ana-bg)]/60 ring-2 ring-[var(--ana-fg)]/15'
            : 'border-[var(--border-soft)] bg-[var(--bg-subtle)]/75'
        }`}
      >
        {incidents.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center rounded-2xl border border-dashed border-[var(--border-strong)] px-4 py-10 text-center text-xs text-[var(--ink-muted)]">
            <p className="font-semibold text-[var(--ink-secondary)]">
              Sin incidencias en {label}
            </p>
            <p className="mt-1 hidden lg:block">
              Arrastrá una tarjeta hasta aquí para actualizar su estado
            </p>
            <p className="mt-1 lg:hidden">
              Cambiá el estado desde el selector de cada tarjeta
            </p>
          </div>
        ) : (
          incidents.map((incident) => (
            <IncidentCard
              key={incident.code}
              incident={incident}
              isStatusUpdating={isStatusUpdating}
              onStatusChange={onStatusChange}
            />
          ))
        )}
      </div>
    </section>
  );
}
