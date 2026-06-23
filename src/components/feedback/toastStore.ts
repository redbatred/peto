/**
 * Lightweight in-app toast queue. Fed imperatively (incl. from outside React,
 * e.g. socket handlers) via `showToast`, rendered by <ToastHost />. Ephemeral,
 * never persisted.
 */
import { create } from 'zustand';
import { playToastSound } from '@/lib/toastSound';

export type ToastAccent = 'primary' | 'success' | 'warning' | 'danger';

export interface ToastInput {
  title: string;
  message?: string;
  /** Feather icon name (rendered plain, never inside a chip). */
  icon?: string;
  accent?: ToastAccent;
  durationMs?: number;
  /** Tapping the toast runs this, then dismisses. */
  onPress?: () => void;
  /** Suppress the arrival chime for this toast. */
  silent?: boolean;
}

export interface Toast extends ToastInput {
  id: string;
}

interface ToastState {
  toasts: Toast[];
  show: (t: ToastInput) => string;
  dismiss: (id: string) => void;
  clear: () => void;
}

// Keep at most a few stacked so a burst of events can't bury the screen.
const MAX_VISIBLE = 3;
let seq = 0;

export const useToastStore = create<ToastState>((set) => ({
  toasts: [],
  show: (t) => {
    const id = `toast-${++seq}`;
    const toast: Toast = { accent: 'primary', durationMs: 4200, ...t, id };
    if (!toast.silent) playToastSound();
    set((s) => ({ toasts: [...s.toasts, toast].slice(-MAX_VISIBLE) }));
    return id;
  },
  dismiss: (id) => set((s) => ({ toasts: s.toasts.filter((x) => x.id !== id) })),
  clear: () => set({ toasts: [] }),
}));

/** Imperative entry point usable anywhere (components or plain functions). */
export const showToast = (t: ToastInput): string => useToastStore.getState().show(t);
