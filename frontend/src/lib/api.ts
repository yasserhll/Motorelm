import http from './http';
import * as offline from './offline/engine';
import {
  computeStats, queryMessages, queryOrders, queryProducts, queryUsers, queryWarranties, sortByOrder,
  type OpBody, type Resource,
} from './offline/queries';
import { isNetworkError, session } from './http';

export default http;

// Public API (the public site — cached by the service worker for offline viewing)
export const publicApi = {
  getCategories: () => http.get('/v1/categories'),
  getCategory: (slug: string) => http.get(`/v1/categories/${slug}`),
  getProducts: (params?: Record<string, unknown>) => http.get('/v1/products', { params }),
  getFeaturedProducts: () => http.get('/v1/products/featured'),
  getProduct: (slug: string) => http.get(`/v1/products/${slug}`),
  getServices: () => http.get('/v1/services'),
  sendContact: (data: Record<string, string>) => http.post('/v1/contact', data),
  /** `idempotencyKey`: same key for retries of the same checkout → never 2 orders. */
  createOrder: (data: Record<string, unknown>, idempotencyKey: string) =>
    http.post('/v1/orders', data, { headers: { 'Idempotency-Key': idempotencyKey }, timeout: 30_000 }),
};

// ─── Admin API (offline-capable, see lib/offline/engine.ts) ─────────────────

type Params = Record<string, unknown> | undefined;

const form = (fd: FormData, extra: [string, string][] = []): OpBody => ({
  kind: 'form',
  entries: [...Array.from(fd.entries()), ...extra] as [string, string | File][],
});
const json = (data: Record<string, unknown>): OpBody => ({ kind: 'json', data });
const none: OpBody = { kind: 'none' };

/** Readable name of a record for the sync panel ("Produit « Yamaha MT-07 »"). */
function nameOf(resource: Resource, id: number): string {
  const list = offline.localView()[resource] as unknown as Record<string, unknown>[];
  const rec = list.find(r => r.id === id);
  const name = rec?.reference ?? rec?.name ?? rec?.title ?? rec?.client_name ?? rec?.subject;
  return name ? `« ${String(name)} »` : `#${id}`;
}

const NOUN: Record<Resource, string> = {
  products: 'produit', categories: 'catégorie', services: 'service',
  warranties: 'garantie', messages: 'message', users: 'compte', orders: 'commande',
};

function crud(resource: Resource, opts: { onlineOnly?: string; nameField: string }) {
  const base = `/admin/${resource}`;
  return {
    create: (data: FormData | Record<string, unknown>) => {
      const body = data instanceof FormData ? form(data) : json(data);
      const name = data instanceof FormData ? data.get(opts.nameField) : data[opts.nameField];
      return offline.write({
        resource, action: 'create', targetId: null, method: 'POST', path: base, body,
        label: `Création ${NOUN[resource]} « ${String(name ?? '')} »`,
      }, { onlineOnly: opts.onlineOnly });
    },
    update: (id: number, data: FormData | Record<string, unknown>) => {
      const multipart = data instanceof FormData;
      return offline.write({
        resource, action: 'update', targetId: id,
        // PHP can't parse multipart PUT bodies → POST + _method=PUT
        method: multipart ? 'POST' : 'PUT',
        path: `${base}/{id}`,
        body: multipart ? form(data, [['_method', 'PUT']]) : json(data),
        label: `Modification ${NOUN[resource]} ${nameOf(resource, id)}`,
      }, { onlineOnly: opts.onlineOnly });
    },
    remove: (id: number) =>
      offline.write({
        resource, action: 'delete', targetId: id, method: 'DELETE', path: `${base}/{id}`, body: none,
        label: `Suppression ${NOUN[resource]} ${nameOf(resource, id)}`,
      }, { onlineOnly: opts.onlineOnly }),
  };
}

const products = crud('products', { nameField: 'name' });
const categories = crud('categories', { nameField: 'name' });
const services = crud('services', { nameField: 'title' });
const warranties = crud('warranties', { nameField: 'client_name' });
// Account management stays online-only: it involves passwords, which must
// never be stored on the device while waiting for the connection.
const USERS_ONLINE_ONLY = 'Connexion internet requise pour gérer les comptes.';
const users = crud('users', { nameField: 'name', onlineOnly: USERS_ONLINE_ONLY });

const isAdmin = () => session.getUser()?.role === 'admin';

