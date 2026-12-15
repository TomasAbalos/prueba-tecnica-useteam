import {
  type QueryClient,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import { useToastStore } from '../../../shared/store/toastStore';
import { incidentsApi } from '../api/incidents.api';
import {
  STATUS_LABELS,
  type CreateIncidentPayload,
  type CreateNotePayload,
  type Incident,
  type IncidentStatus,
  type PaginatedIncidentsResponse,
  type UpdateIncidentPayload,
} from '../types/incident.types';

export const INCIDENTS_QUERY_KEY = ['incidents'] as const;

export const incidentDetailKey = (id: string) => ['incidents', id] as const;

export function syncIncidentInCache(
  queryClient: QueryClient,
  incoming: Incident,
) {
  queryClient.setQueryData<PaginatedIncidentsResponse>(
    INCIDENTS_QUERY_KEY,
    (prev) => {
      if (!prev) return prev;
      const exists = prev.data.some((item) => item.code === incoming.code);
      if (exists) {
        return {
          ...prev,
          data: prev.data.map((item) =>
            item.code === incoming.code ? incoming : item,
          ),
        };
      }
      return {
        ...prev,
        data: [incoming, ...prev.data],
        meta: { ...prev.meta, total: prev.meta.total + 1 },
      };
    },
  );

  queryClient.setQueryData<Incident>(incidentDetailKey(incoming.code), incoming);
  queryClient.setQueryData<Incident>(incidentDetailKey(incoming._id), incoming);

  // Sincroniza también cualquier detalle abierto por alias/código sin normalizar (ej. /incidencias/1)
  const cachedEntries = queryClient.getQueriesData<Incident>({
    queryKey: INCIDENTS_QUERY_KEY,
    predicate: (query) => query.queryKey.length === 2,
  });
  for (const [queryKey, cached] of cachedEntries) {
    if (
      cached &&
      (cached._id === incoming._id || cached.code === incoming.code)
    ) {
      queryClient.setQueryData<Incident>(queryKey, incoming);
    }
  }
}

export function useIncidentsList() {
  return useQuery({
    queryKey: INCIDENTS_QUERY_KEY,
    queryFn: incidentsApi.list,
    staleTime: 10_000,
  });
}

export function useIncidentDetail(id: string | undefined) {
  return useQuery({
    queryKey: incidentDetailKey(id ?? ''),
    queryFn: () => incidentsApi.getById(id!),
    enabled: Boolean(id),
  });
}

export function useCreateIncident() {
  const queryClient = useQueryClient();
  const addToast = useToastStore((s) => s.addToast);

  return useMutation({
    mutationFn: (payload: CreateIncidentPayload) => incidentsApi.create(payload),
    onSuccess: (created) => {
      syncIncidentInCache(queryClient, created);
      addToast({
        variant: 'success',
        title: `Incidencia ${created.code} creada`,
        description: `${created.unit} · ${created.reporterName}`,
      });
    },
    onError: (error: Error) => {
      addToast({
        variant: 'error',
        title: 'No se pudo crear la incidencia',
        description: error.message,
      });
    },
  });
}

export function useUpdateIncidentStatus() {
  const queryClient = useQueryClient();
  const addToast = useToastStore((s) => s.addToast);

  return useMutation({
    mutationFn: ({ id, status }: { id: string; status: IncidentStatus }) =>
      incidentsApi.updateStatus(id, status),
    onMutate: async ({ id, status }) => {
      await queryClient.cancelQueries({ queryKey: INCIDENTS_QUERY_KEY });

      const previousList =
        queryClient.getQueryData<PaginatedIncidentsResponse>(
          INCIDENTS_QUERY_KEY,
        );
      const previousDetails = queryClient
        .getQueriesData<Incident>({
          queryKey: INCIDENTS_QUERY_KEY,
          predicate: (query) => query.queryKey.length === 2,
        })
        .filter(
          ([, cached]) =>
            cached !== undefined &&
            (cached.code === id || cached._id === id),
        );

      const optimisticTimestamp = new Date().toISOString();

      if (previousList) {
        queryClient.setQueryData<PaginatedIncidentsResponse>(
          INCIDENTS_QUERY_KEY,
          {
            ...previousList,
            data: previousList.data.map((incident) =>
              incident.code === id || incident._id === id
                ? { ...incident, status, updatedAt: optimisticTimestamp }
                : incident,
            ),
          },
        );
      }

      for (const [queryKey, cached] of previousDetails) {
        if (cached) {
          queryClient.setQueryData<Incident>(queryKey, {
            ...cached,
            status,
            updatedAt: optimisticTimestamp,
          });
        }
      }

      return { previousList, previousDetails };
    },
    onSuccess: (updated) => {
      syncIncidentInCache(queryClient, updated);
      addToast({
        variant: 'info',
        title: `${updated.code} movida a "${STATUS_LABELS[updated.status]}"`,
      });
    },
    onError: (error: Error, _vars, context) => {
      if (context?.previousList) {
        queryClient.setQueryData(INCIDENTS_QUERY_KEY, context.previousList);
      }
      if (context?.previousDetails) {
        for (const [queryKey, cached] of context.previousDetails) {
          queryClient.setQueryData(queryKey, cached);
        }
      }
      addToast({
        variant: 'error',
        title: 'No se pudo actualizar el estado',
        description: error.message,
      });
    },
  });
}

export function useUpdateIncident(id: string) {
  const queryClient = useQueryClient();
  const addToast = useToastStore((s) => s.addToast);

  return useMutation({
    mutationFn: (payload: UpdateIncidentPayload) =>
      incidentsApi.update(id, payload),
    onSuccess: (updated) => {
      queryClient.setQueryData<Incident>(incidentDetailKey(id), updated);
      syncIncidentInCache(queryClient, updated);
      addToast({
        variant: 'success',
        title: `Datos de ${updated.code} guardados`,
      });
    },
    onError: (error: Error) => {
      addToast({
        variant: 'error',
        title: 'No se pudieron guardar los cambios',
        description: error.message,
      });
    },
  });
}

export function useAddIncidentNote(id: string) {
  const queryClient = useQueryClient();
  const addToast = useToastStore((s) => s.addToast);

  return useMutation({
    mutationFn: (payload: CreateNotePayload) =>
      incidentsApi.addNote(id, payload),
    onSuccess: (updated) => {
      queryClient.setQueryData<Incident>(incidentDetailKey(id), updated);
      syncIncidentInCache(queryClient, updated);
      addToast({
        variant: 'success',
        title: 'Nota de gestión agregada',
      });
    },
    onError: (error: Error) => {
      addToast({
        variant: 'error',
        title: 'No se pudo agregar la nota',
        description: error.message,
      });
    },
  });
}
