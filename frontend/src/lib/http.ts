import axios, { type AxiosError } from 'axios';
import { reportError } from './errorReporter';

/**
 * Admin session storage.
 *
 * localStorage (not sessionStorage) so the admin stays logged in across tab
 * closes / app restarts — required for the installed PWA and offline use.
 * The token expires server-side after 30 days without use (sliding).
 */
const TOKEN_KEY = 'admin_token';
const USER_KEY = 'admin_user';

function safe<T>(fn: () => T, fallback: T): T {
  try { return fn(); } catch { return fallback; }
}

// One-time migration from the old sessionStorage-based session
safe(() => {
  const old = sessionStorage.getItem(TOKEN_KEY);
  if (old && !localStorage.getItem(TOKEN_KEY)) localStorage.setItem(TOKEN_KEY, old);
  sessionStorage.removeItem(TOKEN_KEY);
}, undefined);

export interface SessionUser {
  id: number;
  name: string;
  email: string;
  role: 'admin' | 'employee';
}

export const session = {
  getToken: () => safe(() => localStorage.getItem(TOKEN_KEY), null),
  getUser: (): SessionUser | null => safe(() => JSON.parse(localStorage.getItem(USER_KEY) ?? 'null'), null),
  save(token: string | null, user: SessionUser | null) {
    safe(() => {
      if (token) localStorage.setItem(TOKEN_KEY, token);
      if (user) localStorage.setItem(USER_KEY, JSON.stringify(user));
    }, undefined);
  },
  clear() {
    safe(() => {
      localStorage.removeItem(TOKEN_KEY);
      localStorage.removeItem(USER_KEY);
    }, undefined);
  },
};

const http = axios.create({
  baseURL: '/api',
  withCredentials: true,
  headers: { Accept: 'application/json' },
});

http.interceptors.request.use(config => {
  const token = session.getToken();
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

http.interceptors.response.use(
  res => res,
  (err: AxiosError) => {
    const url = err.config?.url ?? '';
    // Log real server-side problems (not validation, auth or offline) to errors.log
    const st = err.response?.status;
    if (st && (st >= 500 || st === 413 || st === 400 || st === 405 || st === 419)) {
      reportError('requête', `${(err.config?.method ?? 'get').toUpperCase()} ${url} → HTTP ${st}`, {
        detail: typeof err.response?.data === 'object' ? JSON.stringify(err.response?.data).slice(0, 500) : String(err.response?.data ?? '').slice(0, 300),
      });
    }
    if (err.response?.status === 401 && !url.includes('/admin/login')) {
      // Session really expired/revoked (not a network problem). Pending
      // offline work is kept on the device and resumes after the next login.
      session.clear();
      // Only redirect within /admin to prevent open redirect (OWASP A01)
      if (window.location.pathname.startsWith('/admin') && window.location.pathname !== '/admin/login') {
        window.location.replace('/admin/login?expired=1');
      }
    }
    return Promise.reject(err);
  },
);

/**
 * True when the request failed because the server couldn't be reached
 * (offline, timeout, weak connection, server/proxy down) — as opposed to the
 * server answering with a real error such as a validation failure.
 */
export function isNetworkError(e: unknown): boolean {
  const err = e as AxiosError;
  if (!err || typeof err !== 'object') return false;
  if (!('isAxiosError' in err)) return false;
  if (!err.response) return true; // no answer at all: offline, DNS, timeout, aborted
  const status = err.response.status;
  if (status === 502 || status === 503 || status === 504) return true; // gateway / proxy can't reach the API
  // A non-JSON 5xx comes from a proxy, not from Laravel (which always answers JSON here)
  const type = String(err.response.headers?.['content-type'] ?? '');
  return status >= 500 && !type.includes('application/json');
}

export default http;
