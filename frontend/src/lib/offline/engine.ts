/**
 * Offline engine for the admin space.
 *
 * READS  — network first (with a short timeout for weak connections). If the
 *          server can't be reached, or if some changes are still waiting to be
 *          sent, the answer is computed from the local copy of the data with the
 *          pending changes applied on top (see queries.ts).
 *
 * WRITES — sent immediately when possible. If the network fails, the change is
 *          stored on the device (IndexedDB, files included) and the screen is
 *          updated as if it had succeeded. The outbox is replayed in order as
 *          soon as the connection returns. Every write carries an
 *          Idempotency-Key so a replay is never applied twice by the server.
 *
 * Records created offline get a temporary negative id; once the server
 * creates them, later operations referencing that id are rewritten.
 */
import { useSyncExternalStore } from 'react';
import type { AxiosError } from 'axios';
import http, { isNetworkError } from '../http';
import {
  kvClear, kvGet, kvSet, outboxAll, outboxAdd, outboxClear, outboxDelete, outboxPut, requestPersistentStorage,
} from './idb';
import { applyOverlay, type OutboxOp, type Snapshot } from './queries';

export type { OutboxOp, Resource } from './queries';

const READ_TIMEOUT = 9_000;      // weak connection: fall back to local data after this
const WRITE_TIMEOUT = 25_000;
const UPLOAD_TIMEOUT = 120_000;  // forms with images
const PING_INTERVAL = 15_000;    // while unreachable
const REFRESH_INTERVAL = 5 * 60_000;
const MAX_SERVER_ERROR_ATTEMPTS = 5;

const EMPTY: Snapshot = { products: [], categories: [], services: [], warranties: [], messages: [], users: [], orders: [] };

interface EngineUser { id: number; role: 'admin' | 'employee' }

export interface SyncState {
  /** Last known reachability of the API (not just navigator.onLine). */
  online: boolean;
  syncing: boolean;
  pending: number;
  failed: OutboxOp[];
  pendingOps: OutboxOp[];
  lastSync: number | null;
  /** True once local data exists (a first online load happened). */
  hasLocalData: boolean;
}

/** Thrown for actions that can't be done offline (shape mimics an API error). */
export class OfflineError extends Error {
  response: { status: number; data: { message: string } };
  constructor(message: string) {
    super(message);
    this.response = { status: 0, data: { message } };
  }
}

class DependencyError extends Error {}

// ─── State ──────────────────────────────────────────────────────────────────

let user: EngineUser | null = null;
let ops: OutboxOp[] = [];
let idMap: Record<string, number> = {};
let tempSeq = 0;
let snapshot: Snapshot = EMPTY;
let snapshotLoaded = false;
let reachable = typeof navigator === 'undefined' ? true : navigator.onLine !== false;
let syncing = false;
let lastSync: number | null = null;

let initPromise: Promise<void> | null = null;
let userPromise: Promise<void> = Promise.resolve();
let retryTimer: ReturnType<typeof setTimeout> | null = null;
let refreshTimer: ReturnType<typeof setTimeout> | null = null;
let retryDelay = 3_000;
let refreshing: Promise<void> | null = null;

const listeners = new Set<() => void>();
const dataListeners = new Set<() => void>();
let state: SyncState = computeState();

function myOps() {
  return user ? ops.filter(o => o.userId === user!.id) : [];
}

function computeState(): SyncState {
  const mine = myOps();
  const pendingOps = mine.filter(o => o.status === 'pending');
  return {
    online: reachable,
    syncing,
    pending: pendingOps.length,
    pendingOps,
    failed: mine.filter(o => o.status === 'failed'),
    lastSync,
    hasLocalData: snapshotLoaded,
  };
}

function emit() {
  state = computeState();
  listeners.forEach(l => l());
}

function notifyData() {
  dataListeners.forEach(l => {
    try { l(); } catch { /* ignore */ }
  });
}

