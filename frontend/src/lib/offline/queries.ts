/**
 * Offline read side: applies the not-yet-synced operations on top of the local
 * copy of the data ("overlay"), and re-implements the server's list filters,
 * sorting, pagination and dashboard stats so every screen works without
 * network exactly like it does online.
 *
 * Keep in sync with the backend:
 *  - Admin\ProductController::index, Admin\WarrantyController::index,
 *    Admin\UserController::index, Admin\ContactController::index
 *  - Admin\DashboardController::stats
 */
import type {
  Category, ContactMessage, DashboardStats, PaginatedResponse, Product, Service, Warranty, AdminUser, Order,
} from '../../types';

export const LOW_STOCK_THRESHOLD = 3;   // = Product::LOW_STOCK_THRESHOLD
export const EXPIRING_SOON_DAYS = 30;   // = Warranty::EXPIRING_SOON_DAYS

export type Resource = 'products' | 'categories' | 'services' | 'warranties' | 'messages' | 'users' | 'orders';
export type OpAction = 'create' | 'update' | 'delete' | 'void' | 'restore' | 'markRead';

export type OpBody =
  | { kind: 'json'; data: Record<string, unknown> }
  | { kind: 'form'; entries: [string, string | File][] }
  | { kind: 'none' };

export interface OutboxOp {
  id?: number;
  /** Also sent as the Idempotency-Key header: replaying it never applies it twice. */
  opId: string;
  userId: number;
  resource: Resource;
  action: OpAction;
  /** Record id; negative = record created offline, not yet known by the server. */
  targetId: number | null;
  /** For 'create': the temporary (negative) id given to the new record. */
  tempId?: number;
  method: 'GET' | 'POST' | 'PUT' | 'DELETE';
  /** API path, `{id}` is replaced by the real id at send time. */
  path: string;
  body: OpBody;
  /** Human readable description, shown in the sync panel. */
  label: string;
  createdAt: number;
  status: 'pending' | 'failed';
  error?: string;
  attempts: number;
}

export interface Snapshot {
  products: Product[];
  categories: Category[];
  services: Service[];
  warranties: Warranty[];
  messages: ContactMessage[];
  users: AdminUser[];
  orders: Order[];
}

type Item = { id: number; _pending?: boolean; [k: string]: unknown };
type Params = Record<string, unknown> | undefined;

// ─── Helpers ────────────────────────────────────────────────────────────────

const objectUrls = new WeakMap<Blob, string>();
function fileUrl(file: Blob): string {
  let url = objectUrls.get(file);
  if (!url) {
    url = URL.createObjectURL(file);
    objectUrls.set(file, url);
  }
  return url;
}

