/**
 * Sends errors that happen in the browser to the server, where they are
 * written to backend/storage/logs/errors-YYYY-MM-DD.log (with the server
 * errors). Production only; duplicates and floods are filtered.
 */
const ENDPOINT = '/api/v1/client-errors';
const MAX_PER_PAGE = 25;
const seen = new Map<string, number>();
let sent = 0;

const IGNORED = [
  /ResizeObserver loop/i,
  /^Script error\.?$/i,                    // cross-origin script, no detail
  /Load failed|Failed to fetch|NetworkError/i, // offline / network drop: normal
  /AbortError|canceled/i,
];

export function reportError(kind: string, message: string, extra: { source?: string; stack?: string; detail?: string } = {}) {
  if (!import.meta.env.PROD || !message) return;
  if (IGNORED.some(r => r.test(message))) return;
  if (extra.source && /^(chrome|moz|safari)-extension:/.test(extra.source)) return;
  const key = `${kind}|${message}`;
  const now = Date.now();
  if ((seen.get(key) ?? 0) > now - 60_000 || sent >= MAX_PER_PAGE) return;
  seen.set(key, now);
  sent++;
  const body = JSON.stringify({
    kind,
    message: message.slice(0, 1000),
    url: location.pathname + location.search,
    source: extra.source?.slice(0, 300),
    stack: extra.stack?.slice(0, 3000),
    detail: extra.detail?.slice(0, 1000),
    build: typeof __BUILD_ID__ !== 'undefined' ? __BUILD_ID__ : undefined,
  });
  try {
    const token = localStorage.getItem('admin_token');
    void fetch(ENDPOINT, {
      method: 'POST',
      keepalive: true,
      headers: { 'Content-Type': 'application/json', Accept: 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body,
    }).catch(() => {});
  } catch { /* never throw from the reporter */ }
}

export function initErrorReporter() {
  window.addEventListener('error', e => {
    // Resource that failed to load (image, script)
    const t = e.target as HTMLElement | null;
    if (t && t !== (window as unknown as HTMLElement) && 'tagName' in t) {
      const src = (t as HTMLImageElement).src || '';
      if (t.tagName === 'SCRIPT' || (t.tagName === 'IMG' && src.includes('/storage/'))) {
        reportError('ressource', `${t.tagName.toLowerCase()} introuvable`, { source: src });
      }
      return;
    }
    reportError('js', e.message, { source: `${e.filename}:${e.lineno}:${e.colno}`, stack: (e.error as Error | undefined)?.stack });
  }, true);
  window.addEventListener('unhandledrejection', e => {
    const r = e.reason as { message?: string; stack?: string } | string | undefined;
    const msg = typeof r === 'string' ? r : r?.message ?? String(r);
    reportError('promesse', msg, { stack: typeof r === 'object' ? r?.stack : undefined });
  });
}