function setReachable(value: boolean) {
  if (reachable === value) return;
  reachable = value;
  emit();
  if (value) {
    retryDelay = 3_000;
    void syncNow();
  } else {
    schedulePing();
  }
}

// ─── Init / user scope ──────────────────────────────────────────────────────

function init(): Promise<void> {
  if (initPromise) return initPromise;
  initPromise = (async () => {
    requestPersistentStorage();
    const [storedOps, storedMap, storedSeq] = await Promise.all([
      outboxAll<OutboxOp>(),
      kvGet<Record<string, number>>('idmap'),
      kvGet<number>('tempSeq'),
    ]);
    ops = (storedOps ?? []).sort((a, b) => (a.id ?? 0) - (b.id ?? 0));
    idMap = storedMap ?? {};
    tempSeq = storedSeq ?? 0;

    if (typeof window !== 'undefined') {
      window.addEventListener('online', () => { setReachable(true); void ping(); });
      window.addEventListener('offline', () => setReachable(false));
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible' && user) {
          void ping();
        }
      });
      setInterval(() => {
        if (user && reachable && document.visibilityState === 'visible') void refreshSnapshot();
      }, REFRESH_INTERVAL);
    }
    emit();
  })();
  return initPromise;
}

/** Called by AuthContext whenever the logged-in user changes. */
export function setUser(next: EngineUser | null) {
  if (next?.id === user?.id && next?.role === user?.role) return;
  user = next;
  snapshot = EMPTY;
  snapshotLoaded = false;
  userPromise = (async () => {
    await init();
    if (!user) { emit(); return; }
    const stored = await kvGet<{ userId: number; data: Snapshot; savedAt: number }>(`snapshot:${user.id}`);
    if (stored && stored.userId === user.id) {
      snapshot = { ...EMPTY, ...stored.data };
      snapshotLoaded = true;
      lastSync = stored.savedAt;
    }
    emit();
  })();
  void userPromise.then(() => {
    if (!user) return;
    notifyData();
    void refreshSnapshot().then(() => syncNow());
  });
}

async function ready() {
  await init();
  await userPromise;
}

// ─── Local copy ─────────────────────────────────────────────────────────────

async function persistSnapshot() {
  if (!user) return;
  snapshotLoaded = true;
  await kvSet(`snapshot:${user.id}`, { userId: user.id, data: snapshot, savedAt: Date.now() });
}

async function fetchAllPages<T>(url: string): Promise<T[]> {
  const all: T[] = [];
  for (let page = 1; page <= 20; page++) {
    const r = await http.get(url, { params: { per_page: 1000, page }, timeout: 30_000 });
    all.push(...(r.data.data as T[]));
    if (r.data.current_page >= r.data.last_page) break;
  }
  return all;
}

/** Downloads a full copy of the admin data so every screen works offline. */
export function refreshSnapshot(): Promise<void> {
  if (!user) return Promise.resolve();
  if (refreshing) return refreshing;
  const forUser = user;
  refreshing = (async () => {
    const jobs: [keyof Snapshot, () => Promise<unknown[]>][] = [
      ['products', () => fetchAllPages('/admin/products')],
      ['categories', async () => (await http.get('/admin/categories', { timeout: 30_000 })).data],
      ['services', async () => (await http.get('/admin/services', { timeout: 30_000 })).data],
      ['warranties', () => fetchAllPages('/admin/warranties')],
      ['messages', () => fetchAllPages('/admin/messages')],
      ['orders', () => fetchAllPages('/admin/orders')],
    ];
    if (forUser.role === 'admin') jobs.push(['users', () => fetchAllPages('/admin/users')]);

    const results = await Promise.allSettled(jobs.map(([, fn]) => fn()));
    if (user?.id !== forUser.id) return; // logged out / switched meanwhile

    let changed = false;
    results.forEach((r, i) => {
      if (r.status === 'fulfilled') {
        snapshot = { ...snapshot, [jobs[i][0]]: r.value };
        changed = true;
      }
    });
    if (changed) {
      setReachable(true);
      lastSync = Date.now();
      await persistSnapshot();
      emit();
      notifyData();
    } else if (results.some(r => r.status === 'rejected' && isNetworkError(r.reason))) {
      setReachable(false);
    }
  })().finally(() => { refreshing = null; });
  return refreshing;
}

