// The short message at the bottom of the screen.
import { signal } from '@preact/signals';

/** A button in the toast, e.g. Undo. */
export interface ToastAction {
  label: string;
  run: () => void;
}

export type ToastKind = 'info' | 'warn' | 'error';

export const toast = signal<{ text: string; kind: ToastKind; action?: ToastAction } | null>(null);

let toastTimer: ReturnType<typeof setTimeout> | undefined;

/** Shows `text` for `ms` milliseconds; a new toast replaces the one shown. */
export function showToast(text: string, kind: ToastKind = 'info', ms = 5000, action?: ToastAction) {
  toast.value = { text, kind, action };
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (toast.value = null), ms);
}

export function hideToast() {
  clearTimeout(toastTimer);
  toast.value = null;
}
