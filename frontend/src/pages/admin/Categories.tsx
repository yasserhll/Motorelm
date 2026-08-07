import { useEffect, useState, useCallback } from 'react';
import { Plus, Pencil, Trash2, X, Upload } from 'lucide-react';
import { adminApi } from '../../lib/api';
import type { Category } from '../../types';

const TYPE_LABELS: Record<string, string> = {
  electric_motor: 'Moto Électrique',
  regular_motor: 'Moto Classique',
  electric_scooter: 'Trottinette Électrique',
  accessory: 'Accessoire',
  spare_part: 'Pièce Détachée',
};

const emptyForm = { name: '', description: '', type: 'electric_motor', is_active: true, order: '0' };

const inputStyle: React.CSSProperties = {
  background: 'var(--deep)', border: '1px solid var(--border)', color: 'var(--text)',
  outline: 'none', padding: '0.6rem 0.8rem', fontSize: '0.8rem', width: '100%', transition: 'border-color 0.2s ease',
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
  const [saving, setSaving] = useState(false);

  const fetch = useCallback((silent?: boolean) => {
    if (!silent) setLoading(true);
    adminApi.getCategories().then(r => setCategories(r.data)).finally(() => setLoading(false));
  }, []);

  useEffect(() => { fetch(); }, [fetch]);

  const openCreate = () => { setEditing(null); setForm(emptyForm); setImageFile(null); setShowModal(true); };
  const openEdit = (c: Category) => {
    setEditing(c);
    setForm({ name: c.name, description: c.description ?? '', type: c.type, is_active: c.is_active, order: String(c.order) });
    setImageFile(null);
    setShowModal(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    const fd = new FormData();
    Object.entries(form).forEach(([k, v]) => fd.append(k, typeof v === 'boolean' ? (v ? '1' : '0') : String(v)));
    if (imageFile) fd.append('image', imageFile);
    try {
      if (editing) await adminApi.updateCategory(editing.id, fd);
      else await adminApi.createCategory(fd);
      setShowModal(false);
      fetch(true);
    } catch { /* */ } finally { setSaving(false); }
  };

  const handleDelete = async (id: number) => {
    if (!confirm('Supprimer cette catégorie ?')) return;
    await adminApi.deleteCategory(id);
    fetch(true);
  };

  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1.75rem' }}>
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
            <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between' }}>
              <div>
                <h3 style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--text)' }}>{cat.name}</h3>
                <span style={{
                  fontSize: '0.62rem', padding: '0.2rem 0.5rem', marginTop: '0.35rem', display: 'inline-block',
                  background: 'rgba(46,221,14,0.1)', color: 'var(--accent)',
                }}>
                  {TYPE_LABELS[cat.type]}
                </span>
              </div>
              <div style={{ display: 'flex', gap: '0.25rem' }}>
                <button onClick={() => openEdit(cat)} style={{ padding: '0.35rem', background: 'none', border: 'none', cursor: 'pointer', color: 'var(--dim)' }}
                  onMouseEnter={e => ((e.currentTarget as HTMLElement).style.color = 'var(--accent)')}
                  onMouseLeave={e => ((e.currentTarget as HTMLElement).style.color = 'var(--dim)')}><Pencil size={13} /></button>
                <button onClick={() => handleDelete(cat.id)} style={{ padding: '0.35rem', background: 'none', border: 'none', cursor: 'pointer', color: 'var(--dim)' }}
                  onMouseEnter={e => ((e.currentTarget as HTMLElement).style.color = '#f87171')}
                  onMouseLeave={e => ((e.currentTarget as HTMLElement).style.color = 'var(--dim)')}><Trash2 size={13} /></button>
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
        <div style={{ position: 'fixed', inset: 0, zIndex: 50, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1rem', background: 'rgba(0,0,0,0.8)' }}>
          <div style={{ width: '100%', maxWidth: '28rem', background: 'var(--surface)', border: '1px solid var(--border)' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '1.1rem 1.5rem', borderBottom: '1px solid var(--border)' }}>
              <h3 style={{ fontSize: '1rem', fontWeight: 600, color: 'var(--text)' }}>{editing ? 'Modifier' : 'Nouvelle catégorie'}</h3>
              <button onClick={() => setShowModal(false)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--dim)' }}><X size={18} /></button>
            </div>
            <form onSubmit={handleSave} style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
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
                <label style={{
                  display: 'flex', alignItems: 'center', gap: '0.5rem', padding: '0.6rem 0.8rem', cursor: 'pointer',
                  fontSize: '0.78rem', background: 'var(--deep)', border: '1px dashed var(--border)', color: 'var(--dim)',
                }}>
                  <Upload size={13} />
                  {imageFile ? imageFile.name : 'Choisir une image...'}
                  <input type="file" accept="image/*" style={{ display: 'none' }} onChange={e => setImageFile(e.target.files?.[0] ?? null)} />
                </label>
              </div>
              <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer' }}>
                <input type="checkbox" checked={form.is_active} onChange={e => setForm(f => ({ ...f, is_active: e.target.checked }))} style={{ accentColor: 'var(--accent)' }} />
                <span style={{ fontSize: '0.78rem', color: 'var(--text)' }}>Catégorie active</span>
              </label>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', paddingTop: '0.5rem' }}>
                <button type="button" onClick={() => setShowModal(false)} className="btn-outline" style={{ fontSize: '0.65rem' }}>Annuler</button>
                <button type="submit" disabled={saving} className="btn-primary" style={{ fontSize: '0.65rem', opacity: saving ? 0.6 : 1 }}>{saving ? 'Enregistrement...' : 'Enregistrer'}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