function scheduleRefresh() {
  if (refreshTimer) clearTimeout(refreshTimer);
  refreshTimer = setTimeout(() => { void refreshSnapshot(); }, 1_500);
}

/** Keeps the local copy right after a successful online write. */
function applyServerResult(op: OutboxOp, data: unknown) {
  const list = snapshot[op.resource] as unknown as { id: number }[];
  const record = data as { id?: number } | null;
  let next = list;
  if (op.action === 'delete') {
    const id = resolveId(op.targetId, false);
    next = list.filter(i => i.id !== id);
  } else if (record && typeof record.id === 'number') {
    const exists = list.some(i => i.id === record.id);
    next = exists ? list.map(i => (i.id === record.id ? { ...i, ...record } : i)) : [record as { id: number }, ...list];
  }
  snapshot = { ...snapshot, [op.resource]: next };
  void persistSnapshot();
}

/** The local data as the user should see it (pending changes applied). */
export function localView(): Snapshot {
  return applyOverlay(snapshot, myOps());
}

// ─── Reads ──────────────────────────────────────────────────────────────────

export interface ReadResult<T> { data: T; offline?: boolean }

export async function read<T>(
  url: string,
  params: Record<string, unknown> | undefined,
  local: (view: Snapshot) => T,
  opts: { replace?: keyof Snapshot } = {},
): Promise<ReadResult<T>> {
  await ready();
  const hasPending = myOps().some(o => o.status === 'pending');
  if (!hasPending && navigator.onLine !== false) {
    try {
      const r = await http.get(url, { params, timeout: READ_TIMEOUT });
      setReachable(true);
      if (opts.replace && Array.isArray(r.data) && user) {
        snapshot = { ...snapshot, [opts.replace]: r.data };
        void persistSnapshot();
      }
      return { data: r.data as T };
    } catch (e) {
      if (!isNetworkError(e)) throw e;
      setReachable(false);
    }
  }
  return { data: local(localView()), offline: true };
}

// ─── Writes ─────────────────────────────────────────────────────────────────

export type WriteDraft = Pick<OutboxOp, 'resource' | 'action' | 'targetId' | 'method' | 'path' | 'body' | 'label'>;

function randomKey(): string {
  // crypto.randomUUID needs HTTPS; getRandomValues also works on plain http (LAN)
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('');
}

function resolveId(id: number | null, strict = true): number | null {
  if (id == null || id >= 0) return id;
  const real = idMap[String(id)];
  if (real != null) return real;
  if (strict) throw new DependencyError();
  return id;
}

const REF_FIELDS = new Set(['product_id', 'category_id']);

function remap(key: string, value: unknown): unknown {
  if (REF_FIELDS.has(key) && Number(value) < 0) return String(resolveId(Number(value)));
  return value;
}

function send(op: OutboxOp) {
  const id = resolveId(op.targetId);
  const url = op.path.replace('{id}', String(id));
  let data: unknown;
  if (op.body.kind === 'json') {
    data = Object.fromEntries(Object.entries(op.body.data).map(([k, v]) => [k, remap(k, v)]));
  } else if (op.body.kind === 'form') {
    const fd = new FormData();
    for (const [k, v] of op.body.entries) {
      const value = remap(k, v);
      fd.append(k, value instanceof Blob ? value : String(value));
    }
    data = fd;
  }
  return http.request({
    method: op.method,
    url,
    data,
    timeout: op.body.kind === 'form' ? UPLOAD_TIMEOUT : WRITE_TIMEOUT,
    headers: { 'Idempotency-Key': op.opId },
  });
}

