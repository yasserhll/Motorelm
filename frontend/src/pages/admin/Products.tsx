import { useEffect, useState, useCallback, useMemo, useRef } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Plus, Pencil, Trash2, Zap, Star, X, Upload, Search, SlidersHorizontal, RotateCcw, ImageOff } from 'lucide-react';
import { adminApi } from '../../lib/api';
import type { Product, Category, PaginatedResponse } from '../../types';
import { useDataRefresh } from '../../hooks/useDataRefresh';
import Pagination from '../../components/admin/Pagination';
import PendingBadge from '../../components/admin/PendingBadge';
import { LOW_STOCK_THRESHOLD } from '../../lib/offline/queries';
import { compressImages, MAX_UPLOAD_BYTES } from '../../lib/imageCompress';
import { confirmDialog, notify, showError } from '../../lib/dialog';

function formatPrice(p: number) {
  return new Intl.NumberFormat('fr-MA', { style: 'currency', currency: 'MAD', maximumFractionDigits: 0 }).format(p);
}

function apiError(err: unknown): string {
  const data = (err as { response?: { data?: { message?: string; errors?: Record<string, string[]> } } })?.response?.data;
  if (data?.errors) return Object.values(data.errors).flat().join(' ');
  return data?.message ?? "L'enregistrement a échoué. Réessayez.";
}

const emptyForm = {
  category_id: '',
  name: '',
  description: '',
  price: '',
  original_price: '',
  brand: '',
  model: '',
  year: '',
  is_electric: false,
  is_featured: false,
  is_available: true,
  stock: '0',
};

const inputStyle: React.CSSProperties = {
  background: 'var(--deep)',
  border: '1px solid var(--border)',
  color: 'var(--text)',
  outline: 'none',
  padding: '0.6rem 0.8rem',
  fontSize: '0.8rem',
  width: '100%',
  minHeight: '2.5rem',
  transition: 'border-color 0.2s ease',
};

const labelStyle: React.CSSProperties = {
  display: 'block', fontSize: '0.62rem', letterSpacing: '0.08em', textTransform: 'uppercase',
  color: 'var(--dim)', marginBottom: '0.4rem',
};

function focusAccent(e: React.FocusEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) {
  e.target.style.borderColor = 'var(--accent)';
}
function blurAccent(e: React.FocusEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) {
  e.target.style.borderColor = 'var(--border)';
}

// ─── Filters (kept in the URL: shareable, survive refresh, used by dashboard links) ──

const FILTER_KEYS = ['search', 'category_id', 'status', 'stock', 'electric', 'featured', 'price_min', 'price_max'] as const;
type FilterKey = typeof FILTER_KEYS[number];

const STATUS_OPTIONS = [
  { value: '', label: 'Tous les statuts' },
  { value: 'available', label: 'Disponible' },
  { value: 'unavailable', label: 'Indisponible' },
];
const STOCK_OPTIONS = [
  { value: '', label: 'Tous les stocks' },
  { value: 'in', label: 'En stock' },
  { value: 'low', label: `Stock faible (1 à ${LOW_STOCK_THRESHOLD})` },
  { value: 'out', label: 'Rupture (0)' },
];
const ELECTRIC_OPTIONS = [
  { value: '', label: 'Tous les types' },
  { value: '1', label: 'Électrique' },
  { value: '0', label: 'Thermique / autre' },
];
const FEATURED_OPTIONS = [
  { value: '', label: 'Vedette : tous' },
  { value: '1', label: 'En vedette' },
  { value: '0', label: 'Hors vedette' },
];
const SORT_OPTIONS = [
  { value: 'recent', label: 'Plus récents' },
  { value: 'oldest', label: 'Plus anciens' },
  { value: 'name', label: 'Nom (A → Z)' },
  { value: 'price_asc', label: 'Prix croissant' },
  { value: 'price_desc', label: 'Prix décroissant' },
  { value: 'stock_asc', label: 'Stock croissant' },
  { value: 'stock_desc', label: 'Stock décroissant' },
];

function stockColor(stock: number) {
  if (stock <= 0) return '#f87171';
  if (stock <= LOW_STOCK_THRESHOLD) return '#fbbf24';
  return 'var(--text)';
}

