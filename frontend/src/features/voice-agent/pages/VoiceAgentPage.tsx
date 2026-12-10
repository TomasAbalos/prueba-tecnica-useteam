import { Mic } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Button } from '../../../shared/ui/Button';

export function VoiceAgentPage() {
  return (
    <div className="mx-auto max-w-2xl rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-2xs">
      <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-violet-100 text-violet-600">
        <Mic className="h-7 w-7" />
      </div>
      <h1 className="mt-4 text-xl font-bold text-slate-900">
        Ana · Agente de Voz
      </h1>
      <p className="mt-2 text-sm text-slate-500">
        Módulo de voz con ElevenLabs Agents (se implementa completo en v0.7).
      </p>
      <div className="mt-6">
        <Link to="/incidencias">
          <Button variant="secondary">Ir al tablero de incidencias</Button>
        </Link>
      </div>
    </div>
  );
}
