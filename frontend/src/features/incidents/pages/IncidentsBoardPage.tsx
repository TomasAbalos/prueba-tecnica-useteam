import {
  DndContext,
  DragOverlay,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragStartEvent,
} from '@dnd-kit/core';
import {
  ArrowUpRight,
  Mic,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
} from 'lucide-react';
import { useCallback, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Button, ButtonLink } from '../../../shared/ui/Button';
import { CreateIncidentModal } from '../components/CreateIncidentModal';
import { IncidentCard } from '../components/IncidentCard';
import { KanbanColumn } from '../components/KanbanColumn';
import {
  useIncidentsList,
  useUpdateIncidentStatus,
} from '../hooks/useIncidents';
import { useIncidentsFilterStore } from '../store/incidentsFilterStore';
import {
  STATUS_COLUMNS,
  type Incident,
  type IncidentSource,
  type IncidentStatus,
  type IncidentUrgency,
} from '../types/incident.types';

const VALID_STATUS_SET = new Set<string>(STATUS_COLUMNS.map((col) => col.id));

const URGENCY_FILTERS: { id: IncidentUrgency | 'all'; label: string }[] = [
  { id: 'all', label: 'Todas' },
  { id: 'alta', label: 'Alta' },
  { id: 'media', label: 'Media' },
  { id: 'baja', label: 'Baja' },
];

const SOURCE_FILTERS: { id: IncidentSource | 'all'; label: string }[] = [
  { id: 'all', label: 'Todos' },
  { id: 'ana', label: 'Ana' },
  { id: 'web', label: 'Manual' },
];