async function enqueue(op: OutboxOp) {
  const id = await outboxAdd(op);
  ops.push({ ...op, id });
}

async function saveOp(op: OutboxOp) {
  await outboxPut(op);
  ops = ops.map(o => (o.id === op.id ? op : o));
}

async function removeOp(op: OutboxOp) {
  if (op.id != null) await outboxDelete(op.id);
  ops = ops.filter(o => o.id !== op.id);
}

export interface WriteResult<T = unknown> { data: T; queued?: boolean }

/**
 * Performs a write. Online → sent right away (validation errors are thrown
 * to the caller, as before). Unreachable → stored in the outbox and reported
 * as done (`queued: true`); it will be sent automatically later.
 */
export async function write<T = unknown>(draft: WriteDraft, opts: { onlineOnly?: string } = {}): Promise<WriteResult<T>> {
  await ready();
  if (!user) throw new OfflineError('Session expirée, veuillez vous reconnecter.');

  const op: OutboxOp = {
    ...draft,
    opId: randomKey(),
    userId: user.id,
    createdAt: Date.now(),
    status: 'pending',
    attempts: 0,
  };

  // Deleting something that only exists on this device: just forget it.
  if (op.action === 'delete' && op.targetId != null && op.targetId < 0 && idMap[String(op.targetId)] == null) {
    const tid = op.targetId;
    for (const o of myOps().filter(o => o.tempId === tid || o.targetId === tid)) await removeOp(o);
    emit();
    notifyData();
    return { data: { message: 'Supprimé.' } as T };
  }

  const queueEmpty = !myOps().some(o => o.status === 'pending');
  const refersToLocal = op.targetId != null && op.targetId < 0 && idMap[String(op.targetId)] == null;
  // Online-only actions (accounts) don't depend on the queue: try them directly.
  if ((queueEmpty || opts.onlineOnly) && !refersToLocal && navigator.onLine !== false) {
    try {
      const r = await send(op);
      setReachable(true);
      applyServerResult(op, r.data);
      scheduleRefresh();
      return { data: r.data as T };
    } catch (e) {
      if (!isNetworkError(e)) throw e;
      setReachable(false);
    }
  }

  if (opts.onlineOnly) throw new OfflineError(opts.onlineOnly);

  if (op.action === 'create') {
    tempSeq -= 1;
    op.tempId = tempSeq;
    await kvSet('tempSeq', tempSeq);
  }
  await enqueue(op);
  emit();
  notifyData();
  void syncNow();

  const view = localView();
  const list = view[op.resource] as unknown as { id: number }[];
  const recId = op.action === 'create' ? op.tempId : op.targetId;
  return { data: (list.find(i => i.id === recId) ?? { message: 'Enregistré hors ligne.' }) as T, queued: true };
}

// ─── Sync ───────────────────────────────────────────────────────────────────

function errorMessage(e: unknown): string {
  const err = e as AxiosError<{ message?: string; errors?: Record<string, string[]> }>;
  const status = err.response?.status;
  const errors = err.response?.data?.errors;
  if (errors) return Object.values(errors).flat().join(' ');
  if (status === 404) return "Cet élément n'existe plus sur le serveur (supprimé entre-temps).";
  if (status === 403) return err.response?.data?.message ?? 'Action non autorisée pour ce compte.';
  return err.response?.data?.message ?? 'Erreur inconnue du serveur.';
}

function scheduleRetry() {
  if (retryTimer) clearTimeout(retryTimer);
  retryTimer = setTimeout(() => { retryTimer = null; void syncNow(); }, retryDelay);
  retryDelay = Math.min(retryDelay * 2, 60_000);
}

let pingTimer: ReturnType<typeof setTimeout> | null = null;
function schedulePing() {
  if (pingTimer) return;
  pingTimer = setTimeout(() => {
    pingTimer = null;
    void ping();
  }, PING_INTERVAL);
}

