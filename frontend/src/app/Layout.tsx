import { Building2, Kanban, Mic, Radio } from 'lucide-react';
import { NavLink, Outlet } from 'react-router-dom';
import { useIncidentsRealtime } from '../features/incidents/hooks/useIncidentsRealtime';
import { ToastContainer } from '../shared/ui/ToastContainer';

export function Layout() {
  const { connected } = useIncidentsRealtime();

  return (
    <div className="flex min-h-screen flex-col bg-slate-50 text-slate-900">
      <header className="sticky top-0 z-30 border-b border-slate-200/90 bg-white/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-6">
            <NavLink
              to="/incidencias"
              className="flex items-center gap-2.5 font-semibold text-slate-900"
            >
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-xs">
                <Building2 className="h-5 w-5" />
              </span>
              <div className="leading-tight">
                <span className="block text-sm font-bold tracking-tight">
                  Consorcio App
                </span>
                <span className="block text-[11px] font-normal text-slate-500">
                  Gestión de incidencias
                </span>
              </div>
            </NavLink>

            <nav className="flex items-center gap-1" aria-label="Principal">
              <NavLink
                to="/incidencias"
                className={({ isActive }) =>
                  `inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-indigo-50 text-indigo-700'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`
                }
              >
                <Kanban className="h-4 w-4" />
                Incidencias
              </NavLink>

              <NavLink
                to="/agents"
                className={({ isActive }) =>
                  `inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-violet-50 text-violet-700'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`
                }
              >
                <Mic className="h-4 w-4" />
                Agente Ana
              </NavLink>
            </nav>
          </div>

          <div
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium ring-1 ring-inset ${
              connected
                ? 'bg-emerald-50 text-emerald-700 ring-emerald-200'
                : 'bg-slate-100 text-slate-500 ring-slate-200'
            }`}
            title={
              connected
                ? 'Conectado por WebSocket para actualizaciones en vivo'
                : 'Reconectando con el servidor en tiempo real...'
            }
          >
            <Radio
              className={`h-3.5 w-3.5 ${connected ? 'animate-pulse text-emerald-600' : 'text-slate-400'}`}
            />
            <span className="hidden sm:inline">
              {connected ? 'En vivo' : 'Sin conexión'}
            </span>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:px-8">
        <Outlet />
      </main>

      <ToastContainer />
    </div>
  );
}
