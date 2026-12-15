import { useState, type FormEvent } from 'react';
import { Button } from '../../../shared/ui/Button';
import { Modal } from '../../../shared/ui/Modal';
import { useCreateIncident } from '../hooks/useIncidents';
import type { IncidentUrgency } from '../types/incident.types';

interface CreateIncidentModalProps {
  open: boolean;
  onClose: () => void;
}

export function CreateIncidentModal({
  open,
  onClose,
}: CreateIncidentModalProps) {
  const createMutation = useCreateIncident();

  const [unit, setUnit] = useState('');
  const [reporterName, setReporterName] = useState('');
  const [reason, setReason] = useState('');
  const [urgency, setUrgency] = useState<IncidentUrgency>('media');
  const [assignedTo, setAssignedTo] = useState('');
  const [category, setCategory] = useState('');
  const [reporterPhone, setReporterPhone] = useState('');

  const resetForm = () => {
    setUnit('');
    setReporterName('');
    setReason('');
    setUrgency('media');
    setAssignedTo('');
    setCategory('');
    setReporterPhone('');
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!unit.trim() || !reporterName.trim() || !reason.trim()) return;

    try {
      await createMutation.mutateAsync({
        unit: unit.trim(),
        reporterName: reporterName.trim(),
        reason: reason.trim(),
        urgency,
        source: 'web',
        assignedTo: assignedTo.trim() || undefined,
        category: category.trim() || undefined,
        reporterPhone: reporterPhone.trim() || undefined,
      });

      resetForm();
      onClose();
    } catch {
      // El error ya se notifica al usuario mediante el toast de useCreateIncident
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Nueva incidencia"
      description="Se registrará en estado Inicializado con código secuencial único."
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="create-incident-unit"
              className="mb-1.5 block text-xs font-semibold text-[var(--ink-secondary)]"
            >
              Unidad / Departamento *
            </label>
            <input
              id="create-incident-unit"
              type="text"
              required
              maxLength={50}
              value={unit}
              onChange={(e) => setUnit(e.target.value)}
              placeholder="Ej. 5° A"
              className="editorial-input px-3.5 py-2.5 text-sm"
            />
          </div>

          <div>
            <label
              htmlFor="create-incident-urgency"
              className="mb-1.5 block text-xs font-semibold text-[var(--ink-secondary)]"
            >
              Urgencia *
            </label>
            <select
              id="create-incident-urgency"
              value={urgency}
              onChange={(e) => setUrgency(e.target.value as IncidentUrgency)}
              className="editorial-input px-3.5 py-2.5 text-sm"
            >
              <option value="baja">Baja</option>
              <option value="media">Media</option>
              <option value="alta">Alta</option>
            </select>
          </div>
        </div>

        <div>
          <label
            htmlFor="create-incident-reporter"
            className="mb-1.5 block text-xs font-semibold text-[var(--ink-secondary)]"
          >
            Vecino que reporta *
          </label>
          <input
            id="create-incident-reporter"
            type="text"
            required
            maxLength={120}
            value={reporterName}
            onChange={(e) => setReporterName(e.target.value)}
            placeholder="Ej. Juan Pérez"
            className="editorial-input px-3.5 py-2.5 text-sm"
          />
        </div>

        <div>
          <label
            htmlFor="create-incident-reason"
            className="mb-1.5 block text-xs font-semibold text-[var(--ink-secondary)]"
          >
            Motivo / Descripción del problema *
          </label>
          <textarea
            id="create-incident-reason"
            required
            maxLength={1000}
            rows={3}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Ej. Filtración de agua en el baño principal..."
            className="editorial-input resize-none px-3.5 py-2.5 text-sm"
          />
        </div>

        <div className="grid grid-cols-1 gap-4 border-t border-[var(--border-soft)] pt-4 sm:grid-cols-3">
          <div>
            <label
              htmlFor="create-incident-category"
              className="mb-1.5 block text-xs font-medium text-[var(--ink-muted)]"
            >
              Categoría (opcional)
            </label>
            <input
              id="create-incident-category"
              type="text"
              maxLength={80}
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              placeholder="Plomería"
              className="editorial-input px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label
              htmlFor="create-incident-assigned"
              className="mb-1.5 block text-xs font-medium text-[var(--ink-muted)]"
            >
              Responsable (opcional)
            </label>
            <input
              id="create-incident-assigned"
              type="text"
              maxLength={120}
              value={assignedTo}
              onChange={(e) => setAssignedTo(e.target.value)}
              placeholder="Carlos Gómez"
              className="editorial-input px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label
              htmlFor="create-incident-phone"
              className="mb-1.5 block text-xs font-medium text-[var(--ink-muted)]"
            >
              Teléfono (opcional)
            </label>
            <input
              id="create-incident-phone"
              type="text"
              maxLength={40}
              value={reporterPhone}
              onChange={(e) => setReporterPhone(e.target.value)}
              placeholder="+54 9 11..."
              className="editorial-input px-3 py-2 text-sm"
            />
          </div>
        </div>

        <div className="flex flex-col-reverse gap-2 border-t border-[var(--border-soft)] pt-4 sm:flex-row sm:items-center sm:justify-end">
          <Button type="button" variant="secondary" onClick={onClose}>
            Cancelar
          </Button>
          <Button type="submit" disabled={createMutation.isPending}>
            {createMutation.isPending ? 'Creando...' : 'Crear incidencia'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
