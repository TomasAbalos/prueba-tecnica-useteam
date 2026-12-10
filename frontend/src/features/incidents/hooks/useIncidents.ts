import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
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
      queryClient.setQueryData<PaginatedIncidentsResponse>(
        INCIDENTS_QUERY_KEY,
        (prev) => {
          if (!prev) return prev;
          const exists = prev.data.some((item) => item.code === created.code);
          if (exists) return prev;
          return {
            ...prev,
            data: [created, ...prev.data],
            meta: { ...prev.meta, total: prev.meta.total + 1 },
          };
        },
      );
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

      if (previousList) {
        queryClient.setQueryData<PaginatedIncidentsResponse>(
          INCIDENTS_QUERY_KEY,
          {
            ...previousList,
            data: previousList.data.map((incident) =>
              incident.code === id || incident._id === id
                ? { ...incident, status, updatedAt: new Date().toISOString() }
                : incident,
            ),
          },
        );
      }

      return { previousList };
    },
    onSuccess: (updated) => {
      queryClient.setQueryData<Incident>(
        incidentDetailKey(updated.code),
        updated,
      );
      queryClient.setQueryData<PaginatedIncidentsResponse>(
        INCIDENTS_QUERY_KEY,
        (prev) =>
          prev
            ? {
                ...prev,
                data: prev.data.map((item) =>
                  item.code === updated.code ? updated : item,
                ),
              }
            : prev,
      );
      addToast({
        variant: 'info',
        title: `${updated.code} movida a "${STATUS_LABELS[updated.status]}"`,
      });
    },
    onError: (error: Error, _vars, context) => {
      if (context?.previousList) {
        queryClient.setQueryData(INCIDENTS_QUERY_KEY, context.previousList);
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
      queryClient.setQueryData<Incident>(
        incidentDetailKey(updated.code),
        updated,
      );
      queryClient.setQueryData<Incident>(incidentDetailKey(id), updated);
      queryClient.invalidateQueries({ queryKey: INCIDENTS_QUERY_KEY });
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
      queryClient.setQueryData<Incident>(
        incidentDetailKey(updated.code),
        updated,
      );
      queryClient.setQueryData<Incident>(incidentDetailKey(id), updated);
      queryClient.invalidateQueries({ queryKey: INCIDENTS_QUERY_KEY });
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