export const adminApi = {
  login: (email: string, password: string) => http.post('/admin/login', { email, password }, { timeout: 20_000 }),
  logout: () => http.post('/admin/logout', undefined, { timeout: 8_000 }),
  me: () => http.get('/admin/me', { timeout: 10_000 }),
  stats: () => offline.read('/admin/dashboard/stats', undefined, v => computeStats(v, isAdmin())),

  // Products
  getProducts: (params?: Params) => offline.read('/admin/products', params, v => queryProducts(v.products, params)),
  createProduct: (data: FormData) => products.create(data),
  updateProduct: (id: number, data: FormData) => products.update(id, data),
  deleteProduct: (id: number) => products.remove(id),

  // Categories
  getCategories: (params?: Params) =>
    offline.read('/admin/categories', params, v => sortByOrder(v.categories), { replace: 'categories' }),
  createCategory: (data: FormData) => categories.create(data),
  updateCategory: (id: number, data: FormData) => categories.update(id, data),
  deleteCategory: (id: number) => categories.remove(id),

  // Services
  getServices: () => offline.read('/admin/services', undefined, v => sortByOrder(v.services), { replace: 'services' }),
  createService: (data: Record<string, unknown>) => services.create(data),
  updateService: (id: number, data: Record<string, unknown>) => services.update(id, data),
  deleteService: (id: number) => services.remove(id),

  // Messages
  getMessages: (params?: Params) => offline.read('/admin/messages', params, v => queryMessages(v.messages, params)),
  /** Opening a message marks it as read (queued when offline). */
  getMessage: (id: number) =>
    offline.write({
      resource: 'messages', action: 'markRead', targetId: id, method: 'GET', path: '/admin/messages/{id}', body: none,
      label: `Lecture du message ${nameOf('messages', id)}`,
    }),
  deleteMessage: (id: number) =>
    offline.write({
      resource: 'messages', action: 'delete', targetId: id, method: 'DELETE', path: '/admin/messages/{id}', body: none,
      label: `Suppression du message ${nameOf('messages', id)}`,
    }),

  // Orders (placed from the public site; the admin changes status / notes)
  getOrders: (params?: Params) => offline.read('/admin/orders', params, v => queryOrders(v.orders, params)),
  getOrder: (id: number) => offline.read(`/admin/orders/${id}`, undefined, v => v.orders.find(o => o.id === id) ?? null),
  updateOrder: (id: number, data: Record<string, unknown>) =>
    offline.write({
      resource: 'orders', action: 'update', targetId: id, method: 'PUT', path: '/admin/orders/{id}', body: json(data),
      label: `${data.status ? 'Statut' : 'Note'} de la commande ${nameOf('orders', id)}`,
    }),
  deleteOrder: (id: number) =>
    offline.write({
      resource: 'orders', action: 'delete', targetId: id, method: 'DELETE', path: '/admin/orders/{id}', body: none,
      label: `Suppression de la commande ${nameOf('orders', id)}`,
    }),

  // Warranties
  getWarranties: (params?: Params) => offline.read('/admin/warranties', params, v => queryWarranties(v.warranties, params)),
  getWarranty: (id: number) =>
    offline.read(`/admin/warranties/${id}`, undefined, v => v.warranties.find(w => w.id === id) ?? null),
  createWarranty: (data: Record<string, unknown>) => warranties.create(data),
  updateWarranty: (id: number, data: Record<string, unknown>) => warranties.update(id, data),
  deleteWarranty: (id: number) => warranties.remove(id),
  voidWarranty: (id: number, reason: string) =>
    offline.write({
      resource: 'warranties', action: 'void', targetId: id, method: 'POST', path: '/admin/warranties/{id}/void',
      body: json({ reason }), label: `Annulation de la garantie ${nameOf('warranties', id)}`,
    }),
  /**
   * Excel (.xlsx) copy of the warranties, saved to the computer — with no
   * filter, every warranty. Online only: the file is built from the server's
   * database, so changes still waiting to sync would be missing from it.
   */
  exportWarranties: async (params?: Params): Promise<void> => {
    if (offline.hasUnsyncedWork()) {
      throw new offline.OfflineError("Des modifications ne sont pas encore synchronisées. Attendez la fin de la synchronisation avant d'exporter.");
    }
    let res;
    try {
      res = await http.get<Blob>('/admin/warranties/export', { params, responseType: 'blob', timeout: 120_000 });
    } catch (e) {
      if (isNetworkError(e)) throw new offline.OfflineError("L'export Excel nécessite une connexion au serveur.");
      throw new offline.OfflineError("L'export a échoué. Réessayez.");
    }
    const disposition = String(res.headers['content-disposition'] ?? '');
    const name = /filename="?([^";]+)"?/.exec(disposition)?.[1]
      ?? `garanties-motorelm-${new Date().toISOString().slice(0, 10)}.xlsx`;
    const url = URL.createObjectURL(res.data);
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
  },
  restoreWarranty: (id: number) =>
    offline.write({
      resource: 'warranties', action: 'restore', targetId: id, method: 'POST', path: '/admin/warranties/{id}/restore',
      body: none, label: `Restauration de la garantie ${nameOf('warranties', id)}`,
    }),

  // Users (admin-only, online-only writes)
  getUsers: (params?: Params) => offline.read('/admin/users', params, v => queryUsers(v.users, params)),
  createUser: (data: Record<string, unknown>) => users.create(data),
  updateUser: (id: number, data: Record<string, unknown>) => users.update(id, data),
  deleteUser: (id: number) => users.remove(id),
};
