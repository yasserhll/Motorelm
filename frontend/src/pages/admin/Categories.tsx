import { useEffect, useState, useCallback } from 'react';
import { Plus, Pencil, Trash2, X, Upload } from 'lucide-react';
import { adminApi } from '../../lib/api';
import { useDataRefresh } from '../../hooks/useDataRefresh';
import PendingBadge from '../../components/admin/PendingBadge';
import { compressImages, MAX_UPLOAD_BYTES } from '../../lib/imageCompress';
import { reportError } from '../../lib/errorReporter';
import type { Category } from '../../types';
import { confirmDialog, notify, showError } from '../../lib/dialog';

const TYPE_LABELS: Record<string, string> = {
  electric_motor: 'Moto Électrique',
  regular_motor: 'Moto Classique',
  electric_scooter: 'Trottinette Électrique',
  accessory: 'Accessoire',
  spare_part: 'Pièce Détachée',
};

const emptyForm = { name: '', description: '', type: 'electric_motor', is_active: true, order: '0' };

function apiError(err: unknown): string {
  const data = (err as { response?: { data?: { message?: string; errors?: Record<string, string[]> } } })?.response?.data;
  if (data?.errors) return Object.values(data.errors).flat().join(' ');
  return data?.message ?? "L'opération a échoué. Réessayez.";
}

