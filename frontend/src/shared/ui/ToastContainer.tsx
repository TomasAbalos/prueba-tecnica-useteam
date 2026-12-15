import { AlertCircle, CheckCircle2, Info, Mic, X } from 'lucide-react';
import { useToastStore, type ToastVariant } from '../store/toastStore';

const STYLES: Record<ToastVariant, string> = {
  success:
    'border-[var(--low-border)] bg-[var(--bg-surface)] text-[var(--ink-primary)]',
  error:
    'border-[var(--high-border)] bg-[var(--bg-surface)] text-[var(--ink-primary)]',
  info: 'border-[var(--sky-border)] bg-[var(--bg-surface)] text-[var(--ink-primary)]',
  voice:
    'border-[var(--ana-border)] bg-[var(--bg-surface)] text-[var(--ink-primary)]',
};

const ICONS: Record<ToastVariant, typeof CheckCircle2> = {
  success: CheckCircle2,
  error: AlertCircle,
  info: Info,
  voice: Mic,
};

const ICON_COLORS: Record<ToastVariant, string> = {
  success: 'text-[var(--low-fg)]',
  error: 'text-[var(--high-fg)]',
  info: 'text-[var(--sky-fg)]',
  voice: 'text-[var(--ana-fg)]',
};

export function ToastContainer() {
  const toasts = useToastStore((state) => state.toasts);
  const removeToast = useToastStore((state) => state.removeToast);

  if (toasts.length === 0) return null;

  return (
    <div
      role="region"
      aria-label="Notificaciones"
      aria-live="polite"
      className="pointer-events-none fixed right-4 bottom-20 left-4 z-50 flex flex-col gap-2 sm:left-auto sm:w-full sm:max-w-sm lg:bottom-5"
    >
      {toasts.map((toast) => {
        const Icon = ICONS[toast.variant];
        return (
          <div
            key={toast.id}
            role={toast.variant === 'error' ? 'alert' : 'status'}
            style={{ boxShadow: 'var(--shadow-elevated)' }}
            className={`pointer-events-auto flex items-start gap-3 rounded-2xl border p-3.5 transition-all ${STYLES[toast.variant]}`}
          >
            <Icon
              className={`mt-0.5 h-4 w-4 shrink-0 ${ICON_COLORS[toast.variant]}`}
            />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold">{toast.title}</p>
              {toast.description && (
                <p className="mt-0.5 text-xs text-[var(--ink-secondary)]">
                  {toast.description}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={() => removeToast(toast.id)}
              className="rounded-lg p-1 text-[var(--ink-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-primary)]"
              aria-label="Cerrar notificación"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
