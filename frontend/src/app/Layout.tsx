import {
  Building2,
  Kanban,
  Menu,
  Mic,
  Moon,
  Sun,
  X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { useIncidentsList } from '../features/incidents/hooks/useIncidents';
import { useIncidentsRealtime } from '../features/incidents/hooks/useIncidentsRealtime';
import { useThemeStore } from '../shared/store/themeStore';
import { ToastContainer } from '../shared/ui/ToastContainer';

export function Layout() {
  const { connected } = useIncidentsRealtime();
  const { data: incidentsData } = useIncidentsList();
  const { theme, setTheme, toggleTheme } = useThemeStore();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const location = useLocation();

  const totalIncidents =
    incidentsData?.meta.total ?? incidentsData?.data.length ?? 0;

  useEffect(() => {
    setDrawerOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!drawerOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setDrawerOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [drawerOpen]);

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between p-5">
      <div className="space-y-7">
        {/* Marca */}
        <div className="flex items-center justify-between gap-2">
          <NavLink
            to="/incidencias"
            className="flex items-center gap-3 text-[var(--ink-primary)]"
          >
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[var(--accent-ink)] text-[var(--accent-ink-fg)]">
              <Building2 className="h-5 w-5" />
            </span>
            <div className="leading-tight">
              <span className="editorial-title block text-sm font-bold">
                Consorcio
              </span>
              <span className="block text-[11px] text-[var(--ink-muted)]">
                Gestión de incidencias
              </span>
            </div>
          </NavLink>

          <button
            type="button"
            onClick={() => setDrawerOpen(false)}
            className="rounded-xl p-1.5 text-[var(--ink-muted)] hover:bg-[var(--bg-surface)] hover:text-[var(--ink-primary)] lg:hidden"
            aria-label="Cerrar menú"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Navegación principal */}
        <nav className="space-y-1.5" aria-label="Principal">
          <p className="px-3 pb-1 text-[11px] font-semibold tracking-wider text-[var(--ink-muted)] uppercase">
            Módulos
          </p>

          <NavLink
            to="/incidencias"
            className={({ isActive }) =>
              `flex items-center justify-between rounded-xl px-3.5 py-2.5 text-sm font-semibold transition-all ${
                isActive
                  ? 'bg-[var(--bg-surface)] text-[var(--ink-primary)] shadow-xs ring-1 ring-[var(--border-soft)]'
                  : 'text-[var(--ink-secondary)] hover:bg-[var(--bg-surface)]/60 hover:text-[var(--ink-primary)]'
              }`
            }
          >
            <span className="flex items-center gap-2.5">
              <Kanban className="h-4 w-4" />
              Incidencias
            </span>
            <span className="rounded-full bg-[var(--bg-subtle)] px-2 py-0.5 font-mono text-[11px] text-[var(--ink-secondary)]">
              {totalIncidents}
            </span>
          </NavLink>

          <NavLink
            to="/agents"
            className={({ isActive }) =>
              `flex items-center justify-between rounded-xl px-3.5 py-2.5 text-sm font-semibold transition-all ${
                isActive
                  ? 'bg-[var(--bg-surface)] text-[var(--ink-primary)] shadow-xs ring-1 ring-[var(--border-soft)]'
                  : 'text-[var(--ink-secondary)] hover:bg-[var(--bg-surface)]/60 hover:text-[var(--ink-primary)]'
              }`
            }
          >
            <span className="flex items-center gap-2.5">
              <Mic className="h-4 w-4" />
              Agente Ana
            </span>
            <span className="rounded-full border border-[var(--ana-border)] bg-[var(--ana-bg)] px-2 py-0.5 text-[11px] font-semibold text-[var(--ana-fg)]">
              Voz
            </span>
          </NavLink>
        </nav>

        {/* Switch Claro / Oscuro */}
        <div className="space-y-2.5 rounded-2xl border border-[var(--border-soft)] bg-[var(--bg-surface)] p-3.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[var(--ink-primary)]">
              Apariencia
            </span>
            <span className="text-[11px] text-[var(--ink-muted)]">
              {theme === 'dark' ? 'Oscuro' : 'Claro'}
            </span>
          </div>
          <div
            role="group"
            aria-label="Cambiar tema visual"
            className="grid grid-cols-2 gap-1 rounded-xl bg-[var(--bg-subtle)] p-1"
          >
            <button
              type="button"
              aria-pressed={theme === 'light'}
              onClick={() => setTheme('light')}
              className={`flex cursor-pointer items-center justify-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-all ${
                theme === 'light'
                  ? 'bg-[var(--bg-surface)] text-[var(--ink-primary)] shadow-2xs ring-1 ring-[var(--border-soft)]'
                  : 'text-[var(--ink-muted)] hover:text-[var(--ink-primary)]'
              }`}
            >
              <Sun className="h-3.5 w-3.5" />
              Claro
            </button>
            <button
              type="button"
              aria-pressed={theme === 'dark'}
              onClick={() => setTheme('dark')}
              className={`flex cursor-pointer items-center justify-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-all ${
                theme === 'dark'
                  ? 'bg-[var(--bg-surface)] text-[var(--ink-primary)] shadow-2xs ring-1 ring-[var(--border-soft)]'
                  : 'text-[var(--ink-muted)] hover:text-[var(--ink-primary)]'
              }`}
            >
              <Moon className="h-3.5 w-3.5" />
              Oscuro
            </button>
          </div>
        </div>
      </div>

      {/* Footer Sidebar: Estado WebSocket */}
      <div
        role="status"
        aria-label={
          connected
            ? 'Conectado en tiempo real'
            : 'Sin conexión en tiempo real'
        }
        title={
          connected
            ? 'Conectado por WebSocket para actualizaciones en vivo'
            : 'Reconectando con el servidor en tiempo real...'
        }
        className="mt-6 flex items-center justify-between border-t border-[var(--border-soft)] pt-4"
      >
        <div className="flex items-center gap-2.5">
          <span className="relative flex h-2.5 w-2.5">
            {connected && (
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[var(--low-bar)] opacity-75" />
            )}
            <span
              className={`relative inline-flex h-2.5 w-2.5 rounded-full ${
                connected ? 'bg-[var(--low-bar)]' : 'bg-[var(--ink-muted)]'
              }`}
            />
          </span>
          <span className="text-xs font-medium text-[var(--ink-secondary)]">
            {connected ? 'Sincronizado en vivo' : 'Reconectando...'}
          </span>
        </div>
        <span className="font-mono text-[11px] text-[var(--ink-muted)]">
          WS
        </span>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen flex-col bg-[var(--bg-page)] text-[var(--ink-primary)] lg:flex-row">
      {/* Header compacto móvil y tablet (< lg) */}
      <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-[var(--border-soft)] bg-[var(--bg-sidebar)]/95 px-4 backdrop-blur-md lg:hidden">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            className="rounded-xl p-2 text-[var(--ink-primary)] hover:bg-[var(--bg-surface)]"
            aria-label="Abrir menú de navegación"
          >
            <Menu className="h-5 w-5" />
          </button>
          <NavLink
            to="/incidencias"
            className="flex items-center gap-2 text-[var(--ink-primary)]"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[var(--accent-ink)] text-[var(--accent-ink-fg)]">
              <Building2 className="h-4 w-4" />
            </span>
            <span className="editorial-title text-sm font-bold">Consorcio</span>
          </NavLink>
        </div>

        <div className="flex items-center gap-2">
          <div
            role="status"
            aria-label={
              connected
                ? 'Conectado en tiempo real'
                : 'Sin conexión en tiempo real'
            }
            className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-soft)] bg-[var(--bg-surface)] px-2.5 py-1 text-[11px] font-medium text-[var(--ink-secondary)]"
          >
            <span
              className={`h-2 w-2 rounded-full ${
                connected
                  ? 'animate-pulse bg-[var(--low-bar)]'
                  : 'bg-[var(--ink-muted)]'
              }`}
            />
            <span>{connected ? 'En vivo' : 'Offline'}</span>
          </div>

          <button
            type="button"
            onClick={toggleTheme}
            className="rounded-xl border border-[var(--border-soft)] bg-[var(--bg-surface)] p-2 text-[var(--ink-primary)]"
            aria-label={
              theme === 'dark' ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'
            }
          >
            {theme === 'dark' ? (
              <Sun className="h-4 w-4" />
            ) : (
              <Moon className="h-4 w-4" />
            )}
          </button>
        </div>
      </header>

      {/* Drawer móvil/tablet (< lg) */}
      {drawerOpen && (
        <div
          className="fixed inset-0 z-40 flex bg-black/45 backdrop-blur-xs lg:hidden"
          onClick={() => setDrawerOpen(false)}
        >
          <aside
            className="h-full w-72 max-w-[82vw] border-r border-[var(--border-soft)] bg-[var(--bg-sidebar)]"
            onClick={(event) => event.stopPropagation()}
          >
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Sidebar fija desktop (lg+) */}
      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 border-r border-[var(--border-soft)] bg-[var(--bg-sidebar)] lg:block">
        {sidebarContent}
      </aside>

      {/* Contenido principal con aire editorial */}
      <main className="mx-auto w-full max-w-[1400px] flex-1 px-4 pt-6 pb-24 sm:px-6 lg:px-10 lg:py-9">
        <Outlet />
      </main>

      {/* Barra inferior rápida en móvil/tablet (< lg) */}
      <nav
        aria-label="Acceso rápido móvil"
        className="fixed right-0 bottom-0 left-0 z-30 grid grid-cols-2 border-t border-[var(--border-soft)] bg-[var(--bg-sidebar)]/95 px-2 py-1.5 backdrop-blur-md lg:hidden"
      >
        <NavLink
          to="/incidencias"
          className={({ isActive }) =>
            `flex flex-col items-center justify-center gap-0.5 rounded-xl py-1.5 text-[11px] font-semibold transition-colors ${
              isActive
                ? 'bg-[var(--bg-surface)] text-[var(--ink-primary)] shadow-2xs'
                : 'text-[var(--ink-muted)]'
            }`
          }
        >
          <Kanban className="h-4 w-4" />
          Incidencias
        </NavLink>
        <NavLink
          to="/agents"
          className={({ isActive }) =>
            `flex flex-col items-center justify-center gap-0.5 rounded-xl py-1.5 text-[11px] font-semibold transition-colors ${
              isActive
                ? 'bg-[var(--ana-bg)] text-[var(--ana-fg)]'
                : 'text-[var(--ink-muted)]'
            }`
          }
        >
          <Mic className="h-4 w-4" />
          Agente Ana
        </NavLink>
      </nav>

      <ToastContainer />
    </div>
  );
}
