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
  AlertTriangle,
  Mic,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
} from 'lucide-react';
import { useMemo, useState } from 'react';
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
        (incident.assignedTo?.toLowerCase().includes(query) ?? false)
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

  const handleDragStart = (event: DragStartEvent) => {
    const found = allIncidents.find((i) => i.code === event.active.id);
    setActiveIncident(found ?? null);
  };

  const handleDragEnd = (event: DragEndEvent) => {
    setActiveIncident(null);
    const { active, over } = event;
    if (!over) return;

    const incidentCode = String(active.id);
    const targetStatus = String(over.id) as IncidentStatus;
    const current = allIncidents.find((i) => i.code === incidentCode);

    if (!current || current.status === targetStatus) return;

    updateStatusMutation.mutate({ id: incidentCode, status: targetStatus });
  };

  const highUrgencyOpen = allIncidents.filter(
    (i) => i.urgency === 'alta' && i.status !== 'finalizado',
  ).length;
  const fromAnaCount = allIncidents.filter((i) => i.source === 'ana').length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Tablero de incidencias
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Gestioná reportes del consorcio y seguí en tiempo real las
            incidencias registradas por Ana.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <ButtonLink to="/agents" variant="secondary" size="md">
            <Mic className="h-4 w-4 text-violet-600" />
            Hablar con Ana
          </ButtonLink>
          <Button onClick={() => setIsCreateOpen(true)}>
            <Plus className="h-4 w-4" />
            Nueva incidencia
          </Button>
        </div>
      </div>

      {/* Resumen + Filtros */}
      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-1 flex-wrap items-center gap-2.5">
          <div className="relative min-w-[220px] flex-1 sm:max-w-xs">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar por código, unidad, vecino..."
              className="w-full rounded-lg border border-slate-200 py-2 pr-3 pl-9 text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
            />
          </div>

          <select
            aria-label="Filtrar por urgencia"
            value={urgency}
            onChange={(e) =>
              setUrgency(e.target.value as IncidentUrgency | 'all')
            }
            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 focus:border-indigo-500 focus:outline-none"
          >
            <option value="all">Todas las urgencias</option>
            <option value="alta">Urgencia Alta</option>
            <option value="media">Urgencia Media</option>
            <option value="baja">Urgencia Baja</option>
          </select>

          <select
            aria-label="Filtrar por origen"
            value={source}
            onChange={(e) =>
              setSource(e.target.value as IncidentSource | 'all')
            }
            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 focus:border-indigo-500 focus:outline-none"
          >
            <option value="all">Todos los orígenes</option>
            <option value="ana">Registradas por Ana</option>
            <option value="web">Cargadas manualmente</option>
          </select>

          {hasActiveFilters && (
            <Button variant="ghost" size="sm" onClick={resetFilters}>
              <RotateCcw className="h-3.5 w-3.5" />
              Limpiar
            </Button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500">
          <span className="rounded-lg bg-slate-100 px-2.5 py-1.5 font-medium text-slate-700">
            {hasActiveFilters
              ? `Mostrando ${filteredIncidents.length} de ${allIncidents.length}`
              : `Total: ${allIncidents.length}`}
          </span>
          {highUrgencyOpen > 0 && (
            <span className="inline-flex items-center gap-1 rounded-lg bg-rose-50 px-2.5 py-1.5 font-medium text-rose-700">
              <AlertTriangle className="h-3.5 w-3.5" />
              {highUrgencyOpen} urgencia alta abierta
              {highUrgencyOpen > 1 ? 's' : ''}
            </span>
          )}
          <span className="inline-flex items-center gap-1 rounded-lg bg-violet-50 px-2.5 py-1.5 font-medium text-violet-700">
            <Mic className="h-3.5 w-3.5" />
            {fromAnaCount} por Ana
          </span>
          <button
            type="button"
            onClick={() => refetch()}
            className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-600"
            title="Refrescar tablero"
            aria-label="Refrescar tablero"
          >
            <RefreshCw
              className={`h-4 w-4 ${isFetching ? 'animate-spin text-indigo-600' : ''}`}
            />
          </button>
        </div>
      </div>

      {/* Estado de carga / error / Kanban */}
      {isLoading ? (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
          {STATUS_COLUMNS.map((col) => (
            <div
              key={col.id}
              className="h-[520px] animate-pulse rounded-2xl border border-slate-200 bg-slate-100/80"
            />
          ))}
        </div>
      ) : isError ? (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-center">
          <p className="text-sm font-semibold text-rose-800">
            No se pudieron cargar las incidencias
          </p>
          <p className="mt-1 text-xs text-rose-600">
            {error instanceof Error ? error.message : 'Verificá que el backend esté activo.'}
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
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
            {STATUS_COLUMNS.map((col) => (
              <KanbanColumn
                key={col.id}
                id={col.id}
                label={col.label}
                description={col.description}
                dotColor={col.dotColor}
                headerBg={col.headerBg}
                incidents={byStatus[col.id]}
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
