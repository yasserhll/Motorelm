import { useSyncExternalStore } from 'react';

/**
 * "Install the app" support. Chrome/Edge/Samsung fire `beforeinstallprompt`
 * once the page is installable; we keep it so a button can open the real
 * install dialog. iPhone has no such API: the user adds it from Safari.
 */
type InstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
};

export type InstallState =
  | 'installed'   // running as the installed app
  | 'ready'       // browser offers the install dialog: show the button
  | 'ios'         // iPhone/iPad Safari: manual "Add to Home Screen"
  | 'manual';     // other browsers / not offered yet: use the browser menu

let deferred: InstallPromptEvent | null = null;
let installedNow = false;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach(l => l());

const isStandalone = () => window.matchMedia?.('(display-mode: standalone)').matches
  || (navigator as Navigator & { standalone?: boolean }).standalone === true;
const isIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent)
  || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

/** Call as early as possible (main.tsx): the event can fire before React mounts. */
export function initInstallPrompt() {
  window.addEventListener('beforeinstallprompt', e => {
    e.preventDefault();
    deferred = e as InstallPromptEvent;
    emit();
  });
  window.addEventListener('appinstalled', () => {
    deferred = null;
    installedNow = true;
    emit();
  });
}

function getState(): InstallState {
  if (installedNow || isStandalone()) return 'installed';
  if (deferred) return 'ready';
  if (isIOS()) return 'ios';
  return 'manual';
}

export function useInstallState(): InstallState {
  return useSyncExternalStore(cb => { listeners.add(cb); return () => listeners.delete(cb); }, getState);
}

/** Opens the browser's install dialog. Returns true if the user accepted. */
export async function promptInstall(): Promise<boolean> {
  if (!deferred) return false;
  const ev = deferred;
  deferred = null;          // a prompt can only be used once
  await ev.prompt();
  const { outcome } = await ev.userChoice;
  emit();
  return outcome === 'accepted';
}
