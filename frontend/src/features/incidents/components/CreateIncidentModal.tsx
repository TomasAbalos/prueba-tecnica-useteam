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
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Nueva incidencia"
      description="Se creará en estado Inicializado con un código secuencial único."
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              Unidad / Departamento *
            </label>
            <input
              type="text"
              required
              value={unit}
              onChange={(e) => setUnit(e.target.value)}
              placeholder="Ej. 5° A"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              Urgencia *
            </label>
            <select
              value={urgency}
              onChange={(e) => setUrgency(e.target.value as IncidentUrgency)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
            >
              <option value="baja">Baja</option>
              <option value="media">Media</option>
              <option value="alta">Alta</option>
            </select>
          </div>
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium text-slate-700">
            Vecino que reporta *
          </label>
          <input
            type="text"
            required
            value={reporterName}
            onChange={(e) => setReporterName(e.target.value)}
            placeholder="Ej. Juan Pérez"
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium text-slate-700">
            Motivo / Descripción del problema *
          </label>
          <textarea
            required
            rows={3}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Ej. Filtración de agua en el baño principal..."
            className="w-full resize-none rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
          />
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">
              Categoría (opcional)
            </label>
            <input
              type="text"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              placeholder="Plomería"
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">
              Responsable (opcional)
            </label>
            <input
              type="text"
              value={assignedTo}
              onChange={(e) => setAssignedTo(e.target.value)}
              placeholder="Carlos Gómez"
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">
              Teléfono (opcional)
            </label>
            <input
              type="text"
              value={reporterPhone}
              onChange={(e) => setReporterPhone(e.target.value)}
              placeholder="+54 9 11..."
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
            />
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-slate-100 pt-4">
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
