import { create } from 'zustand';

export type ToastVariant = 'success' | 'error' | 'info' | 'voice';

export interface ToastItem {
  id: string;
  title: string;
  description?: string;
  variant: ToastVariant;
}

interface ToastState {
  toasts: ToastItem[];
  addToast: (toast: Omit<ToastItem, 'id'>) => void;
  removeToast: (id: string) => void;
}

const MAX_TOASTS = 5;
const TOAST_DURATION_MS = 4500;
const toastTimers = new Map<string, number>();

function clearToastTimer(id: string) {
  const timer = toastTimers.get(id);
  if (timer !== undefined) {
    window.clearTimeout(timer);
    toastTimers.delete(id);
  }
}

export const useToastStore = create<ToastState>((set) => ({
  toasts: [],
  addToast: (toast) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

    set((state) => {
      const next = [...state.toasts, { ...toast, id }];
      if (next.length > MAX_TOASTS) {
        const evicted = next.slice(0, next.length - MAX_TOASTS);
        for (const item of evicted) {
          clearToastTimer(item.id);
        }
        return { toasts: next.slice(-MAX_TOASTS) };
      }
      return { toasts: next };
    });

    const timer = window.setTimeout(() => {
      toastTimers.delete(id);
      set((state) => ({
        toasts: state.toasts.filter((item) => item.id !== id),
      }));
    }, TOAST_DURATION_MS);

    toastTimers.set(id, timer);
  },
  removeToast: (id) => {
    clearToastTimer(id);
    set((state) => ({
      toasts: state.toasts.filter((item) => item.id !== id),
    }));
  },
}));