const inputStyle: React.CSSProperties = {
  background: 'var(--deep)', border: '1px solid var(--border)', color: 'var(--text)',
  outline: 'none', padding: '0.6rem 0.8rem', fontSize: '0.8rem', width: '100%', minHeight: '2.5rem', transition: 'border-color 0.2s ease',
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

export default function AdminCategories() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState<Category | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [removeImage, setRemoveImage] = useState(false);
  // Preview of the newly chosen file (object URL released when it changes)
  const [preview, setPreview] = useState<string | null>(null);
  useEffect(() => {
    if (!imageFile) { setPreview(null); return; }
    const u = URL.createObjectURL(imageFile);
    setPreview(u);
    return () => URL.revokeObjectURL(u);
  }, [imageFile]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  // Photos are resized/compressed right away (phone photos are 3–8 MB, the API accepts 2 MB max)
  const [optimizing, setOptimizing] = useState(0);
  const prepareImages = async (files: File[]): Promise<File[]> => {
    if (!files.length) return [];
    setOptimizing(n => n + 1);
    try {
      let out: File[];
      try {
        out = await compressImages(files);
      } catch (e) {
        reportError('image', `Préparation de l'image impossible : ${(e as Error)?.message ?? e}`, { detail: files.map(f => `${f.name} ${f.type} ${f.size}o`).join(', ') });
        setError("Cette image n'a pas pu être lue. Essayez une photo JPG ou PNG.");
        return [];
      }
      const tooBig = out.filter(f => f.size > MAX_UPLOAD_BYTES);
      if (tooBig.length) {
        setError(`Image trop lourde même après optimisation (max 2 Mo) : ${tooBig.map(f => f.name).join(', ')}`);
      }
      return out.filter(f => f.size <= MAX_UPLOAD_BYTES);
    } finally {
      setOptimizing(n => n - 1);
    }
  };

  const fetch = useCallback((silent?: boolean) => {
    if (!silent) setLoading(true);
    adminApi.getCategories().then(r => setCategories(r.data)).catch(() => {}).finally(() => setLoading(false));
  }, []);

  useEffect(() => { fetch(); }, [fetch]);
  useDataRefresh(fetch);

  const openCreate = () => { setEditing(null); setForm(emptyForm); setImageFile(null); setRemoveImage(false); setError(''); setShowModal(true); };
  const openEdit = (c: Category) => {
    setEditing(c);
    setForm({ name: c.name, description: c.description ?? '', type: c.type, is_active: c.is_active, order: String(c.order) });
    setImageFile(null);
    setRemoveImage(false);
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
    else if (removeImage && editing) fd.append('remove_image', '1');
    try {
      if (editing) await adminApi.updateCategory(editing.id, fd);
      else await adminApi.createCategory(fd);
      setShowModal(false);
      fetch(true);
    } catch (err) { setError(apiError(err)); } finally { setSaving(false); }
  };

  const handleDelete = async (id: number) => {
    const cat = categories.find(c => c.id === id);
    const ok = await confirmDialog({
      title: 'Supprimer cette catégorie ?',
      message: cat ? `La catégorie « ${cat.name} » sera définitivement supprimée.` : 'Cette catégorie sera définitivement supprimée.',
      detail: cat?.products_count ? `Elle contient ${cat.products_count} produit(s) : la suppression peut être refusée tant qu'ils y sont rattachés.` : 'Cette action est irréversible.',
    });
    if (!ok) return;
    if (editing?.id === id) setShowModal(false);
    try {
      await adminApi.deleteCategory(id);
      notify('Catégorie supprimée.');
    } catch (err) {
      void showError(apiError(err), 'Suppression impossible');
    }
    fetch(true);
  };

  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1.75rem', flexWrap: 'wrap', gap: '1rem' }}>
        <h1 className="display-lg" style={{ color: 'var(--text)' }}>Catégories</h1>
        <button onClick={openCreate} className="btn-primary"><Plus size={14} /> Ajouter</button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3" style={{ gap: '1px' }}>
        {loading ? (
          Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="card" style={{ padding: '1.25rem' }}>
              <div style={{ height: '0.9rem', width: '60%', background: 'var(--border)', marginBottom: '0.5rem' }} />
              <div style={{ height: '0.7rem', width: '40%', background: 'var(--border)' }} />
            </div>
          ))
        ) : categories.map(cat => (
          <div key={cat.id} className="card" style={{ padding: '1.25rem' }}>
            {cat.image_url && (
              <img src={cat.image_url} alt="" loading="lazy"
                style={{ width: '100%', height: '7.5rem', objectFit: 'cover', display: 'block', marginBottom: '0.9rem', background: 'var(--deep)', border: '1px solid var(--border)' }} />
            )}
            <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '0.5rem' }}>
              <div style={{ minWidth: 0 }}>
                <h3 style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--text)', display: 'flex', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap' }}>{cat.name} <PendingBadge show={cat._pending} /></h3>
                <span style={{
                  fontSize: '0.62rem', padding: '0.2rem 0.5rem', marginTop: '0.35rem', display: 'inline-block',
                  background: 'rgba(46,221,14,0.1)', color: 'var(--accent)',
                }}>
                  {TYPE_LABELS[cat.type]}
                </span>
              </div>
              <div style={{ display: 'flex', gap: '0.25rem' }}>
                <button aria-label={`Modifier ${cat.name}`} onClick={() => openEdit(cat)} className="icon-btn" style={{ padding: '0.35rem', background: 'none', border: 'none', cursor: 'pointer', color: 'var(--dim)' }}
                  onMouseEnter={e => ((e.currentTarget as HTMLElement).style.color = 'var(--accent)')}
                  onMouseLeave={e => ((e.currentTarget as HTMLElement).style.color = 'var(--dim)')}><Pencil size={14} /></button>
                <button aria-label={`Supprimer ${cat.name}`} onClick={() => handleDelete(cat.id)} className="icon-btn" style={{ padding: '0.35rem', background: 'none', border: 'none', cursor: 'pointer', color: 'var(--dim)' }}
                  onMouseEnter={e => ((e.currentTarget as HTMLElement).style.color = '#f87171')}
                  onMouseLeave={e => ((e.currentTarget as HTMLElement).style.color = 'var(--dim)')}><Trash2 size={14} /></button>
              </div>
            </div>
            {cat.description && <p style={{ fontSize: '0.78rem', color: 'var(--dim)', marginTop: '0.6rem' }} className="line-clamp-2">{cat.description}</p>}
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginTop: '0.85rem', fontSize: '0.7rem' }}>
              <span style={{ color: 'var(--muted)' }}>{cat.products_count ?? 0} produit(s)</span>
              <span style={{ color: cat.is_active ? 'var(--accent)' : 'var(--muted)' }}>{cat.is_active ? 'Active' : 'Inactive'}</span>
            </div>
          </div>
        ))}
      </div>

      {showModal && (
        <div className="admin-modal-overlay" style={{ position: 'fixed', inset: 0, zIndex: 50, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1rem', background: 'rgba(0,0,0,0.8)' }}>
          <div className="admin-modal" style={{ maxHeight: '90vh', overflowY: 'auto', width: '100%', maxWidth: '28rem', background: 'var(--surface)', border: '1px solid var(--border)' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '1.1rem 1.5rem', borderBottom: '1px solid var(--border)' }}>
              <h3 style={{ fontSize: '1rem', fontWeight: 600, color: 'var(--text)' }}>{editing ? 'Modifier' : 'Nouvelle catégorie'}</h3>
              <button aria-label="Fermer" className="icon-btn" onClick={() => setShowModal(false)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--dim)' }}><X size={18} /></button>
            </div>
            <form onSubmit={handleSave} style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              {error && (
                <div role="alert" style={{ background: 'rgba(248,113,113,0.08)', border: '1px solid rgba(248,113,113,0.3)', padding: '0.7rem 0.9rem', fontSize: '0.78rem', color: '#f87171' }}>
                  {error}
                </div>
              )}
              <div>
                <label style={labelStyle}>Nom *</label>
                <input required style={inputStyle} value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
                  onFocus={focusAccent} onBlur={blurAccent} />
              </div>
              <div>
                <label style={labelStyle}>Type *</label>
                <select required style={{ ...inputStyle, cursor: 'pointer' }} value={form.type} onChange={e => setForm(f => ({ ...f, type: e.target.value }))}>
                  {Object.entries(TYPE_LABELS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                </select>
              </div>
              <div>
                <label style={labelStyle}>Description</label>
                <textarea rows={3} style={{ ...inputStyle, resize: 'vertical' }} value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))}
                  onFocus={focusAccent} onBlur={blurAccent} />
              </div>
              <div>
                <label style={labelStyle}>Image</label>
                {(preview || (editing?.image_url && !removeImage)) && (
                  <div style={{ position: 'relative', marginBottom: '0.5rem' }}>
                    <img src={preview ?? editing?.image_url ?? ''} alt="Aperçu"
                      style={{ width: '100%', height: '9rem', objectFit: 'cover', display: 'block', background: 'var(--deep)', border: '1px solid var(--border)' }} />
                    <button type="button"
                      onClick={() => { if (imageFile) setImageFile(null); else setRemoveImage(true); }}
                      style={{ position: 'absolute', top: '0.4rem', right: '0.4rem', display: 'inline-flex', alignItems: 'center', gap: '0.3rem', padding: '0.3rem 0.55rem', fontSize: '0.7rem', background: 'rgba(5,6,5,0.85)', color: '#f87171', border: '1px solid rgba(248,113,113,0.4)', cursor: 'pointer' }}>
                      <X size={12} /> {imageFile ? 'Annuler' : "Retirer l'image"}
                    </button>
                  </div>
                )}
                {removeImage && !imageFile && (
                  <p style={{ fontSize: '0.72rem', color: 'var(--muted)', marginBottom: '0.5rem' }}>
                    L'image sera retirée à l'enregistrement.{' '}
                    <button type="button" onClick={() => setRemoveImage(false)} style={{ background: 'none', border: 'none', padding: 0, color: 'var(--accent)', cursor: 'pointer', textDecoration: 'underline', fontSize: '0.72rem' }}>Garder</button>
                  </p>
                )}
                <label style={{
                  display: 'flex', alignItems: 'center', gap: '0.5rem', padding: '0.6rem 0.8rem', cursor: 'pointer',
                  fontSize: '0.78rem', background: 'var(--deep)', border: '1px dashed var(--border)', color: 'var(--dim)',
                }}>
                  <Upload size={13} />
                  {optimizing ? 'Optimisation de l\'image…' : imageFile ? imageFile.name : editing?.image_url && !removeImage ? 'Remplacer l\'image...' : 'Choisir une image...'}
                  <input type="file" accept="image/jpeg,image/png,image/webp" style={{ display: 'none' }} onChange={async e => {
                    const input = e.currentTarget;
                    const [file] = await prepareImages(Array.from(input.files ?? []).slice(0, 1));
                    if (file) { setImageFile(file); setRemoveImage(false); }
                    input.value = '';
                  }} />
                </label>
              </div>
              <div>
                <label style={labelStyle}>Ordre d'affichage</label>
                <input type="number" inputMode="numeric" min={0} max={999} style={inputStyle} value={form.order}
                  onChange={e => setForm(f => ({ ...f, order: e.target.value }))} onFocus={focusAccent} onBlur={blurAccent} />
                <p style={{ fontSize: '0.7rem', color: 'var(--muted)', marginTop: '0.3rem' }}>Plus petit = affiché en premier sur le site.</p>
              </div>
              <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer' }}>
                <input type="checkbox" checked={form.is_active} onChange={e => setForm(f => ({ ...f, is_active: e.target.checked }))} style={{ accentColor: 'var(--accent)' }} />
                <span style={{ fontSize: '0.78rem', color: 'var(--text)' }}>Catégorie active</span>
              </label>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', paddingTop: '0.5rem', flexWrap: 'wrap' }}>
                <button type="button" onClick={() => setShowModal(false)} className="btn-outline" style={{ fontSize: '0.65rem' }}>Annuler</button>
                <button type="submit" disabled={saving || optimizing > 0} className="btn-primary" style={{ fontSize: '0.65rem', opacity: saving || optimizing > 0 ? 0.6 : 1 }}>{optimizing > 0 ? 'Optimisation des photos...' : saving ? 'Enregistrement...' : 'Enregistrer'}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
