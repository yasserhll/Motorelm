import { useSyncExternalStore } from 'react';

/**
 * Detects that a new version of the site was deployed (production only):
 * /version.json is compared with the build id compiled into this bundle.
 * The banner is announced once per new version; applying it clears the cached
 * page shell and reloads, so the new version is really loaded.
 */
const CHECK_EVERY_MS = 5 * 60_000;   // fallback only: the server pushes new versions instantly (SSE)
const ATTEMPT_KEY = 'motorelm_update_attempt';

let available: string | null = null;
let started = false;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach(l => l());

function onBuild(build: string | undefined) {
  if (available) return;
  if (!build || build === __BUILD_ID__) {
    localStorage.removeItem(ATTEMPT_KEY);   // running the latest version
    return;
  }
  // Already tried to load this version once and it did not take: don't loop.
  if (localStorage.getItem(ATTEMPT_KEY) === build) return;
  available = build;
  emit();
}

/** Instant notification: the server sends the current build on connect and on every deploy. */
function listen() {
  if (typeof EventSource === 'undefined') return;
  const es = new EventSource('/events/version');
  es.addEventListener('version', e => {
    try { onBuild((JSON.parse((e as MessageEvent).data) as { build?: string }).build); } catch { /* ignore */ }
  });
  // EventSource reconnects by itself (retry: 3 s) after network loss / server restart.
}

async function check() {
  if (available) return;
  try {
    const res = await fetch(`/version.json?t=${Date.now()}`, { cache: 'no-store' });
    if (!res.ok) return;
    const { build } = (await res.json()) as { build?: string };
    onBuild(build);
  } catch { /* offline: try later */ }
}

export function startUpdateWatcher() {
  if (started || !import.meta.env.PROD) return;
  started = true;
  listen();
  void check();
  setInterval(() => { if (document.visibilityState === 'visible') void check(); }, CHECK_EVERY_MS);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') void check(); });
  window.addEventListener('online', () => void check());
}

export function useUpdateAvailable(): string | null {
  return useSyncExternalStore(cb => { listeners.add(cb); return () => listeners.delete(cb); }, () => available);
}

/** Loads the new version for good: fresh service worker, no cached shell, reload. */
export async function applyUpdate() {
  if (available) localStorage.setItem(ATTEMPT_KEY, available);
  try {
    const reg = await navigator.serviceWorker?.getRegistration();
    await Promise.race([reg?.update(), new Promise(r => setTimeout(r, 1500))]);
  } catch { /* ignore */ }
  try {
    const names = await caches.keys();
    await Promise.all(names.filter(n => n.startsWith('motorelm-shell')).map(async n => (await caches.open(n)).delete('/')));
  } catch { /* ignore */ }
  window.location.reload();
}
