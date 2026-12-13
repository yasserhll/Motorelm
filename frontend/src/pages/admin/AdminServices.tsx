import { useEffect, useState, useCallback } from 'react';
import { Plus, Pencil, Trash2, X } from 'lucide-react';
import { adminApi } from '../../lib/api';
import { useDataRefresh } from '../../hooks/useDataRefresh';
import PendingBadge from '../../components/admin/PendingBadge';
import type { Service } from '../../types';
import { confirmDialog, notify, showError } from '../../lib/dialog';

const emptyForm = { title: '', description: '', icon: '', is_active: true, order: '0' };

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

export default function AdminServices() {
  const [services, setServices] = useState<Service[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState<Service | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const fetch = useCallback((silent?: boolean) => {
    if (!silent) setLoading(true);
    adminApi.getServices().then(r => setServices(r.data)).catch(() => {}).finally(() => setLoading(false));
  }, []);

  useEffect(() => { fetch(); }, [fetch]);
  useDataRefresh(fetch);

  const openCreate = () => { setEditing(null); setForm(emptyForm); setError(''); setShowModal(true); };
  const openEdit = (s: Service) => {
    setEditing(s);
    setForm({ title: s.title, description: s.description, icon: s.icon ?? '', is_active: s.is_active, order: String(s.order) });
    setError('');
    setShowModal(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      if (editing) await adminApi.updateService(editing.id, form);
      else await adminApi.createService(form);
      setShowModal(false);
      fetch(true);
    } catch (err) { setError(apiError(err)); } finally { setSaving(false); }
  };

  const handleDelete = async (id: number) => {
    const ok = await confirmDialog({
      title: 'Supprimer ce service ?',
      message: 'Ce service sera retiré du site et définitivement supprimé.',
      detail: 'Pour le masquer sans le supprimer, désactivez-le plutôt.',
    });
    if (!ok) return;
    try {
      await adminApi.deleteService(id);
      notify('Service supprimé.');
    } catch (err) {
      void showError(apiError(err), 'Suppression impossible');
    }
    fetch(true);
  };

  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1.75rem', flexWrap: 'wrap', gap: '1rem' }}>
        <h1 className="display-lg" style={{ color: 'var(--text)' }}>Services</h1>
        <button onClick={openCreate} className="btn-primary"><Plus size={14} /> Ajouter</button>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '1px' }}>
        {loading ? (
          Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="card" style={{ padding: '1.25rem' }}>
              <div style={{ height: '0.9rem', width: '40%', background: 'var(--border)', marginBottom: '0.5rem' }} />
              <div style={{ height: '0.7rem', background: 'var(--border)' }} />
            </div>
          ))
        ) : services.map(s => (
          <div key={s.id} className="card" style={{ display: 'flex', alignItems: 'flex-start', gap: '1rem', padding: '1.25rem' }}>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap' }}>
                <h3 style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--text)' }}>{s.title}</h3>
                <PendingBadge show={s._pending} />
                {!s.is_active && <span style={{ fontSize: '0.62rem', padding: '0.2rem 0.5rem', background: 'rgba(248,113,113,0.1)', color: '#f87171' }}>Inactif</span>}
              </div>
              <p style={{ fontSize: '0.8rem', color: 'var(--dim)', marginTop: '0.5rem', lineHeight: 1.6 }} className="line-clamp-2">{s.description}</p>
            </div>
            <div style={{ display: 'flex', gap: '0.25rem', flexShrink: 0 }}>
              <button aria-label={`Modifier ${s.title}`} onClick={() => openEdit(s)} className="icon-btn" style={{ padding: '0.35rem', background: 'none', border: 'none', cursor: 'pointer', color: 'var(--dim)' }}
                onMouseEnter={e => ((e.currentTarget as HTMLElement).style.color = 'var(--accent)')}
                onMouseLeave={e => ((e.currentTarget as HTMLElement).style.color = 'var(--dim)')}><Pencil size={14} /></button>
              <button aria-label={`Supprimer ${s.title}`} onClick={() => handleDelete(s.id)} className="icon-btn" style={{ padding: '0.35rem', background: 'none', border: 'none', cursor: 'pointer', color: 'var(--dim)' }}
                onMouseEnter={e => ((e.currentTarget as HTMLElement).style.color = '#f87171')}
                onMouseLeave={e => ((e.currentTarget as HTMLElement).style.color = 'var(--dim)')}><Trash2 size={14} /></button>
            </div>
          </div>
        ))}
      </div>

      {showModal && (
        <div className="admin-modal-overlay" style={{ position: 'fixed', inset: 0, zIndex: 50, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1rem', background: 'rgba(0,0,0,0.8)' }}>
          <div className="admin-modal" style={{ maxHeight: '90vh', overflowY: 'auto', width: '100%', maxWidth: '32rem', background: 'var(--surface)', border: '1px solid var(--border)' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '1.1rem 1.5rem', borderBottom: '1px solid var(--border)' }}>
              <h3 style={{ fontSize: '1rem', fontWeight: 600, color: 'var(--text)' }}>{editing ? 'Modifier' : 'Nouveau service'}</h3>
              <button aria-label="Fermer" className="icon-btn" onClick={() => setShowModal(false)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--dim)' }}><X size={18} /></button>
            </div>
            <form onSubmit={handleSave} style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              {error && (
                <div role="alert" style={{ background: 'rgba(248,113,113,0.08)', border: '1px solid rgba(248,113,113,0.3)', padding: '0.7rem 0.9rem', fontSize: '0.78rem', color: '#f87171' }}>
                  {error}
                </div>
              )}
              <div>
                <label style={labelStyle}>Titre *</label>
                <input required style={inputStyle} value={form.title} onChange={e => setForm(f => ({ ...f, title: e.target.value }))}
                  onFocus={focusAccent} onBlur={blurAccent} />
              </div>
              <div>
                <label style={labelStyle}>Description *</label>
                <textarea required rows={4} style={{ ...inputStyle, resize: 'vertical' }} value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))}
                  onFocus={focusAccent} onBlur={blurAccent} />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2" style={{ gap: '1rem' }}>
                <div>
                  <label style={labelStyle}>Icône</label>
                  <input style={inputStyle} placeholder="Ex: Wrench, Shield..." value={form.icon} onChange={e => setForm(f => ({ ...f, icon: e.target.value }))}
                    onFocus={focusAccent} onBlur={blurAccent} />
                </div>
                <div>
                  <label style={labelStyle}>Ordre</label>
                  <input type="number" style={inputStyle} value={form.order} onChange={e => setForm(f => ({ ...f, order: e.target.value }))}
                    onFocus={focusAccent} onBlur={blurAccent} />
                </div>
              </div>
              <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer' }}>
                <input type="checkbox" checked={form.is_active} onChange={e => setForm(f => ({ ...f, is_active: e.target.checked }))} style={{ accentColor: 'var(--accent)' }} />
                <span style={{ fontSize: '0.78rem', color: 'var(--text)' }}>Service actif</span>
              </label>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', paddingTop: '0.5rem', flexWrap: 'wrap' }}>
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