/** Checks whether the API is reachable again (works even when navigator.onLine lies). */
async function ping() {
  if (!user) return;
  try {
    await http.get('/admin/me', { timeout: READ_TIMEOUT });
    setReachable(true);
    void syncNow();
  } catch (e) {
    if (isNetworkError(e)) {
      setReachable(false);
      schedulePing();
    }
  }
}

/** Sends the outbox, in order. Safe to call any time (no-op if busy). */
export async function syncNow(): Promise<void> {
  await ready();
  if (syncing || !user || navigator.onLine === false) return;
  if (!myOps().some(o => o.status === 'pending')) return;

  syncing = true;
  emit();
  let sent = 0;
  try {
    for (;;) {
      const op = myOps().find(o => o.status === 'pending');
      if (!op) break;
      try {
        const r = await send(op);
        setReachable(true);
        retryDelay = 3_000;
        if (op.action === 'create' && op.tempId != null && r.data?.id != null) {
          idMap[String(op.tempId)] = r.data.id;
          await kvSet('idmap', idMap);
        }
        await removeOp(op);
        sent++;
        emit();
      } catch (e) {
        if (e instanceof DependencyError) {
          await saveOp({ ...op, status: 'failed', error: "Dépend d'un élément qui n'a pas pu être créé." });
          continue;
        }
        const status = (e as AxiosError).response?.status ?? 0;
        if (isNetworkError(e)) { setReachable(false); scheduleRetry(); break; }
        if (status === 401) break; // session expired → login page; work stays queued
        if (status === 409 || status === 429) { scheduleRetry(); break; }
        if (status === 404 && (op.action === 'delete' || op.action === 'markRead')) { await removeOp(op); continue; }
        if (status >= 500 && op.attempts + 1 < MAX_SERVER_ERROR_ATTEMPTS) {
          await saveOp({ ...op, attempts: op.attempts + 1 });
          scheduleRetry();
          break;
        }
        await saveOp({ ...op, status: 'failed', error: errorMessage(e) });
      }
    }
  } finally {
    syncing = false;
    emit();
  }
  if (sent > 0) {
    if (!myOps().some(o => o.status === 'pending')) lastSync = Date.now();
    await refreshSnapshot();
    notifyData();
  }
}

/** Puts failed operations back in the queue (all, or one by id). */
export async function retryFailed(id?: number) {
  for (const op of myOps().filter(o => o.status === 'failed' && (id == null || o.id === id))) {
    await saveOp({ ...op, status: 'pending', attempts: 0, error: undefined });
  }
  emit();
  notifyData();
  void syncNow();
}

/** Abandons failed operations (all, or one by id). */
export async function discardFailed(id?: number) {
  for (const op of myOps().filter(o => o.status === 'failed' && (id == null || o.id === id))) {
    await removeOp(op);
  }
  emit();
  notifyData();
}

/** Wipes everything stored on this device (explicit logout). */
export async function clearAll() {
  ops = [];
  idMap = {};
  tempSeq = 0;
  snapshot = EMPTY;
  snapshotLoaded = false;
  lastSync = null;
  await Promise.all([outboxClear(), kvClear()]);
  emit();
}

export function hasUnsyncedWork(): boolean {
  return myOps().length > 0;
}

// ─── React bindings ─────────────────────────────────────────────────────────

function subscribe(l: () => void) {
  listeners.add(l);
  return () => { listeners.delete(l); };
}

export function useSyncState(): SyncState {
  return useSyncExternalStore(subscribe, () => state, () => state);
}

/** Registers a callback fired when the data may have changed (sync done, local change…). */
export function onDataChanged(cb: () => void): () => void {
  dataListeners.add(cb);
  return () => { dataListeners.delete(cb); };
}

export function getState(): SyncState {
  return state;
}
