import { useSyncExternalStore } from 'react';

/**
 * In-app dialogs replacing the browser's confirm() / alert():
 *   if (await confirmDialog({ title, message })) …   // Promise<boolean>
 *   showError(message)                                 // error box, one OK button
 *   notify('Produit supprimé.')                        // short success toast
 * Rendered by <DialogHost/> (admin layout).
 */
export type DialogTone = 'danger' | 'warning' | 'default';

export interface DialogRequest {
  id: number;
  kind: 'confirm' | 'error';
  title: string;
  message?: string;
  detail?: string;
  confirmLabel: string;
  cancelLabel: string;
  tone: DialogTone;
  resolve: (ok: boolean) => void;
}

interface State { dialogs: DialogRequest[]; toast: { id: number; text: string } | null }

let state: State = { dialogs: [], toast: null };
let seq = 0;
let toastTimer: ReturnType<typeof setTimeout> | undefined;
const listeners = new Set<() => void>();
const set = (s: Partial<State>) => { state = { ...state, ...s }; listeners.forEach(l => l()); };

export function confirmDialog(opts: {
  title: string; message?: string; detail?: string; confirmLabel?: string; cancelLabel?: string; tone?: DialogTone;
}): Promise<boolean> {
  return new Promise(resolve => {
    const req: DialogRequest = {
      id: ++seq, kind: 'confirm', title: opts.title, message: opts.message, detail: opts.detail,
      confirmLabel: opts.confirmLabel ?? 'Supprimer', cancelLabel: opts.cancelLabel ?? 'Annuler',
      tone: opts.tone ?? 'danger', resolve,
    };
    set({ dialogs: [...state.dialogs, req] });
  });
}

export function showError(message: string, title = 'Action impossible'): Promise<boolean> {
  return new Promise(resolve => {
    set({ dialogs: [...state.dialogs, {
      id: ++seq, kind: 'error', title, message, confirmLabel: 'OK', cancelLabel: '', tone: 'warning', resolve,
    }] });
  });
}

export function closeDialog(id: number, ok: boolean) {
  const d = state.dialogs.find(x => x.id === id);
  set({ dialogs: state.dialogs.filter(x => x.id !== id) });
  d?.resolve(ok);
}

export function notify(text: string) {
  clearTimeout(toastTimer);
  set({ toast: { id: ++seq, text } });
  toastTimer = setTimeout(() => set({ toast: null }), 3000);
}

export function useDialogs(): State {
  return useSyncExternalStore(cb => { listeners.add(cb); return () => listeners.delete(cb); }, () => state);
}
