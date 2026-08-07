import { useEffect, useState, useCallback } from 'react';
import { Plus, Pencil, Trash2, Zap, Star, X, Upload } from 'lucide-react';
import { adminApi } from '../../lib/api';
import type { Product, Category, PaginatedResponse } from '../../types';

function formatPrice(p: number) {
  return new Intl.NumberFormat('fr-MA', { style: 'currency', currency: 'MAD', maximumFractionDigits: 0 }).format(p);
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
  transition: 'border-color 0.2s ease',
};

const labelStyle: React.CSSProperties = {
  display: 'block', fontSize: '0.62rem', letterSpacing: '0.08em', textTransform: 'uppercase',
  color: 'var(--dim)', marginBottom: '0.4rem',
};

function focusAccent(e: React.FocusEvent<HTMLInputElement | HTMLTextAreaElement>) {
  e.target.style.borderColor = 'var(--accent)';
}
function blurAccent(e: React.FocusEvent<HTMLInputElement | HTMLTextAreaElement>) {
  e.target.style.borderColor = 'var(--border)';
}

export default function AdminProducts() {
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
  const [page, setPage] = useState(1);

  const fetchProducts = useCallback((silent?: boolean) => {
    if (!silent) setLoading(true);
    adminApi.getProducts({ page }).then(r => setProducts(r.data)).finally(() => setLoading(false));
  }, [page]);

  useEffect(() => {
    fetchProducts();
    adminApi.getCategories().then(r => setCategories(r.data)).catch(() => {});
  }, [fetchProducts]);

  const openCreate = () => {
    setEditing(null);
    setForm(emptyForm);
    setImageFile(null);
    setGalleryImages([]);
    setRemovedImages([]);
    setNewGalleryFiles([]);
    setSpecs([]);
    setShowModal(true);
  };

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
    setShowModal(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    const fd = new FormData();
    Object.entries(form).forEach(([k, v]) => fd.append(k, typeof v === 'boolean' ? (v ? '1' : '0') : String(v)));
    if (imageFile) fd.append('image', imageFile);
    newGalleryFiles.forEach(file => fd.append('images[]', file));
    removedImages.forEach(path => fd.append('remove_images[]', path));
    specs
      .filter(s => s.key.trim() && s.value.trim())
      .forEach(s => fd.append(`specifications[${s.key.trim()}]`, s.value.trim()));
    try {
      if (editing) {
        await adminApi.updateProduct(editing.id, fd);
      } else {
        await adminApi.createProduct(fd);
      }
      setShowModal(false);
      fetchProducts(true);
    } catch { /* validation errors handled by api */ }
    finally { setSaving(false); }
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

  const handleDelete = async (id: number) => {
    if (!confirm('Supprimer ce produit ?')) return;
    await adminApi.deleteProduct(id);
    fetchProducts(true);
  };

  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1.75rem' }}>
        <div>
          <h1 className="display-lg" style={{ color: 'var(--text)' }}>Produits</h1>
          <p style={{ fontSize: '0.85rem', color: 'var(--dim)', marginTop: '0.35rem' }}>{products?.total ?? 0} produit(s) au total</p>
        </div>
        <button onClick={openCreate} className="btn-primary">
          <Plus size={14} /> Ajouter
        </button>
      </div>

      <div style={{ border: '1px solid var(--border)', overflowX: 'auto' }}>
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
                <td style={{ padding: '0.85rem 1.1rem' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    {p.is_electric && <Zap size={12} color="var(--accent)" />}
                    {p.is_featured && <Star size={12} color="#fbbf24" />}
                    <span style={{ fontWeight: 600, color: 'var(--text)' }}>{p.name}</span>
                  </div>
                  {p.brand && <p style={{ fontSize: '0.72rem', color: 'var(--dim)', marginTop: '0.2rem' }}>{p.brand}</p>}
                </td>
                <td style={{ padding: '0.85rem 1.1rem', fontSize: '0.78rem', color: 'var(--dim)' }}>{p.category?.name ?? '—'}</td>
                <td style={{ padding: '0.85rem 1.1rem' }}>
                  <span style={{ fontWeight: 600, color: 'var(--accent)' }}>{formatPrice(p.price)}</span>
                </td>
                <td style={{ padding: '0.85rem 1.1rem', fontSize: '0.78rem', color: 'var(--text)' }}>{p.stock}</td>
                <td style={{ padding: '0.85rem 1.1rem' }}>
                  <span style={{
                    fontSize: '0.62rem', fontWeight: 700, padding: '0.25rem 0.55rem',
                    background: p.is_available ? 'rgba(46,221,14,0.1)' : 'rgba(248,113,113,0.1)',
                    color: p.is_available ? 'var(--accent)' : '#f87171',
                  }}>
                    {p.is_available ? 'Disponible' : 'Indisponible'}
                  </span>
                </td>
                <td style={{ padding: '0.85rem 1.1rem' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', justifyContent: 'flex-end' }}>
                    <button onClick={() => openEdit(p)} style={{ padding: '0.35rem', background: 'none', border: 'none', cursor: 'pointer', color: 'var(--dim)' }}
                      onMouseEnter={e => ((e.currentTarget as HTMLElement).style.color = 'var(--accent)')}
                      onMouseLeave={e => ((e.currentTarget as HTMLElement).style.color = 'var(--dim)')}>
                      <Pencil size={13} />
                    </button>
                    <button onClick={() => handleDelete(p.id)} style={{ padding: '0.35rem', background: 'none', border: 'none', cursor: 'pointer', color: 'var(--dim)' }}
                      onMouseEnter={e => ((e.currentTarget as HTMLElement).style.color = '#f87171')}
                      onMouseLeave={e => ((e.currentTarget as HTMLElement).style.color = 'var(--dim)')}>
                      <Trash2 size={13} />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      {products && products.last_page > 1 && (
        <div style={{ display: 'flex', gap: '0.4rem', marginTop: '1.25rem' }}>
          {Array.from({ length: products.last_page }, (_, i) => i + 1).map(p => (
            <button
              key={p}
              onClick={() => setPage(p)}
              style={{
                width: '2rem', height: '2rem', fontSize: '0.75rem', border: '1px solid var(--border)', cursor: 'pointer',
                background: p === page ? 'var(--accent)' : 'var(--surface)',
                color: p === page ? 'var(--deep)' : 'var(--dim)',
              }}
            >
              {p}
            </button>
          ))}
        </div>
      )}

      {/* Modal */}
      {showModal && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 50, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1rem', background: 'rgba(0,0,0,0.8)' }}>
          <div style={{ width: '100%', maxWidth: '42rem', maxHeight: '90vh', overflowY: 'auto', background: 'var(--surface)', border: '1px solid var(--border)' }}>
            <div style={{
              display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '1.1rem 1.5rem',
              position: 'sticky', top: 0, zIndex: 10, background: 'var(--surface)', borderBottom: '1px solid var(--border)',
            }}>
              <h3 style={{ fontSize: '1rem', fontWeight: 600, color: 'var(--text)' }}>
                {editing ? 'Modifier le produit' : 'Nouveau produit'}
              </h3>
              <button onClick={() => setShowModal(false)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--dim)' }}>
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleSave} style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <div className="grid grid-cols-1 sm:grid-cols-2" style={{ gap: '1rem' }}>
                <div className="sm:col-span-2">
                  <label style={labelStyle}>Nom *</label>
                  <input required style={inputStyle} value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
                    onFocus={focusAccent} onBlur={blurAccent} />
                </div>
                <div>
                  <label style={labelStyle}>Catégorie *</label>
                  <select required style={{ ...inputStyle, cursor: 'pointer' }} value={form.category_id} onChange={e => setForm(f => ({ ...f, category_id: e.target.value }))}>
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
                  <input required type="number" style={inputStyle} value={form.price} onChange={e => setForm(f => ({ ...f, price: e.target.value }))}
                    onFocus={focusAccent} onBlur={blurAccent} />
                </div>
                <div>
                  <label style={labelStyle}>Prix barré (MAD)</label>
                  <input type="number" style={inputStyle} value={form.original_price} onChange={e => setForm(f => ({ ...f, original_price: e.target.value }))}
                    onFocus={focusAccent} onBlur={blurAccent} />
                </div>
                <div>
                  <label style={labelStyle}>Modèle</label>
                  <input style={inputStyle} value={form.model} onChange={e => setForm(f => ({ ...f, model: e.target.value }))}
                    onFocus={focusAccent} onBlur={blurAccent} />
                </div>
                <div>
                  <label style={labelStyle}>Année</label>
                  <input type="number" style={inputStyle} value={form.year} onChange={e => setForm(f => ({ ...f, year: e.target.value }))}
                    onFocus={focusAccent} onBlur={blurAccent} />
                </div>
                <div>
                  <label style={labelStyle}>Stock</label>
                  <input type="number" style={inputStyle} value={form.stock} onChange={e => setForm(f => ({ ...f, stock: e.target.value }))}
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
                    display: 'flex', alignItems: 'center', gap: '0.5rem', padding: '0.6rem 0.8rem', cursor: 'pointer',
                    fontSize: '0.78rem', background: 'var(--deep)', border: '1px dashed var(--border)', color: 'var(--dim)',
                  }}>
                    <Upload size={13} />
                    {imageFile ? imageFile.name : 'Choisir une image...'}
                    <input type="file" accept="image/*" style={{ display: 'none' }} onChange={e => setImageFile(e.target.files?.[0] ?? null)} />
                  </label>
                </div>

                <div className="sm:col-span-2">
                  <label style={labelStyle}>Galerie d'images</label>

                  {(galleryImages.length > 0 || newGalleryFiles.length > 0) && (
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.6rem', marginBottom: '0.75rem' }}>
                      {galleryImages.map(img => (
                        <div key={img.path} style={{ position: 'relative', width: '4.5rem', height: '4.5rem', border: '1px solid var(--border)' }}>
                          <img src={img.url} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                          <button
                            type="button"
                            onClick={() => removeExistingImage(img.path)}
                            style={{
                              position: 'absolute', top: '-0.4rem', right: '-0.4rem', width: '1.2rem', height: '1.2rem',
                              display: 'flex', alignItems: 'center', justifyContent: 'center',
                              background: 'var(--deep)', border: '1px solid var(--border)', color: '#f87171', cursor: 'pointer', padding: 0,
                            }}
                          >
                            <X size={11} />
                          </button>
                        </div>
                      ))}
                      {newGalleryFiles.map((file, i) => (
                        <div key={i} style={{ position: 'relative', width: '4.5rem', height: '4.5rem', border: '1px solid var(--accent)' }}>
                          <img src={URL.createObjectURL(file)} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                          <button
                            type="button"
                            onClick={() => removeNewGalleryFile(i)}
                            style={{
                              position: 'absolute', top: '-0.4rem', right: '-0.4rem', width: '1.2rem', height: '1.2rem',
                              display: 'flex', alignItems: 'center', justifyContent: 'center',
                              background: 'var(--deep)', border: '1px solid var(--border)', color: '#f87171', cursor: 'pointer', padding: 0,
                            }}
                          >
                            <X size={11} />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}

                  <label style={{
                    display: 'flex', alignItems: 'center', gap: '0.5rem', padding: '0.6rem 0.8rem', cursor: 'pointer',
                    fontSize: '0.78rem', background: 'var(--deep)', border: '1px dashed var(--border)', color: 'var(--dim)',
                  }}>
                    <Upload size={13} />
                    Ajouter des images...
                    <input
                      type="file"
                      accept="image/*"
                      multiple
                      style={{ display: 'none' }}
                      onChange={e => setNewGalleryFiles(files => [...files, ...Array.from(e.target.files ?? [])])}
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
                            style={{ ...inputStyle, flex: 1 }}
                            value={row.key}
                            onChange={e => updateSpec(i, 'key', e.target.value)}
                            onFocus={focusAccent} onBlur={blurAccent}
                          />
                          <input
                            placeholder="Ex: 3000W"
                            style={{ ...inputStyle, flex: 1 }}
                            value={row.value}
                            onChange={e => updateSpec(i, 'value', e.target.value)}
                            onFocus={focusAccent} onBlur={blurAccent}
                          />
                          <button
                            type="button"
                            onClick={() => removeSpec(i)}
                            style={{
                              flexShrink: 0, width: '2.3rem', display: 'flex', alignItems: 'center', justifyContent: 'center',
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
                      display: 'flex', alignItems: 'center', gap: '0.4rem', padding: '0.55rem 0.8rem', cursor: 'pointer',
                      fontSize: '0.75rem', background: 'none', border: '1px dashed var(--border)', color: 'var(--dim)', width: '100%', justifyContent: 'center',
                    }}
                  >
                    <Plus size={13} /> Ajouter une spécification
                  </button>
                </div>

                <div className="sm:col-span-2" style={{ display: 'flex', flexWrap: 'wrap', gap: '1rem' }}>
                  {[
                    { key: 'is_electric', label: 'Électrique' },
                    { key: 'is_featured', label: 'En vedette' },
                    { key: 'is_available', label: 'Disponible' },
                  ].map(({ key, label }) => (
                    <label key={key} style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer' }}>
                      <input
                        type="checkbox"
                        checked={form[key as keyof typeof form] as boolean}
                        onChange={e => setForm(f => ({ ...f, [key]: e.target.checked }))}
                        style={{ accentColor: 'var(--accent)' }}
                      />
                      <span style={{ fontSize: '0.78rem', color: 'var(--text)' }}>{label}</span>
                    </label>
                  ))}
                </div>
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', paddingTop: '0.5rem' }}>
                <button type="button" onClick={() => setShowModal(false)} className="btn-outline" style={{ fontSize: '0.65rem' }}>Annuler</button>
                <button type="submit" disabled={saving} className="btn-primary" style={{ fontSize: '0.65rem', opacity: saving ? 0.6 : 1 }}>
                  {saving ? 'Enregistrement...' : 'Enregistrer'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
