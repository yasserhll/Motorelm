/**
 * Minimal promise wrapper around IndexedDB (no dependency).
 *
 * Two stores:
 *  - `kv`     : key → value (local copies of the admin data, id map, counters)
 *  - `outbox` : write operations waiting to be sent to the server, in order
 *
 * IndexedDB can store File/Blob objects directly, so images picked while
 * offline survive a page reload / app restart until they are uploaded.
 *
 * If IndexedDB is unavailable (some private-browsing modes), everything falls
 * back to memory so the app keeps working — data just won't survive a reload.
 */

const DB_NAME = 'motorelm-admin';
const DB_VERSION = 1;

let dbPromise: Promise<IDBDatabase | null> | null = null;
const memKv = new Map<string, unknown>();
const memOutbox = new Map<number, unknown>();
let memSeq = 0;

function openDb(): Promise<IDBDatabase | null> {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise(resolve => {
    try {
      if (typeof indexedDB === 'undefined') return resolve(null);
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains('kv')) db.createObjectStore('kv');
        if (!db.objectStoreNames.contains('outbox')) db.createObjectStore('outbox', { keyPath: 'id', autoIncrement: true });
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
      req.onblocked = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
  return dbPromise;
}

function run<T>(store: string, mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest): Promise<T> {
  return openDb().then(db => {
    if (!db) throw new Error('no-idb');
    return new Promise<T>((resolve, reject) => {
      const tx = db.transaction(store, mode);
      const req = fn(tx.objectStore(store));
      tx.oncomplete = () => resolve(req.result as T);
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error);
    });
  });
}

export async function kvGet<T>(key: string): Promise<T | undefined> {
  try {
    return await run<T | undefined>('kv', 'readonly', s => s.get(key));
  } catch {
    return memKv.get(key) as T | undefined;
  }
}

export async function kvSet(key: string, value: unknown): Promise<void> {
  memKv.set(key, value);
  try {
    await run('kv', 'readwrite', s => s.put(value, key));
  } catch { /* memory fallback already updated */ }
}

export async function kvClear(): Promise<void> {
  memKv.clear();
  try {
    await run('kv', 'readwrite', s => s.clear());
  } catch { /* ignore */ }
}

export async function outboxAll<T>(): Promise<T[]> {
  try {
    return await run<T[]>('outbox', 'readonly', s => s.getAll());
  } catch {
    return [...memOutbox.entries()].sort((a, b) => a[0] - b[0]).map(([, v]) => v as T);
  }
}

/** Adds an item and returns its auto-incremented id (defines the replay order). */
export async function outboxAdd<T extends object>(item: T): Promise<number> {
  try {
    return await run<number>('outbox', 'readwrite', s => s.add(item));
  } catch {
    const id = ++memSeq;
    memOutbox.set(id, { ...item, id });
    return id;
  }
}

export async function outboxPut<T extends { id?: number }>(item: T): Promise<void> {
  try {
    await run('outbox', 'readwrite', s => s.put(item));
  } catch {
    if (item.id != null) memOutbox.set(item.id, item);
  }
}

export async function outboxDelete(id: number): Promise<void> {
  memOutbox.delete(id);
  try {
    await run('outbox', 'readwrite', s => s.delete(id));
  } catch { /* ignore */ }
}

export async function outboxClear(): Promise<void> {
  memOutbox.clear();
  try {
    await run('outbox', 'readwrite', s => s.clear());
  } catch { /* ignore */ }
}

/** Ask the browser not to evict our data under storage pressure (best effort). */
export function requestPersistentStorage() {
  try {
    navigator.storage?.persist?.().catch(() => {});
  } catch { /* ignore */ }
}