export function IncidentsBoardPage() {
  const { data, isLoading, isError, error, refetch, isFetching } =
    useIncidentsList();
  const updateStatusMutation = useUpdateIncidentStatus();

  const {
    search,
    urgency,
    source,
    setSearch,
    setUrgency,
    setSource,
    resetFilters,
  } = useIncidentsFilterStore();

  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [activeIncident, setActiveIncident] = useState<Incident | null>(null);

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: { distance: 6 },
    }),
  );

  const allIncidents = data?.data ?? [];

  const filteredIncidents = useMemo(() => {
    const query = search.trim().toLowerCase();
    return allIncidents.filter((incident) => {
      if (urgency !== 'all' && incident.urgency !== urgency) return false;
      if (source !== 'all' && incident.source !== source) return false;
      if (!query) return true;

      return (
        incident.code.toLowerCase().includes(query) ||
        incident.unit.toLowerCase().includes(query) ||
        incident.reporterName.toLowerCase().includes(query) ||
        incident.reason.toLowerCase().includes(query) ||
        (incident.assignedTo?.toLowerCase().includes(query) ?? false) ||
        (incident.category?.toLowerCase().includes(query) ?? false)
      );
    });
  }, [allIncidents, search, urgency, source]);

  const byStatus = useMemo(() => {
    const grouped: Record<IncidentStatus, Incident[]> = {
      inicializado: [],
      en_curso: [],
      finalizado: [],
    };
    for (const incident of filteredIncidents) {
      if (grouped[incident.status]) {
        grouped[incident.status].push(incident);
      }
    }
    return grouped;
  }, [filteredIncidents]);

  const hasActiveFilters =
    search.trim() !== '' || urgency !== 'all' || source !== 'all';

  const handleStatusChange = useCallback(
    (id: string, status: IncidentStatus) => {
      updateStatusMutation.mutate({ id, status });
    },
    [updateStatusMutation],
  );

  const handleDragStart = (event: DragStartEvent) => {
    const found = allIncidents.find((i) => i.code === event.active.id);
    setActiveIncident(found ?? null);
  };

  const handleDragEnd = (event: DragEndEvent) => {
    setActiveIncident(null);
    const { active, over } = event;
    if (!over) return;

    const overId = String(over.id);
    if (!VALID_STATUS_SET.has(overId)) return;

    const incidentCode = String(active.id);
    const targetStatus = overId as IncidentStatus;
    const current = allIncidents.find((i) => i.code === incidentCode);

    if (!current || current.status === targetStatus) return;

    handleStatusChange(incidentCode, targetStatus);
  };

  const stats = useMemo(() => {
    let initCount = 0;
    let inProgressCount = 0;
    let doneCount = 0;
    let urgentOpen = 0;
    let fromAna = 0;

    for (const item of allIncidents) {
      if (item.status === 'inicializado') initCount += 1;
      else if (item.status === 'en_curso') inProgressCount += 1;
      else if (item.status === 'finalizado') doneCount += 1;

      if (item.urgency === 'alta' && item.status !== 'finalizado') {
        urgentOpen += 1;
      }
      if (item.source === 'ana') {
        fromAna += 1;
      }
    }

    const total = allIncidents.length;
    const activeCount = initCount + inProgressCount;
    const anaPercent = total > 0 ? Math.round((fromAna / total) * 100) : 0;
    const activePercent =
      total > 0 ? Math.round((activeCount / total) * 100) : 0;

    return {
      total,
      activeCount,
      initCount,
      inProgressCount,
      doneCount,
      urgentOpen,
      fromAna,
      anaPercent,
      activePercent,
    };
  }, [allIncidents]);

  const totalCount = data?.meta.total ?? stats.total;

  return (
    <div className="space-y-7">
      {/* Encabezado Editorial */}
      <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-[11px] font-semibold tracking-widest text-[var(--ink-muted)] uppercase">
            Administración · Panel Operativo
          </p>
          <h1 className="editorial-title mt-1 text-2xl font-extrabold text-[var(--ink-primary)] sm:text-3xl">
            Tablero de incidencias
          </h1>
          <p className="mt-1 text-xs text-[var(--ink-secondary)] sm:text-sm">
            Gestioná reportes del consorcio y seguí en tiempo real las
            incidencias registradas por Ana.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <ButtonLink to="/agents" variant="ana" size="md">
            <Mic className="h-4 w-4" />
            Hablar con Ana
          </ButtonLink>
          <Button onClick={() => setIsCreateOpen(true)}>
            <Plus className="h-4 w-4" />
            Nueva incidencia
          </Button>
        </div>
      </header>

      {/* Bento Grid Asimétrico de KPIs */}
      <section
        aria-label="Resumen operativo"
        className="grid grid-cols-2 gap-3.5 sm:gap-4 md:grid-cols-12"
      >
        {/* Bento Principal (5 cols): Activas + barra segmentada */}
        <div className="bento-card col-span-2 flex flex-col justify-between gap-5 rounded-3xl p-5 sm:p-6 md:col-span-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <span className="text-xs font-semibold text-[var(--ink-muted)]">
                Incidencias activas
              </span>
              <div className="mt-1.5 flex items-baseline gap-2.5">
                <span className="editorial-num text-4xl font-extrabold text-[var(--ink-primary)] sm:text-5xl">
                  {stats.activeCount}
                </span>
                <span className="text-xs text-[var(--ink-secondary)]">
                  de {totalCount} registradas
                </span>
              </div>
            </div>
            <span className="shrink-0 rounded-full bg-[var(--bg-subtle)] px-2.5 py-1 text-[11px] font-semibold text-[var(--ink-secondary)]">
              {stats.activePercent}% abiertas
            </span>
          </div>

          <div className="space-y-2">
            <div className="flex h-2 w-full gap-1 overflow-hidden rounded-full bg-[var(--bg-subtle)]">
              {stats.total > 0 && (
                <>
                  {stats.initCount > 0 && (
                    <div
                      className="h-full rounded-full transition-all"
                      style={{
                        width: `${(stats.initCount / stats.total) * 100}%`,
                        backgroundColor: 'var(--sky-bar)',
                      }}
                    />
                  )}
                  {stats.inProgressCount > 0 && (
                    <div
                      className="h-full rounded-full transition-all"
                      style={{
                        width: `${(stats.inProgressCount / stats.total) * 100}%`,
                        backgroundColor: 'var(--med-bar)',
                      }}
                    />
                  )}
                  {stats.doneCount > 0 && (
                    <div
                      className="h-full rounded-full transition-all"
                      style={{
                        width: `${(stats.doneCount / stats.total) * 100}%`,
                        backgroundColor: 'var(--low-bar)',
                      }}
                    />
                  )}
                </>
              )}
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--ink-muted)]">
              <span>{stats.initCount} Inicializadas</span>
              <span>{stats.inProgressCount} En curso</span>
              <span>{stats.doneCount} Finalizadas</span>
            </div>
          </div>
        </div>

        {/* Bento Urgencia Alta (3 cols) */}
        <div className="bento-card col-span-1 flex flex-col justify-between rounded-3xl p-5 sm:p-6 md:col-span-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[var(--ink-muted)]">
              Urgencia alta
            </span>
            <span
              className="h-2.5 w-2.5 rounded-full"
              style={{ backgroundColor: 'var(--high-bar)' }}
            />
          </div>
          <div className="my-3">
            <div className="editorial-num text-3xl font-extrabold text-[var(--high-fg)] sm:text-4xl">
              {stats.urgentOpen}
            </div>
            <p className="mt-1 text-xs text-[var(--ink-secondary)]">
              {stats.urgentOpen === 1
                ? 'Abierta prioritaria'
                : 'Abiertas prioritarias'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setUrgency(urgency === 'alta' ? 'all' : 'alta')}
            className="w-fit cursor-pointer rounded-lg bg-[var(--high-bg)] px-2.5 py-1 text-[11px] font-semibold text-[var(--high-fg)] transition-opacity hover:opacity-85"
          >
            {urgency === 'alta' ? 'Mostrar todas' : 'Filtrar altas'}
          </button>
        </div>

        {/* Bento Ana (2 cols) */}
        <div
          className="col-span-1 flex flex-col justify-between rounded-3xl border p-5 sm:p-6 md:col-span-2"
          style={{
            backgroundColor: 'var(--ana-bg)',
            borderColor: 'var(--ana-border)',
          }}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-[var(--ana-fg)]">
              Por Ana
            </span>
            <Mic className="h-4 w-4 text-[var(--ana-fg)]" />
          </div>
          <div className="my-3">
            <div className="editorial-num text-3xl font-extrabold text-[var(--ana-fg)] sm:text-4xl">
              {stats.fromAna}
            </div>
            <p className="mt-1 text-xs text-[var(--ink-secondary)]">
              {stats.anaPercent}% vía voz
            </p>
          </div>
          <Link
            to="/agents"
            className="inline-flex items-center gap-1 text-xs font-bold text-[var(--ana-fg)] hover:underline"
          >
            Ir a Ana
            <ArrowUpRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        {/* Bento Finalizadas (2 cols) */}
        <div className="bento-card col-span-2 flex flex-col justify-between rounded-3xl p-5 sm:p-6 md:col-span-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[var(--ink-muted)]">
              Finalizadas
            </span>
            <span
              className="h-2.5 w-2.5 rounded-full"
              style={{ backgroundColor: 'var(--low-bar)' }}
            />
          </div>
          <div className="my-3">
            <div className="editorial-num text-3xl font-extrabold text-[var(--low-fg)] sm:text-4xl">
              {stats.doneCount}
            </div>
            <p className="mt-1 text-xs text-[var(--ink-secondary)]">
              Resueltas OK
            </p>
          </div>
          <span className="text-[11px] text-[var(--ink-muted)]">
            Historial guardado
          </span>
        </div>
      </section>

      {/* Barra de búsqueda y filtros editorial (100% responsive) */}
      <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
        <div className="flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:items-center">
          <div className="relative w-full sm:w-72">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[var(--ink-muted)]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar código, unidad, vecino..."
              className="editorial-input py-2.5 pr-4 pl-10 text-xs sm:text-sm"
            />
          </div>

          {/* Pills de urgencia con scroll horizontal seguro en pantallas muy chicas */}
          <div className="flex items-center gap-2 overflow-x-auto pb-0.5 sm:pb-0">
            <div
              role="group"
              aria-label="Filtrar por urgencia"
              className="inline-flex shrink-0 items-center gap-1 rounded-2xl border border-[var(--border-soft)] bg-[var(--bg-surface)] p-1"
            >
              {URGENCY_FILTERS.map((opt) => {
                const active = urgency === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setUrgency(opt.id)}
                    className={`cursor-pointer rounded-xl px-3 py-1.5 text-xs font-semibold transition-all ${
                      active
                        ? 'bg-[var(--accent-ink)] text-[var(--accent-ink-fg)]'
                        : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>

            <div
              role="group"
              aria-label="Filtrar por origen"
              className="inline-flex shrink-0 items-center gap-1 rounded-2xl border border-[var(--border-soft)] bg-[var(--bg-surface)] p-1"
            >
              {SOURCE_FILTERS.map((opt) => {
                const active = source === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setSource(opt.id)}
                    className={`cursor-pointer rounded-xl px-3 py-1.5 text-xs font-semibold transition-all ${
                      active
                        ? opt.id === 'ana'
                          ? 'bg-[var(--ana-bg)] text-[var(--ana-fg)]'
                          : 'bg-[var(--accent-ink)] text-[var(--accent-ink-fg)]'
                        : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>

            {hasActiveFilters && (
              <Button variant="ghost" size="sm" onClick={resetFilters}>
                <RotateCcw className="h-3.5 w-3.5" />
                Limpiar
              </Button>
            )}
          </div>
        </div>

        <div className="flex items-center justify-between gap-3 text-xs text-[var(--ink-muted)] xl:justify-end">
          <span className="rounded-xl border border-[var(--border-soft)] bg-[var(--bg-surface)] px-3 py-1.5 font-medium text-[var(--ink-secondary)]">
            {hasActiveFilters
              ? `Mostrando ${filteredIncidents.length} de ${allIncidents.length}`
              : totalCount > allIncidents.length
                ? `Mostrando ${allIncidents.length} de ${totalCount}`
                : `${totalCount} incidencias`}
          </span>

          <button
            type="button"
            onClick={() => refetch()}
            className="rounded-xl border border-[var(--border-soft)] bg-[var(--bg-surface)] p-2 text-[var(--ink-secondary)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--ink-primary)]"
            title="Refrescar tablero"
            aria-label="Refrescar tablero"
          >
            <RefreshCw
              className={`h-4 w-4 ${isFetching ? 'animate-spin text-[var(--ana-fg)]' : ''}`}
            />
          </button>
        </div>
      </div>

      {/* Estado de carga / error / Kanban */}
      {isLoading ? (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          {STATUS_COLUMNS.map((col) => (
            <div
              key={col.id}
              className="h-[460px] animate-pulse rounded-3xl border border-[var(--border-soft)] bg-[var(--bg-subtle)]"
            />
          ))}
        </div>
      ) : isError ? (
        <div className="rounded-3xl border border-[var(--high-border)] bg-[var(--high-bg)] p-7 text-center">
          <p className="text-sm font-bold text-[var(--high-fg)]">
            No se pudieron cargar las incidencias
          </p>
          <p className="mt-1 text-xs text-[var(--ink-secondary)]">
            {error instanceof Error
              ? error.message
              : 'Verificá que el backend esté activo.'}
          </p>
          <Button
            variant="secondary"
            size="sm"
            className="mt-4"
            onClick={() => refetch()}
          >
            Reintentar
          </Button>
        </div>
      ) : (
        <DndContext
          sensors={sensors}
          onDragStart={handleDragStart}
          onDragEnd={handleDragEnd}
        >
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            {STATUS_COLUMNS.map((col) => (
              <KanbanColumn
                key={col.id}
                id={col.id}
                label={col.label}
                description={col.description}
                incidents={byStatus[col.id]}
                isStatusUpdating={updateStatusMutation.isPending}
                onStatusChange={handleStatusChange}
              />
            ))}
          </div>

          <DragOverlay>
            {activeIncident ? (
              <IncidentCard incident={activeIncident} isOverlay />
            ) : null}
          </DragOverlay>
        </DndContext>
      )}

      <CreateIncidentModal
        open={isCreateOpen}
        onClose={() => setIsCreateOpen(false)}
      />
    </div>
  );
}
