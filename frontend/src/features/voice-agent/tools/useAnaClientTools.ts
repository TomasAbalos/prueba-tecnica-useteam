import { useConversationClientTool } from '@elevenlabs/react';
import { useQueryClient } from '@tanstack/react-query';
import { ApiError } from '../../../shared/api/httpClient';
import { formatDateTime } from '../../../shared/utils/date.util';
import { incidentsApi } from '../../incidents/api/incidents.api';
import { INCIDENTS_QUERY_KEY } from '../../incidents/hooks/useIncidents';
import {
  STATUS_LABELS,
  type IncidentUrgency,
} from '../../incidents/types/incident.types';
import type {
  AgentIncidentActivity,
  CreateIncidentToolInput,
  GetIncidentStatusToolInput,
} from '../types/voice-agent.types';

interface UseAnaClientToolsOptions {
  onActivity: (activity: AgentIncidentActivity) => void;
}

function asTrimmedString(value: unknown): string {
  return typeof value === 'string' || typeof value === 'number'
    ? String(value).trim()
    : '';
}

function normalizeUrgency(raw: string): IncidentUrgency {
  const value = raw.trim().toLowerCase();
  if (value === 'alta' || value === 'high' || value === 'urgente') {
    return 'alta';
  }
  if (value === 'baja' || value === 'low') {
    return 'baja';
  }
  return 'media';
}

function parseCreateIncidentInput(
  raw: Record<string, unknown>,
): CreateIncidentToolInput {
  return {
    reporterName: asTrimmedString(raw.reporterName),
    unit: asTrimmedString(raw.unit),
    reason: asTrimmedString(raw.reason),
    urgency: asTrimmedString(raw.urgency),
    reporterPhone: asTrimmedString(raw.reporterPhone) || undefined,
  };
}

function parseGetIncidentStatusInput(
  raw: Record<string, unknown>,
): GetIncidentStatusToolInput {
  return {
    code: asTrimmedString(raw.code),
  };
}

/**
 * Registro modular de Client Tools de ElevenLabs para el agente Ana.
 * Cada herramienta valida parámetros en runtime, conecta con la API REST real
 * de NestJS y persiste/consulta en MongoDB.
 */
export function useAnaClientTools({ onActivity }: UseAnaClientToolsOptions) {
  const queryClient = useQueryClient();

  useConversationClientTool('create_incident', async (rawParams) => {
    const params = parseCreateIncidentInput(rawParams);

    if (!params.reporterName || !params.unit || !params.reason) {
      return JSON.stringify({
        success: false,
        message:
          'Faltan datos obligatorios (nombre del vecino, unidad o motivo). Pedí los datos faltantes antes de registrar.',
      });
    }

    try {
      const created = await incidentsApi.create({
        reporterName: params.reporterName,
        unit: params.unit,
        reason: params.reason,
        urgency: normalizeUrgency(params.urgency),
        reporterPhone: params.reporterPhone,
        source: 'ana',
      });

      queryClient.invalidateQueries({ queryKey: INCIDENTS_QUERY_KEY });

      onActivity({
        id: `${Date.now()}-${created.code}`,
        action: 'created',
        code: created.code,
        incident: created,
        message: `Incidencia creada en estado ${STATUS_LABELS[created.status]}`,
        timestamp: new Date().toISOString(),
      });

      return JSON.stringify({
        success: true,
        code: created.code,
        status: STATUS_LABELS[created.status],
        unit: created.unit,
        reporterName: created.reporterName,
        urgency: created.urgency,
        message: `Incidencia ${created.code} registrada correctamente en estado ${STATUS_LABELS[created.status]}.`,
      });
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : 'Error desconocido';
      return JSON.stringify({
        success: false,
        error: errorMessage,
        message: `No se pudo registrar la incidencia: ${errorMessage}`,
      });
    }
  });

  useConversationClientTool('get_incident_status', async (rawParams) => {
    const { code: requestedCode } = parseGetIncidentStatusInput(rawParams);

    if (!requestedCode) {
      return JSON.stringify({
        found: false,
        message: 'No se proporcionó un código de incidencia para buscar.',
      });
    }

    try {
      const incident = await incidentsApi.getById(requestedCode);
      const lastNote =
        incident.notes && incident.notes.length > 0
          ? incident.notes[incident.notes.length - 1]
          : null;

      onActivity({
        id: `${Date.now()}-${incident.code}`,
        action: 'consulted',
        code: incident.code,
        incident,
        message: `Estado consultado: ${STATUS_LABELS[incident.status]}`,
        timestamp: new Date().toISOString(),
      });

      return JSON.stringify({
        found: true,
        code: incident.code,
        unit: incident.unit,
        reporterName: incident.reporterName,
        reason: incident.reason,
        status: STATUS_LABELS[incident.status],
        urgency: incident.urgency,
        assignedTo: incident.assignedTo ?? null,
        updatedAt: formatDateTime(incident.updatedAt),
        lastNote: lastNote
          ? {
              author: lastNote.author,
              content: lastNote.content,
              nextSteps: lastNote.nextSteps ?? null,
              createdAt: formatDateTime(lastNote.createdAt),
            }
          : null,
      });
    } catch (error) {
      if (error instanceof ApiError && error.statusCode === 404) {
        onActivity({
          id: `${Date.now()}-not-found`,
          action: 'not_found',
          code: requestedCode,
          message: `No se encontró ninguna incidencia con código "${requestedCode}"`,
          timestamp: new Date().toISOString(),
        });

        return JSON.stringify({
          found: false,
          code: requestedCode,
          message: `No existe ninguna incidencia registrada con el número ${requestedCode}. Ofrecé al vecino registrar una nueva incidencia o verificar el código.`,
        });
      }

      const errorMessage =
        error instanceof Error ? error.message : 'Error técnico';
      return JSON.stringify({
        found: false,
        error: errorMessage,
        message: `No se pudo consultar la incidencia en este momento: ${errorMessage}`,
      });
    }
  });
}