export default function AdminProducts() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [products, setProducts] = useState<PaginatedResponse<Product> | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState<Product | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [specs, setSpecs] = useState<{ key: string; value: string }[]>([]);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [galleryImages, setGalleryImages] = useState<{ path: string; url: string }[]>([]);
  const [removedImages, setRemovedImages] = useState<string[]>([]);
  const [newGalleryFiles, setNewGalleryFiles] = useState<File[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [filtersOpen, setFiltersOpen] = useState(false);

  // Photos are resized/compressed right away (phone photos are 3–8 MB, the API accepts 2 MB max)
  const [optimizing, setOptimizing] = useState(0);
  const prepareImages = async (files: File[]): Promise<File[]> => {
    if (!files.length) return [];
    setOptimizing(n => n + 1);
    try {
      const out = await compressImages(files);
      const tooBig = out.filter(f => f.size > MAX_UPLOAD_BYTES);
      if (tooBig.length) {
        setError(`Image trop lourde même après optimisation (max 2 Mo) : ${tooBig.map(f => f.name).join(', ')}`);
      }
      return out.filter(f => f.size <= MAX_UPLOAD_BYTES);
    } finally {
      setOptimizing(n => n - 1);
    }
  };

  const filters = useMemo(() => {
    const f = {} as Record<FilterKey, string>;
    FILTER_KEYS.forEach(k => { f[k] = searchParams.get(k) ?? ''; });
    return f;
  }, [searchParams]);
  const sort = searchParams.get('sort') ?? 'recent';
  const page = Math.max(1, Number(searchParams.get('page')) || 1);
  const activeCount = FILTER_KEYS.filter(k => filters[k] !== '').length;

  // Text inputs are typed into a draft, applied after a short pause (no request per keystroke)
  const [draft, setDraft] = useState({ search: filters.search, price_min: filters.price_min, price_max: filters.price_max });
  // Values we pushed to the URL ourselves — only *external* URL changes (reset,
  // back button, dashboard link) must overwrite what the user is typing.
  const applied = useRef<Record<string, string>>({});
  useEffect(() => {
    const external: Partial<Record<'search' | 'price_min' | 'price_max', string>> = {};
    (['search', 'price_min', 'price_max'] as const).forEach(k => {
      if (filters[k] !== applied.current[k]) external[k] = filters[k];
      applied.current[k] = filters[k];
    });
    if (Object.keys(external).length) setDraft(d => ({ ...d, ...external }));
  }, [filters]);

  const updateParams = useCallback((changes: Record<string, string>, resetPage = true) => {
    setSearchParams(prev => {
      const next = new URLSearchParams(prev);
      Object.entries(changes).forEach(([k, v]) => (v ? next.set(k, v) : next.delete(k)));
      if (resetPage) next.delete('page');
      return next;
    }, { replace: true });
  }, [setSearchParams]);

  useEffect(() => {
    const t = setTimeout(() => {
      const changes: Record<string, string> = {};
      (['search', 'price_min', 'price_max'] as const).forEach(k => {
        if (draft[k].trim() !== filters[k]) changes[k] = draft[k].trim();
      });
      if (Object.keys(changes).length) {
        Object.assign(applied.current, changes);
        updateParams(changes);
      }
    }, 350);
    return () => clearTimeout(t);
  }, [draft, filters, updateParams]);

  const resetFilters = () => {
    setDraft({ search: '', price_min: '', price_max: '' });
    updateParams(Object.fromEntries([...FILTER_KEYS, 'sort'].map(k => [k, ''])));
  };

  const fetchProducts = useCallback((silent?: boolean) => {
    if (!silent) setLoading(true);
    const params: Record<string, unknown> = { page, sort };
    FILTER_KEYS.forEach(k => { if (filters[k] !== '') params[k] = filters[k]; });
    adminApi.getProducts(params)
      .then(r => setProducts(r.data))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [filters, page, sort]);

  const fetchCategories = useCallback(() => {
    adminApi.getCategories().then(r => setCategories(r.data)).catch(() => {});
  }, []);

  useEffect(() => { fetchProducts(); }, [fetchProducts]);
  useEffect(() => { fetchCategories(); }, [fetchCategories]);
  useDataRefresh(useCallback((silent?: boolean) => { fetchProducts(silent); fetchCategories(); }, [fetchProducts, fetchCategories]));

  const openCreate = useCallback(() => {
    setEditing(null);
    setForm(emptyForm);
    setImageFile(null);
    setGalleryImages([]);
    setRemovedImages([]);
    setNewGalleryFiles([]);
    setSpecs([]);
    setError('');
    setShowModal(true);
  }, []);

  // Dashboard shortcut: /admin/products?new=1
  useEffect(() => {
    if (searchParams.get('new') === '1') {
      openCreate();
      updateParams({ new: '' }, false);
    }
  }, [searchParams, openCreate, updateParams]);

  const openEdit = (p: Product) => {
    setEditing(p);
    setForm({
      category_id: String(p.category_id),
      name: p.name,
      description: p.description ?? '',
      price: String(p.price),
      original_price: p.original_price ? String(p.original_price) : '',
      brand: p.brand ?? '',
      model: p.model ?? '',
      year: p.year ? String(p.year) : '',
      is_electric: p.is_electric,
      is_featured: p.is_featured,
      is_available: p.is_available,
      stock: String(p.stock),
    });
    setImageFile(null);
    setGalleryImages((p.images ?? []).map((path, i) => ({ path, url: p.image_urls?.[i] ?? '' })));
    setRemovedImages([]);
    setNewGalleryFiles([]);
    setSpecs(Object.entries(p.specifications ?? {}).map(([key, value]) => ({ key, value })));
    setError('');
    setShowModal(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    const fd = new FormData();
    Object.entries(form).forEach(([k, v]) => fd.append(k, typeof v === 'boolean' ? (v ? '1' : '0') : String(v)));
    if (imageFile) fd.append('image', imageFile);
    newGalleryFiles.forEach(file => fd.append('images[]', file));
    // Images picked offline only exist on this device (blob: URLs) — nothing to delete server-side
    removedImages.filter(path => !path.startsWith('blob:')).forEach(path => fd.append('remove_images[]', path));
    const filledSpecs = specs.filter(s => s.key.trim() && s.value.trim());
    filledSpecs.forEach(s => fd.append(`specifications[${s.key.trim()}]`, s.value.trim()));
    // An empty list can't be sent in multipart: tell the API explicitly
    if (editing && filledSpecs.length === 0) fd.append('clear_specifications', '1');
    try {
      if (editing) {
        await adminApi.updateProduct(editing.id, fd);
      } else {
        await adminApi.createProduct(fd);
      }
      setShowModal(false);
      fetchProducts(true);
    } catch (err) {
      setError(apiError(err));
    } finally {
      setSaving(false);
    }
  };

  const removeExistingImage = (path: string) => {
    setGalleryImages(g => g.filter(img => img.path !== path));
    setRemovedImages(r => [...r, path]);
  };

  const removeNewGalleryFile = (index: number) => {
    setNewGalleryFiles(files => files.filter((_, i) => i !== index));
  };

  const addSpec = () => setSpecs(s => [...s, { key: '', value: '' }]);
  const updateSpec = (index: number, field: 'key' | 'value', value: string) => {
    setSpecs(s => s.map((row, i) => (i === index ? { ...row, [field]: value } : row)));
  };
  const removeSpec = (index: number) => setSpecs(s => s.filter((_, i) => i !== index));

  const handleDelete = async (p: Product) => {
    const ok = await confirmDialog({
      title: 'Supprimer ce produit ?',
      message: `« ${p.name} » sera définitivement supprimé, avec ses photos.`,
      detail: 'Cette action est irréversible.',
    });
    if (!ok) return;
    try {
      await adminApi.deleteProduct(p.id);
      notify('Produit supprimé.');
    } catch (err) {
      void showError(apiError(err), 'Suppression impossible');
    }
    fetchProducts(true);
  };

  const selectStyle: React.CSSProperties = { ...inputStyle, cursor: 'pointer' };
  const categoryName = (id: string) => categories.find(c => String(c.id) === id)?.name ?? `#${id}`;
  const optionLabel = (opts: { value: string; label: string }[], v: string) => opts.find(o => o.value === v)?.label ?? v;

  const chips: { key: FilterKey; label: string }[] = [];
  if (filters.search) chips.push({ key: 'search', label: `« ${filters.search} »` });
  if (filters.category_id) chips.push({ key: 'category_id', label: categoryName(filters.category_id) });
  if (filters.status) chips.push({ key: 'status', label: optionLabel(STATUS_OPTIONS, filters.status) });
  if (filters.stock) chips.push({ key: 'stock', label: optionLabel(STOCK_OPTIONS, filters.stock) });
  if (filters.electric) chips.push({ key: 'electric', label: optionLabel(ELECTRIC_OPTIONS, filters.electric) });
  if (filters.featured) chips.push({ key: 'featured', label: optionLabel(FEATURED_OPTIONS, filters.featured) });
  if (filters.price_min) chips.push({ key: 'price_min', label: `Prix ≥ ${formatPrice(Number(filters.price_min))}` });
  if (filters.price_max) chips.push({ key: 'price_max', label: `Prix ≤ ${formatPrice(Number(filters.price_max))}` });

  const removeChip = (key: FilterKey) => {
    if (key === 'search' || key === 'price_min' || key === 'price_max') setDraft(d => ({ ...d, [key]: '' }));
    updateParams({ [key]: '' });
  };

  const actionBtn = (hover: string): React.HTMLAttributes<HTMLButtonElement> & { style: React.CSSProperties } => ({
    className: 'icon-btn',
    style: { padding: '0.35rem', background: 'none', border: 'none', cursor: 'pointer', color: 'var(--dim)' },
    onMouseEnter: e => ((e.currentTarget as HTMLElement).style.color = hover),
    onMouseLeave: e => ((e.currentTarget as HTMLElement).style.color = 'var(--dim)'),
  });

  const thumb = (p: Product, size: string) => (
    p.image_url ? (
      <img src={p.image_url} alt="" loading="lazy" style={{ width: size, height: size, objectFit: 'contain', background: 'var(--deep)', flexShrink: 0, border: '1px solid var(--border)' }} />
    ) : (
      <div style={{ width: size, height: size, flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'var(--deep)', border: '1px solid var(--border)' }}>
        <ImageOff size={14} color="var(--muted)" />
      </div>
    )
  );

  const statusPill = (p: Product) => (
    <span style={{
      fontSize: '0.62rem', fontWeight: 700, padding: '0.25rem 0.55rem', whiteSpace: 'nowrap',
      background: p.is_available ? 'rgba(46,221,14,0.1)' : 'rgba(248,113,113,0.1)',
      color: p.is_available ? 'var(--accent)' : '#f87171',
    }}>
      {p.is_available ? 'Disponible' : 'Indisponible'}
    </span>
  );

  const actions = (p: Product) => (
    <div style={{ display: 'flex', alignItems: 'center', gap: '0.25rem', justifyContent: 'flex-end' }}>
      <button aria-label={`Modifier ${p.name}`} onClick={() => openEdit(p)} {...actionBtn('var(--accent)')}><Pencil size={14} /></button>
      <button aria-label={`Supprimer ${p.name}`} onClick={() => handleDelete(p)} {...actionBtn('#f87171')}><Trash2 size={14} /></button>
    </div>
  );

  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1.5rem', flexWrap: 'wrap', gap: '1rem' }}>
        <div>
          <h1 className="display-lg" style={{ color: 'var(--text)' }}>Produits</h1>
          <p style={{ fontSize: '0.85rem', color: 'var(--dim)', marginTop: '0.35rem' }}>
            {products?.total ?? 0} produit(s){activeCount > 0 ? ' correspondant aux filtres' : ' au total'}
          </p>
        </div>
        <button onClick={openCreate} className="btn-primary">
          <Plus size={14} /> Ajouter
        </button>
      </div>

      {/* ── Filters ─────────────────────────────────────────── */}
      <div style={{ background: 'var(--surface)', border: '1px solid var(--border)', padding: '0.9rem', marginBottom: '1.1rem' }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.6rem' }}>
          <div style={{ position: 'relative', flex: '1 1 16rem' }}>
            <Search size={14} color="var(--dim)" style={{ position: 'absolute', left: '0.8rem', top: '50%', transform: 'translateY(-50%)' }} />
            <input
              type="search"
              placeholder="Rechercher un nom, une marque, un modèle..."
              aria-label="Rechercher un produit"
              style={{ ...inputStyle, paddingLeft: '2.2rem' }}
              value={draft.search}
              onChange={e => setDraft(d => ({ ...d, search: e.target.value }))}
              onFocus={focusAccent} onBlur={blurAccent}
            />
          </div>
          <select aria-label="Trier par" style={{ ...selectStyle, flex: '0 1 12rem', width: 'auto' }} value={sort}
            onChange={e => updateParams({ sort: e.target.value === 'recent' ? '' : e.target.value })} onFocus={focusAccent} onBlur={blurAccent}>
            {SORT_OPTIONS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
          <button
            type="button"
            className="md:hidden inline-flex"
            onClick={() => setFiltersOpen(o => !o)}
            aria-expanded={filtersOpen}
            style={{
              alignItems: 'center', gap: '0.4rem', padding: '0 0.9rem', minHeight: '2.5rem',
              fontSize: '0.75rem', fontWeight: 600, cursor: 'pointer',
              background: activeCount ? 'rgba(46,221,14,0.1)' : 'var(--deep)', border: '1px solid var(--border)',
              color: activeCount ? 'var(--accent)' : 'var(--text)',
            }}
          >
            <SlidersHorizontal size={14} /> Filtres{activeCount ? ` (${activeCount})` : ''}
          </button>
        </div>

        <div className={`${filtersOpen ? 'grid' : 'hidden'} md:grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-6`} style={{ gap: '0.6rem', marginTop: '0.6rem' }}>
          <select aria-label="Catégorie" style={selectStyle} value={filters.category_id} onChange={e => updateParams({ category_id: e.target.value })} onFocus={focusAccent} onBlur={blurAccent}>
            <option value="">Toutes les catégories</option>
            {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
          <select aria-label="Statut" style={selectStyle} value={filters.status} onChange={e => updateParams({ status: e.target.value })} onFocus={focusAccent} onBlur={blurAccent}>
            {STATUS_OPTIONS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
          <select aria-label="Stock" style={selectStyle} value={filters.stock} onChange={e => updateParams({ stock: e.target.value })} onFocus={focusAccent} onBlur={blurAccent}>
            {STOCK_OPTIONS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
          <select aria-label="Type" style={selectStyle} value={filters.electric} onChange={e => updateParams({ electric: e.target.value })} onFocus={focusAccent} onBlur={blurAccent}>
            {ELECTRIC_OPTIONS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
          <select aria-label="En vedette" style={selectStyle} value={filters.featured} onChange={e => updateParams({ featured: e.target.value })} onFocus={focusAccent} onBlur={blurAccent}>
            {FEATURED_OPTIONS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
          <div style={{ display: 'flex', gap: '0.4rem' }}>
            <input type="number" inputMode="numeric" min={0} placeholder="Prix min" aria-label="Prix minimum" style={inputStyle}
              value={draft.price_min} onChange={e => setDraft(d => ({ ...d, price_min: e.target.value }))} onFocus={focusAccent} onBlur={blurAccent} />
            <input type="number" inputMode="numeric" min={0} placeholder="Prix max" aria-label="Prix maximum" style={inputStyle}
              value={draft.price_max} onChange={e => setDraft(d => ({ ...d, price_max: e.target.value }))} onFocus={focusAccent} onBlur={blurAccent} />
          </div>
        </div>

        {(chips.length > 0 || sort !== 'recent') && (
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '0.4rem', marginTop: '0.75rem' }}>
            {chips.map(c => (
              <button key={c.key} onClick={() => removeChip(c.key)} aria-label={`Retirer le filtre ${c.label}`}
                style={{
                  display: 'inline-flex', alignItems: 'center', gap: '0.35rem', padding: '0.3rem 0.6rem', minHeight: '2rem',
                  fontSize: '0.7rem', background: 'rgba(46,221,14,0.08)', border: '1px solid rgba(46,221,14,0.25)',
                  color: 'var(--accent)', cursor: 'pointer',
                }}>
                {c.label} <X size={11} />
              </button>
            ))}
            <button onClick={resetFilters}
              style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', padding: '0.3rem 0.6rem', minHeight: '2rem', fontSize: '0.7rem', background: 'none', border: 'none', color: 'var(--dim)', cursor: 'pointer', textDecoration: 'underline' }}>
              <RotateCcw size={11} /> Réinitialiser
            </button>
          </div>
        )}
      </div>

      {/* ── Results ─────────────────────────────────────────── */}
      {!loading && products?.data.length === 0 ? (
        <div style={{ border: '1px solid var(--border)', background: 'var(--surface)', padding: '2.5rem 1rem', textAlign: 'center' }}>
          <p style={{ fontSize: '0.85rem', color: 'var(--dim)' }}>
            {activeCount ? 'Aucun produit ne correspond à ces filtres.' : 'Aucun produit pour le moment.'}
          </p>
          {activeCount > 0 && (
            <button onClick={resetFilters} className="btn-outline" style={{ marginTop: '1rem', fontSize: '0.62rem', padding: '0.7rem 1.2rem' }}>
              <RotateCcw size={13} /> Réinitialiser les filtres
            </button>
          )}
        </div>
      ) : (
        <>
          {/* Phones: cards */}
          <div className="md:hidden flex flex-col" style={{ gap: '1px', border: '1px solid var(--border)', background: 'var(--border)' }}>
            {loading ? Array.from({ length: 4 }).map((_, i) => (
              <div key={i} style={{ background: 'var(--surface)', padding: '0.9rem', display: 'flex', gap: '0.75rem' }}>
                <div style={{ width: '3.5rem', height: '3.5rem', background: 'var(--border)' }} />
                <div style={{ flex: 1 }}>
                  <div style={{ height: '0.8rem', width: '70%', background: 'var(--border)', marginBottom: '0.5rem' }} />
                  <div style={{ height: '0.7rem', width: '40%', background: 'var(--border)' }} />
                </div>
              </div>
            )) : products?.data.map(p => (
              <div key={p.id} style={{ background: 'var(--surface)', padding: '0.9rem', display: 'flex', gap: '0.75rem', alignItems: 'flex-start' }}>
                {thumb(p, '3.5rem')}
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', flexWrap: 'wrap' }}>
                    {p.is_electric && <Zap size={12} color="var(--accent)" aria-label="Électrique" />}
                    {p.is_featured && <Star size={12} color="#fbbf24" aria-label="En vedette" />}
                    <span style={{ fontWeight: 600, color: 'var(--text)', fontSize: '0.85rem', wordBreak: 'break-word' }}>{p.name}</span>
                    <PendingBadge show={p._pending} />
                  </div>
                  <p style={{ fontSize: '0.72rem', color: 'var(--dim)', marginTop: '0.15rem' }}>
                    {[p.brand, p.category?.name].filter(Boolean).join(' · ') || '—'}
                  </p>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap', marginTop: '0.45rem' }}>
                    <span style={{ fontWeight: 700, color: 'var(--accent)', fontSize: '0.85rem' }}>{formatPrice(p.price)}</span>
                    <span style={{ fontSize: '0.72rem', color: stockColor(p.stock) }}>Stock : {p.stock}</span>
                    {statusPill(p)}
                  </div>
                </div>
                {actions(p)}
              </div>
            ))}
          </div>

          {/* Tablets & computers: table */}
          <div className="hidden md:block" style={{ border: '1px solid var(--border)', overflowX: 'auto' }}>
            <table style={{ width: '100%', fontSize: '0.85rem', borderCollapse: 'collapse' }}>
              <thead>
                <tr style={{ background: 'var(--surface)', borderBottom: '1px solid var(--border)' }}>
                  {['Produit', 'Catégorie', 'Prix', 'Stock', 'Statut', ''].map(h => (
                    <th key={h} style={{ textAlign: 'left', padding: '0.85rem 1.1rem', fontSize: '0.65rem', letterSpacing: '0.08em', textTransform: 'uppercase', color: 'var(--dim)' }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  Array.from({ length: 5 }).map((_, i) => (
                    <tr key={i} style={{ borderBottom: '1px solid var(--border)' }}>
                      {Array.from({ length: 6 }).map((_, j) => (
                        <td key={j} style={{ padding: '0.85rem 1.1rem' }}>
                          <div style={{ height: '0.7rem', width: j === 0 ? '70%' : '50%', background: 'var(--border)' }} />
                        </td>
                      ))}
                    </tr>
                  ))
                ) : products?.data.map(p => (
                  <tr key={p.id} style={{ background: 'var(--surface)', borderBottom: '1px solid var(--border)' }}>
                    <td style={{ padding: '0.7rem 1.1rem' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.7rem' }}>
                        {thumb(p, '2.4rem')}
                        <div style={{ minWidth: 0 }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap' }}>
                            {p.is_electric && <Zap size={12} color="var(--accent)" aria-label="Électrique" />}
                            {p.is_featured && <Star size={12} color="#fbbf24" aria-label="En vedette" />}
                            <span style={{ fontWeight: 600, color: 'var(--text)' }}>{p.name}</span>
                            <PendingBadge show={p._pending} />
                          </div>
                          {p.brand && <p style={{ fontSize: '0.72rem', color: 'var(--dim)', marginTop: '0.15rem' }}>{p.brand}{p.model ? ` · ${p.model}` : ''}</p>}
                        </div>
                      </div>
                    </td>
                    <td style={{ padding: '0.7rem 1.1rem', fontSize: '0.78rem', color: 'var(--dim)' }}>{p.category?.name ?? '—'}</td>
                    <td style={{ padding: '0.7rem 1.1rem', whiteSpace: 'nowrap' }}>
                      <span style={{ fontWeight: 600, color: 'var(--accent)' }}>{formatPrice(p.price)}</span>
                    </td>
                    <td style={{ padding: '0.7rem 1.1rem', fontSize: '0.78rem', color: stockColor(p.stock), fontWeight: p.stock <= LOW_STOCK_THRESHOLD ? 700 : 400 }}>{p.stock}</td>
                    <td style={{ padding: '0.7rem 1.1rem' }}>{statusPill(p)}</td>
                    <td style={{ padding: '0.7rem 1.1rem' }}>{actions(p)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      {products && (
        <Pagination page={products.current_page} lastPage={products.last_page} onChange={p => updateParams({ page: p > 1 ? String(p) : '' }, false)} />
      )}

      {/* Modal */}
      {showModal && (
        <div className="admin-modal-overlay" style={{ position: 'fixed', inset: 0, zIndex: 50, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1rem', background: 'rgba(0,0,0,0.8)' }}>
          <div className="admin-modal" style={{ width: '100%', maxWidth: '42rem', maxHeight: '90vh', overflowY: 'auto', background: 'var(--surface)', border: '1px solid var(--border)' }}>
            <div style={{
              display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '1.1rem 1.5rem',
              position: 'sticky', top: 0, zIndex: 10, background: 'var(--surface)', borderBottom: '1px solid var(--border)',
            }}>
              <h3 style={{ fontSize: '1rem', fontWeight: 600, color: 'var(--text)' }}>
                {editing ? 'Modifier le produit' : 'Nouveau produit'}
              </h3>
              <button aria-label="Fermer" className="icon-btn" onClick={() => setShowModal(false)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--dim)' }}>
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleSave} style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              {error && (
                <div role="alert" style={{ background: 'rgba(248,113,113,0.08)', border: '1px solid rgba(248,113,113,0.3)', padding: '0.7rem 0.9rem', fontSize: '0.78rem', color: '#f87171' }}>
                  {error}
                </div>
              )}
              <div className="grid grid-cols-1 sm:grid-cols-2" style={{ gap: '1rem' }}>
                <div className="sm:col-span-2">
                  <label style={labelStyle}>Nom *</label>
                  <input required style={inputStyle} value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
                    onFocus={focusAccent} onBlur={blurAccent} />
                </div>
                <div>
                  <label style={labelStyle}>Catégorie *</label>
                  <select required style={selectStyle} value={form.category_id} onChange={e => setForm(f => ({ ...f, category_id: e.target.value }))}>
                    <option value="">Choisir...</option>
                    {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </select>
                </div>
                <div>
                  <label style={labelStyle}>Marque</label>
                  <input style={inputStyle} value={form.brand} onChange={e => setForm(f => ({ ...f, brand: e.target.value }))}
                    onFocus={focusAccent} onBlur={blurAccent} />
                </div>
                <div>
                  <label style={labelStyle}>Prix (MAD) *</label>
                  <input required type="number" inputMode="decimal" min={0} step="any" style={inputStyle} value={form.price} onChange={e => setForm(f => ({ ...f, price: e.target.value }))}
                    onFocus={focusAccent} onBlur={blurAccent} />
                </div>
                <div>
                  <label style={labelStyle}>Prix barré (MAD)</label>
                  <input type="number" inputMode="decimal" min={0} step="any" style={inputStyle} value={form.original_price} onChange={e => setForm(f => ({ ...f, original_price: e.target.value }))}
                    onFocus={focusAccent} onBlur={blurAccent} />
                </div>
                <div>
                  <label style={labelStyle}>Modèle</label>
                  <input style={inputStyle} value={form.model} onChange={e => setForm(f => ({ ...f, model: e.target.value }))}
                    onFocus={focusAccent} onBlur={blurAccent} />
                </div>
                <div>
                  <label style={labelStyle}>Année</label>
                  <input type="number" inputMode="numeric" min={1990} max={2030} style={inputStyle} value={form.year} onChange={e => setForm(f => ({ ...f, year: e.target.value }))}
                    onFocus={focusAccent} onBlur={blurAccent} />
                </div>
                <div>
                  <label style={labelStyle}>Stock</label>
                  <input type="number" inputMode="numeric" min={0} style={inputStyle} value={form.stock} onChange={e => setForm(f => ({ ...f, stock: e.target.value }))}
                    onFocus={focusAccent} onBlur={blurAccent} />
                </div>
                <div className="sm:col-span-2">
                  <label style={labelStyle}>Description</label>
                  <textarea rows={3} style={{ ...inputStyle, resize: 'vertical' }} value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))}
                    onFocus={focusAccent} onBlur={blurAccent} />
                </div>
                <div className="sm:col-span-2">
                  <label style={labelStyle}>Image principale</label>
                  <label style={{
                    display: 'flex', alignItems: 'center', gap: '0.5rem', padding: '0.6rem 0.8rem', cursor: 'pointer', minHeight: '2.5rem',
                    fontSize: '0.78rem', background: 'var(--deep)', border: '1px dashed var(--border)', color: 'var(--dim)',
                  }}>
                    <Upload size={13} />
                    <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{imageFile ? imageFile.name : 'Choisir une image...'}</span>
                    <input type="file" accept="image/jpeg,image/png,image/webp" style={{ display: 'none' }} onChange={async e => {
                      const input = e.currentTarget;
                      const [file] = await prepareImages(Array.from(input.files ?? []).slice(0, 1));
                      if (file) setImageFile(file);
                      input.value = '';
                    }} />
                  </label>
                </div>

                <div className="sm:col-span-2">
                  <label style={labelStyle}>Galerie d'images</label>

                  {(galleryImages.length > 0 || newGalleryFiles.length > 0) && (
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.6rem', marginBottom: '0.75rem' }}>
                      {galleryImages.map(img => (
                        <div key={img.path} style={{ position: 'relative', width: '4.5rem', height: '4.5rem', border: '1px solid var(--border)' }}>
                          <img src={img.url} alt="" style={{ width: '100%', height: '100%', objectFit: 'contain' }} />
                          <button
                            type="button"
                            aria-label="Retirer l'image"
                            onClick={() => removeExistingImage(img.path)}
                            style={{
                              position: 'absolute', top: '-0.5rem', right: '-0.5rem', width: '1.5rem', height: '1.5rem',
                              display: 'flex', alignItems: 'center', justifyContent: 'center',
                              background: 'var(--deep)', border: '1px solid var(--border)', color: '#f87171', cursor: 'pointer', padding: 0,
                            }}
                          >
                            <X size={12} />
                          </button>
                        </div>
                      ))}
                      {newGalleryFiles.map((file, i) => (
                        <div key={i} style={{ position: 'relative', width: '4.5rem', height: '4.5rem', border: '1px solid var(--accent)' }}>
                          <img src={URL.createObjectURL(file)} alt="" style={{ width: '100%', height: '100%', objectFit: 'contain' }} />
                          <button
                            type="button"
                            aria-label="Retirer l'image"
                            onClick={() => removeNewGalleryFile(i)}
                            style={{
                              position: 'absolute', top: '-0.5rem', right: '-0.5rem', width: '1.5rem', height: '1.5rem',
                              display: 'flex', alignItems: 'center', justifyContent: 'center',
                              background: 'var(--deep)', border: '1px solid var(--border)', color: '#f87171', cursor: 'pointer', padding: 0,
                            }}
                          >
                            <X size={12} />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}

                  <label style={{
                    display: 'flex', alignItems: 'center', gap: '0.5rem', padding: '0.6rem 0.8rem', cursor: 'pointer', minHeight: '2.5rem',
                    fontSize: '0.78rem', background: 'var(--deep)', border: '1px dashed var(--border)', color: 'var(--dim)',
                  }}>
                    <Upload size={13} />
                    Ajouter des images...
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      multiple
                      style={{ display: 'none' }}
                      onChange={async e => {
                        const input = e.currentTarget;
                        const files = await prepareImages(Array.from(input.files ?? []));
                        setNewGalleryFiles(prev => [...prev, ...files]);
                        input.value = '';
                      }}
                    />
                  </label>
                </div>

                <div className="sm:col-span-2">
                  <label style={labelStyle}>Spécifications techniques</label>

                  {specs.length > 0 && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', marginBottom: '0.75rem' }}>
                      {specs.map((row, i) => (
                        <div key={i} style={{ display: 'flex', gap: '0.5rem' }}>
                          <input
                            placeholder="Ex: Puissance"
                            style={{ ...inputStyle, flex: 1, minWidth: 0 }}
                            value={row.key}
                            onChange={e => updateSpec(i, 'key', e.target.value)}
                            onFocus={focusAccent} onBlur={blurAccent}
                          />
                          <input
                            placeholder="Ex: 3000W"
                            style={{ ...inputStyle, flex: 1, minWidth: 0 }}
                            value={row.value}
                            onChange={e => updateSpec(i, 'value', e.target.value)}
                            onFocus={focusAccent} onBlur={blurAccent}
                          />
                          <button
                            type="button"
                            aria-label="Retirer la spécification"
                            onClick={() => removeSpec(i)}
                            style={{
                              flexShrink: 0, width: '2.5rem', display: 'flex', alignItems: 'center', justifyContent: 'center',
                              background: 'var(--deep)', border: '1px solid var(--border)', color: '#f87171', cursor: 'pointer',
                            }}
                          >
                            <X size={13} />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={addSpec}
                    style={{
                      display: 'flex', alignItems: 'center', gap: '0.4rem', padding: '0.55rem 0.8rem', cursor: 'pointer', minHeight: '2.5rem',
                      fontSize: '0.75rem', background: 'none', border: '1px dashed var(--border)', color: 'var(--dim)', width: '100%', justifyContent: 'center',
                    }}
                  >
                    <Plus size={13} /> Ajouter une spécification
                  </button>
                </div>

                <div className="sm:col-span-2" style={{ display: 'flex', flexWrap: 'wrap', gap: '1.25rem' }}>
                  {[
                    { key: 'is_electric', label: 'Électrique' },
                    { key: 'is_featured', label: 'En vedette' },
                    { key: 'is_available', label: 'Disponible' },
                  ].map(({ key, label }) => (
                    <label key={key} style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer', minHeight: '2rem' }}>
                      <input
                        type="checkbox"
                        checked={form[key as keyof typeof form] as boolean}
                        onChange={e => setForm(f => ({ ...f, [key]: e.target.checked }))}
                        style={{ accentColor: 'var(--accent)', width: '1.05rem', height: '1.05rem' }}
                      />
                      <span style={{ fontSize: '0.8rem', color: 'var(--text)' }}>{label}</span>
                    </label>
                  ))}
                </div>
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', paddingTop: '0.5rem', flexWrap: 'wrap' }}>
                <button type="button" onClick={() => setShowModal(false)} className="btn-outline" style={{ fontSize: '0.65rem' }}>Annuler</button>
                <button type="submit" disabled={saving || optimizing > 0} className="btn-primary" style={{ fontSize: '0.65rem', opacity: saving || optimizing > 0 ? 0.6 : 1 }}>
                  {optimizing > 0 ? 'Optimisation des photos...' : saving ? 'Enregistrement...' : 'Enregistrer'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