function todayKey(offsetDays = 0): string {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

const dateKey = (v: unknown) => (typeof v === 'string' ? v.slice(0, 10) : '');

export function warrantyStatus(w: Pick<Warranty, 'is_voided' | 'warranty_end_date'>): Warranty['status'] {
  if (w.is_voided) return 'voided';
  return dateKey(w.warranty_end_date) >= todayKey() ? 'active' : 'expired';
}

function isExpiringSoon(w: Warranty): boolean {
  const end = dateKey(w.warranty_end_date);
  return !w.is_voided && end >= todayKey() && end <= todayKey(EXPIRING_SOON_DAYS);
}

const str = (v: unknown) => (v == null ? '' : String(v));
const nullableStr = (v: unknown) => (v == null || v === '' ? null : String(v));
const num = (v: unknown, fallback = 0) => (v === '' || v == null || isNaN(Number(v)) ? fallback : Number(v));
const nullableNum = (v: unknown) => (v === '' || v == null || isNaN(Number(v)) ? null : Number(v));
const bool = (v: unknown) => v === true || v === 1 || v === '1' || v === 'true';
const has = (o: object, k: string) => Object.prototype.hasOwnProperty.call(o, k);

/** Turns an op body (JSON or FormData entries) into a plain field object. */
export function bodyFields(body: OpBody): Record<string, unknown> {
  if (body.kind === 'json') return { ...body.data };
  if (body.kind === 'none') return {};
  const out: Record<string, unknown> = {};
  for (const [key, value] of body.entries) {
    if (key === '_method') continue;
    const arr = key.match(/^(\w+)\[\]$/);
    const obj = key.match(/^(\w+)\[(.+)\]$/);
    if (arr) {
      ((out[arr[1]] ??= []) as unknown[]).push(value);
    } else if (obj) {
      ((out[obj[1]] ??= {}) as Record<string, unknown>)[obj[2]] = value;
    } else {
      out[key] = value;
    }
  }
  return out;
}

function search(term: unknown, ...fields: unknown[]): boolean {
  const t = str(term).trim().toLowerCase();
  if (!t) return true;
  return fields.some(f => str(f).toLowerCase().includes(t));
}

export function paginate<T>(items: T[], params: Params, defaultPerPage = 15): PaginatedResponse<T> {
  const perPage = Math.max(1, num(params?.per_page, defaultPerPage));
  const lastPage = Math.max(1, Math.ceil(items.length / perPage));
  const page = Math.min(Math.max(1, num(params?.page, 1)), lastPage);
  return {
    data: items.slice((page - 1) * perPage, page * perPage),
    current_page: page,
    last_page: lastPage,
    per_page: perPage,
    total: items.length,
  };
}

const createdDesc = (a: Item, b: Item) =>
  str(b.created_at).localeCompare(str(a.created_at)) || b.id - a.id;

// ─── Record builders (what a pending create/update looks like locally) ──────

function buildProduct(base: Product | null, f: Record<string, unknown>, snap: Snapshot, id: number): Product {
  const p: Product = base
    ? { ...base }
    : {
        id, category_id: 0, name: '', slug: '', description: null, price: 0, original_price: null,
        image: null, image_url: null, images: [], image_urls: [], brand: null, model: null, year: null,
        is_electric: false, is_featured: false, is_available: true, stock: 0, specifications: null,
        discount_percent: null,
      };
  if (has(f, 'category_id')) p.category_id = num(f.category_id);
  if (has(f, 'name')) p.name = str(f.name);
  if (has(f, 'description')) p.description = nullableStr(f.description);
  if (has(f, 'price')) p.price = num(f.price);
  if (has(f, 'original_price')) p.original_price = nullableNum(f.original_price);
  if (has(f, 'brand')) p.brand = nullableStr(f.brand);
  if (has(f, 'model')) p.model = nullableStr(f.model);
  if (has(f, 'year')) p.year = nullableNum(f.year);
  if (has(f, 'stock')) p.stock = num(f.stock);
  for (const k of ['is_electric', 'is_featured', 'is_available'] as const) {
    if (has(f, k)) p[k] = bool(f[k]);
  }
  if (has(f, 'specifications')) p.specifications = f.specifications as Record<string, string>;
  else if (bool(f.clear_specifications)) p.specifications = null;
  if (f.image instanceof Blob) p.image_url = fileUrl(f.image);

  let paths = [...(p.images ?? [])];
  let urls = [...(p.image_urls ?? [])];
  if (Array.isArray(f.remove_images)) {
    const removed = new Set(f.remove_images.map(String));
    const keep = paths.map(path => !removed.has(path));
    paths = paths.filter((_, i) => keep[i]);
    urls = urls.filter((_, i) => keep[i]);
  }
  if (Array.isArray(f.images)) {
    for (const file of f.images) {
      if (file instanceof Blob) {
        const url = fileUrl(file);
        paths.push(url);
        urls.push(url);
      }
    }
  }
  p.images = paths;
  p.image_urls = urls;
  p.discount_percent = p.original_price && p.original_price > p.price
    ? Math.round(((p.original_price - p.price) / p.original_price) * 100)
    : null;
  p.category = snap.categories.find(c => c.id === p.category_id) ?? p.category;
  return p;
}

function buildCategory(base: Category | null, f: Record<string, unknown>, id: number): Category {
  const c: Category = base
    ? { ...base }
    : { id, name: '', slug: '', description: null, image: null, image_url: null, type: 'electric_motor', is_active: true, order: 0, products_count: 0 };
  if (has(f, 'name')) c.name = str(f.name);
  if (has(f, 'description')) c.description = nullableStr(f.description);
  if (has(f, 'type')) c.type = str(f.type) as Category['type'];
  if (has(f, 'is_active')) c.is_active = bool(f.is_active);
  if (has(f, 'order')) c.order = num(f.order);
  if (f.image instanceof Blob) c.image_url = fileUrl(f.image);
  return c;
}

function buildService(base: Service | null, f: Record<string, unknown>, id: number): Service {
  const s: Service = base ? { ...base } : { id, title: '', description: '', icon: null, is_active: true, order: 0 };
  if (has(f, 'title')) s.title = str(f.title);
  if (has(f, 'description')) s.description = str(f.description);
  if (has(f, 'icon')) s.icon = nullableStr(f.icon);
  if (has(f, 'is_active')) s.is_active = bool(f.is_active);
  if (has(f, 'order')) s.order = num(f.order);
  return s;
}

function buildWarranty(base: Warranty | null, f: Record<string, unknown>, snap: Snapshot, id: number): Warranty {
  const w: Warranty = base
    ? { ...base }
    : {
        id, product_id: 0, client_name: '', client_phone: null, reference: '', chassis_number: '',
        warranty_start_date: '', warranty_end_date: '', notes: null, is_active: true, status: 'active',
        is_voided: false, voided_reason: null, voided_at: null, voided_by: null, created_at: new Date().toISOString(),
      };
  if (has(f, 'product_id')) w.product_id = num(f.product_id);
  if (has(f, 'client_name')) w.client_name = str(f.client_name);
  if (has(f, 'client_phone')) w.client_phone = nullableStr(f.client_phone);
  if (has(f, 'reference')) w.reference = str(f.reference);
  if (has(f, 'chassis_number')) w.chassis_number = str(f.chassis_number);
  if (has(f, 'warranty_start_date')) w.warranty_start_date = str(f.warranty_start_date);
  if (has(f, 'warranty_end_date')) w.warranty_end_date = str(f.warranty_end_date);
  if (has(f, 'notes')) w.notes = nullableStr(f.notes);
  w.product = snap.products.find(p => p.id === w.product_id) ?? w.product;
  w.status = warrantyStatus(w);
  w.is_active = w.status === 'active';
  return w;
}

// ─── Overlay ────────────────────────────────────────────────────────────────

/**
 * Returns a copy of the snapshot with every pending operation applied, in
 * order. Records touched by a pending op get `_pending: true` so the UI can
 * mark them "en attente de synchronisation".
 */
export function applyOverlay(base: Snapshot, ops: OutboxOp[]): Snapshot {
  const snap: Snapshot = {
    products: [...base.products],
    categories: [...base.categories],
    services: [...base.services],
    warranties: [...base.warranties],
    messages: [...base.messages],
    users: [...base.users],
    orders: [...(base.orders ?? [])],
  };
  const now = new Date().toISOString();

  for (const op of ops) {
    if (op.status !== 'pending') continue;
    const list = snap[op.resource] as unknown as Item[];
    const f = bodyFields(op.body);
    const idx = op.targetId != null ? list.findIndex(i => i.id === op.targetId) : -1;
    const current = idx >= 0 ? list[idx] : null;
    let next: Item | null = null;

    switch (op.action) {
      case 'delete':
        if (idx >= 0) list.splice(idx, 1);
        continue;
      case 'markRead':
        if (current) next = { ...current, is_read: true };
        break;
      case 'void':
        if (current) {
          next = { ...current, is_voided: true, voided_reason: str(f.reason), voided_at: now, status: 'voided', is_active: false };
        }
        break;
      case 'restore':
        if (current) {
          next = { ...current, is_voided: false, voided_reason: null, voided_at: null, voided_by: null, voided_by_user: null };
          next.status = warrantyStatus(next as unknown as Warranty);
          next.is_active = next.status === 'active';
        }
        break;
      case 'create':
      case 'update': {
        if (op.action === 'update' && !current) continue;
        const id = op.action === 'create' ? op.tempId! : op.targetId!;
        const base0 = (current ?? null) as never;
        if (op.resource === 'products') next = buildProduct(base0, f, snap, id) as unknown as Item;
        else if (op.resource === 'categories') next = buildCategory(base0, f, id) as unknown as Item;
        else if (op.resource === 'services') next = buildService(base0, f, id) as unknown as Item;
        else if (op.resource === 'warranties') next = buildWarranty(base0, f, snap, id) as unknown as Item;
        else if (current) next = { ...current, ...f };
        if (next && op.action === 'create') next.created_at = new Date(op.createdAt).toISOString();
        break;
      }
    }

    if (!next) continue;
    next._pending = true;
    if (idx >= 0) list[idx] = next;
    else list.unshift(next);
  }

  // Derived fields that depend on other resources
  snap.categories = snap.categories.map(c => ({
    ...c,
    products_count: snap.products.filter(p => p.category_id === c.id).length,
  }));
  snap.products = snap.products.map(p => ({ ...p, category: snap.categories.find(c => c.id === p.category_id) ?? p.category }));
  snap.warranties = snap.warranties.map(w => {
    const status = warrantyStatus(w);
    return { ...w, status, is_active: status === 'active', product: snap.products.find(p => p.id === w.product_id) ?? w.product };
  });
  return snap;
}

// ─── Local list queries (same semantics as the API) ─────────────────────────

export function queryProducts(items: Product[], params: Params): PaginatedResponse<Product> {
  const p = params ?? {};
  const priceMin = nullableNum(p.price_min);
  const priceMax = nullableNum(p.price_max);
  const filtered = items.filter(x =>
    search(p.search, x.name, x.brand, x.model)
    && (p.category_id == null || p.category_id === '' || x.category_id === Number(p.category_id))
    && (p.status !== 'available' || x.is_available)
    && (p.status !== 'unavailable' || !x.is_available)
    && (p.featured == null || p.featured === '' || x.is_featured === bool(p.featured))
    && (p.electric == null || p.electric === '' || x.is_electric === bool(p.electric))
    && (p.stock !== 'out' || x.stock <= 0)
    && (p.stock !== 'low' || (x.stock >= 1 && x.stock <= LOW_STOCK_THRESHOLD))
    && (p.stock !== 'in' || x.stock > 0)
    && (priceMin == null || Number(x.price) >= priceMin)
    && (priceMax == null || Number(x.price) <= priceMax),
  ) as unknown as Item[];

  const by = {
    oldest: (a: Item, b: Item) => -createdDesc(a, b),
    price_asc: (a: Item, b: Item) => num(a.price) - num(b.price) || b.id - a.id,
    price_desc: (a: Item, b: Item) => num(b.price) - num(a.price) || b.id - a.id,
    name: (a: Item, b: Item) => str(a.name).localeCompare(str(b.name), 'fr') || b.id - a.id,
    stock_asc: (a: Item, b: Item) => num(a.stock) - num(b.stock) || b.id - a.id,
    stock_desc: (a: Item, b: Item) => num(b.stock) - num(a.stock) || b.id - a.id,
  } as Record<string, (a: Item, b: Item) => number>;
  filtered.sort(by[str(p.sort)] ?? createdDesc);
  return paginate(filtered as unknown as Product[], p);
}

export function queryWarranties(items: Warranty[], params: Params): PaginatedResponse<Warranty> {
  const p = params ?? {};
  const filtered = items.filter(w =>
    search(p.search, w.client_name, w.reference, w.chassis_number)
    && (!p.status
      || (p.status === 'expiring' ? isExpiringSoon(w) : warrantyStatus(w) === p.status)),
  );
  filtered.sort((a, b) => dateKey(b.warranty_end_date).localeCompare(dateKey(a.warranty_end_date)) || b.id - a.id);
  return paginate(filtered, p);
}

export function queryUsers(items: AdminUser[], params: Params): PaginatedResponse<AdminUser> {
  const p = params ?? {};
  const filtered = items.filter(u => search(p.search, u.name, u.email));
  filtered.sort((a, b) => a.name.localeCompare(b.name, 'fr') || a.id - b.id);
  return paginate(filtered, p);
}

export function queryMessages(items: ContactMessage[], params: Params): PaginatedResponse<ContactMessage> {
  const p = params ?? {};
  const filtered = items.filter(m => !bool(p.unread) || !m.is_read);
  filtered.sort((a, b) => createdDesc(a as unknown as Item, b as unknown as Item));
  return paginate(filtered, p);
}

export function queryOrders(items: Order[], params: Params): PaginatedResponse<Order> {
  const p = params ?? {};
  const filtered = items.filter(o =>
    search(p.search, o.reference, o.customer_name, o.customer_phone, o.customer_email)
    && (!p.status || o.status === p.status),
  );
  filtered.sort((a, b) => createdDesc(a as unknown as Item, b as unknown as Item));
  return paginate(filtered, p);
}

export const sortByOrder = <T extends { order: number; id: number }>(items: T[]) =>
  [...items].sort((a, b) => a.order - b.order || a.id - b.id);

export function computeStats(s: Snapshot, isAdmin: boolean): DashboardStats {
  return {
    products: s.products.length,
    featured_products: s.products.filter(p => p.is_featured).length,
    unavailable_products: s.products.filter(p => !p.is_available).length,
    out_of_stock: s.products.filter(p => p.stock <= 0).length,
    low_stock: s.products.filter(p => p.stock >= 1 && p.stock <= LOW_STOCK_THRESHOLD).length,
    categories: s.categories.length,
    services: s.services.length,
    warranties: s.warranties.length,
    warranties_active: s.warranties.filter(w => warrantyStatus(w) === 'active').length,
    warranties_expiring: s.warranties.filter(isExpiringSoon).length,
    orders: s.orders.length,
    orders_pending: s.orders.filter(o => o.status === 'pending').length,
    orders_in_progress: s.orders.filter(o => o.status === 'confirmed' || o.status === 'shipped').length,
    messages: s.messages.length,
    unread_messages: s.messages.filter(m => !m.is_read).length,
    users: isAdmin ? s.users.length : null,
    recent_messages: queryMessages(s.messages, { per_page: 5 }).data,
    recent_orders: queryOrders(s.orders, { per_page: 5 }).data,
  };
}
