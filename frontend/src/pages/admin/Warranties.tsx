import { useEffect, useState, useCallback } from 'react';
import { Plus, Pencil, Trash2, Eye, X, Search, ShieldCheck, ShieldX, ShieldOff, RotateCcw } from 'lucide-react';
import { adminApi } from '../../lib/api';
import type { Warranty, Product, PaginatedResponse } from '../../types';

function formatDate(value: string) {
  return new Date(value).toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric' });
}

function formatDateTime(value: string) {
  return new Date(value).toLocaleString('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}

function daysLabel(endDate: string) {
  const diff = Math.ceil((new Date(endDate).setHours(0, 0, 0, 0) - new Date().setHours(0, 0, 0, 0)) / 86400000);
  if (diff > 0) return `${diff} jour(s) restant(s)`;
  if (diff === 0) return "Expire aujourd'hui";
  return `Expirée depuis ${Math.abs(diff)} jour(s)`;
}

function statusMeta(w: Warranty) {
  if (w.status === 'voided') return { label: 'Garantie annulée', bg: 'rgba(248,113,113,0.12)', color: '#f87171', Icon: ShieldOff };
  if (w.status === 'active') return { label: 'Sous garantie', bg: 'rgba(46,221,14,0.1)', color: 'var(--accent)', Icon: ShieldCheck };
  return { label: 'Expirée', bg: 'rgba(251,191,36,0.12)', color: '#fbbf24', Icon: ShieldX };
}

const statusTabs: { key: 'all' | 'active' | 'expired' | 'voided'; label: string }[] = [
  { key: 'all', label: 'Tous' },
  { key: 'active', label: 'Sous garantie' },
  { key: 'expired', label: 'Expirée' },
  { key: 'voided', label: 'Annulée' },
];

const emptyForm = {
  product_id: '',
  client_name: '',
  client_phone: '',
  reference: '',
  chassis_number: '',
  warranty_start_date: '',
  warranty_end_date: '',
  notes: '',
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

export default function AdminWarranties() {
  const [warranties, setWarranties] = useState<PaginatedResponse<Warranty> | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'expired' | 'voided'>('all');
  const [page, setPage] = useState(1);
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState<Warranty | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);
  const [detail, setDetail] = useState<Warranty | null>(null);
  const [voidTarget, setVoidTarget] = useState<Warranty | null>(null);
  const [voidReason, setVoidReason] = useState('');
  const [voiding, setVoiding] = useState(false);

  const fetchWarranties = useCallback((silent?: boolean) => {
    if (!silent) setLoading(true);
    adminApi.getWarranties({
      page,
      search: search || undefined,
      status: statusFilter !== 'all' ? statusFilter : undefined,
    }).then(r => setWarranties(r.data)).finally(() => setLoading(false));
  }, [page, search, statusFilter]);

  useEffect(() => { fetchWarranties(); }, [fetchWarranties]);
  useEffect(() => { setPage(1); }, [search, statusFilter]);
  // Debounce: wait for a pause in typing before hitting the API — avoids a
  // request (and loading-skeleton flash) on every keystroke.
  useEffect(() => {
    const t = setTimeout(() => setSearch(searchInput), 300);
    return () => clearTimeout(t);
  }, [searchInput]);
  useEffect(() => {
    adminApi.getProducts({ per_page: 500 }).then(r => setProducts(r.data.data)).catch(() => {});
  }, []);

  const openCreate = () => {
    setEditing(null);
    setForm(emptyForm);
    setShowModal(true);
  };

  const openEdit = (w: Warranty) => {
    setEditing(w);
    setForm({
      product_id: String(w.product_id),
      client_name: w.client_name,
      client_phone: w.client_phone ?? '',
      reference: w.reference,
      chassis_number: w.chassis_number,
      warranty_start_date: w.warranty_start_date.slice(0, 10),
      warranty_end_date: w.warranty_end_date.slice(0, 10),
      notes: w.notes ?? '',
    });
    setShowModal(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    const payload = {
      product_id: Number(form.product_id),
      client_name: form.client_name,
      client_phone: form.client_phone || null,
      reference: form.reference,
      chassis_number: form.chassis_number,
      warranty_start_date: form.warranty_start_date,
      warranty_end_date: form.warranty_end_date,
      notes: form.notes || null,
    };
    try {
      if (editing) {
        await adminApi.updateWarranty(editing.id, payload);
      } else {
        await adminApi.createWarranty(payload);
      }
      setShowModal(false);
      fetchWarranties(true);
    } catch { /* validation errors handled by api */ }
    finally { setSaving(false); }
  };

  const handleDelete = async (id: number) => {
    if (!confirm('Supprimer cette garantie ?')) return;
    await adminApi.deleteWarranty(id);
    fetchWarranties(true);
  };

  const openVoid = (w: Warranty) => {
    setVoidTarget(w);
    setVoidReason('');
  };

  const handleVoidConfirm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!voidTarget) return;
    setVoiding(true);
    try {
      await adminApi.voidWarranty(voidTarget.id, voidReason);
      setVoidTarget(null);
      setDetail(null);
      fetchWarranties(true);
    } catch { /* validation errors handled by api */ }
    finally { setVoiding(false); }
  };

  const handleRestore = async (id: number) => {
    await adminApi.restoreWarranty(id);
    setDetail(null);
    fetchWarranties(true);
  };

  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1.75rem', flexWrap: 'wrap', gap: '1rem' }}>
        <div>
          <h1 className="display-lg" style={{ color: 'var(--text)' }}>Garanties</h1>
          <p style={{ fontSize: '0.85rem', color: 'var(--dim)', marginTop: '0.35rem' }}>{warranties?.total ?? 0} garantie(s) au total</p>
        </div>
        <button onClick={openCreate} className="btn-primary">
          <Plus size={14} /> Ajouter une garantie
        </button>
      </div>

      {/* Search + status filter */}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem', marginBottom: '1.25rem' }}>
        <div style={{ position: 'relative', flex: '1 1 18rem', minWidth: '16rem' }}>
          <Search size={14} color="var(--dim)" style={{ position: 'absolute', left: '0.8rem', top: '50%', transform: 'translateY(-50%)' }} />
          <input
            placeholder="Rechercher par client, référence ou N° châssis..."
            style={{ ...inputStyle, paddingLeft: '2.2rem' }}
            value={searchInput}
            onChange={e => setSearchInput(e.target.value)}
            onFocus={focusAccent}
            onBlur={blurAccent}
          />
        </div>
        <div style={{ display: 'flex', gap: '0.4rem' }}>
          {statusTabs.map(tab => (
            <button
              key={tab.key}
              onClick={() => setStatusFilter(tab.key)}
              style={{
                padding: '0.55rem 0.9rem', fontSize: '0.72rem', fontWeight: 600, cursor: 'pointer',
                border: '1px solid var(--border)',
                background: statusFilter === tab.key ? 'var(--accent)' : 'var(--surface)',
                color: statusFilter === tab.key ? 'var(--deep)' : 'var(--dim)',
              }}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      <div style={{ border: '1px solid var(--border)', overflowX: 'auto' }}>
        <table style={{ width: '100%', fontSize: '0.85rem', borderCollapse: 'collapse' }}>
          <thead>
            <tr style={{ background: 'var(--surface)', borderBottom: '1px solid var(--border)' }}>
              {['Produit', 'Client', 'Référence', 'N° Châssis', 'Fin de garantie', 'Statut', ''].map(h => (
                <th key={h} style={{ textAlign: 'left', padding: '0.85rem 1.1rem', fontSize: '0.65rem', letterSpacing: '0.08em', textTransform: 'uppercase', color: 'var(--dim)' }}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {loading ? (
              Array.from({ length: 5 }).map((_, i) => (
                <tr key={i} style={{ borderBottom: '1px solid var(--border)' }}>
                  {Array.from({ length: 7 }).map((_, j) => (
                    <td key={j} style={{ padding: '0.85rem 1.1rem' }}>
                      <div style={{ height: '0.7rem', width: j === 0 ? '70%' : '50%', background: 'var(--border)' }} />
                    </td>
                  ))}
                </tr>
              ))
            ) : warranties?.data.length === 0 ? (
              <tr>
                <td colSpan={7} style={{ padding: '2.5rem', textAlign: 'center', fontSize: '0.85rem', color: 'var(--dim)' }}>
                  Aucune garantie trouvée.
                </td>
              </tr>
            ) : warranties?.data.map(w => (
              <tr key={w.id} style={{ background: 'var(--surface)', borderBottom: '1px solid var(--border)' }}>
                <td style={{ padding: '0.85rem 1.1rem' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                    {w.product?.image_url && (
                      <img src={w.product.image_url} alt="" style={{ width: '2rem', height: '2rem', objectFit: 'cover', flexShrink: 0 }} />
                    )}
                    <span style={{ fontWeight: 600, color: 'var(--text)' }}>{w.product?.name ?? '—'}</span>
                  </div>
                </td>
                <td style={{ padding: '0.85rem 1.1rem' }}>
                  <p style={{ fontSize: '0.8rem', color: 'var(--text)' }}>{w.client_name}</p>
                  {w.client_phone && <p style={{ fontSize: '0.72rem', color: 'var(--dim)', marginTop: '0.15rem' }}>{w.client_phone}</p>}
                </td>
                <td style={{ padding: '0.85rem 1.1rem', fontSize: '0.78rem', color: 'var(--dim)' }}>{w.reference}</td>
                <td style={{ padding: '0.85rem 1.1rem', fontSize: '0.78rem', color: 'var(--dim)' }}>{w.chassis_number}</td>
                <td style={{ padding: '0.85rem 1.1rem', fontSize: '0.78rem', color: 'var(--text)' }}>{formatDate(w.warranty_end_date)}</td>
                <td style={{ padding: '0.85rem 1.1rem' }}>
                  {(() => {
                    const { label, bg, color, Icon } = statusMeta(w);
                    return (
                      <span style={{
                        display: 'inline-flex', alignItems: 'center', gap: '0.3rem',
                        fontSize: '0.62rem', fontWeight: 700, padding: '0.25rem 0.55rem',
                        background: bg, color,
                      }}>
                        <Icon size={11} />
                        {label}
                      </span>
                    );
                  })()}
                </td>
                <td style={{ padding: '0.85rem 1.1rem' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', justifyContent: 'flex-end' }}>
                    <button onClick={() => setDetail(w)} style={{ padding: '0.35rem', background: 'none', border: 'none', cursor: 'pointer', color: 'var(--dim)' }}
                      onMouseEnter={e => ((e.currentTarget as HTMLElement).style.color = 'var(--accent)')}
                      onMouseLeave={e => ((e.currentTarget as HTMLElement).style.color = 'var(--dim)')}>
                      <Eye size={13} />
                    </button>
                    <button onClick={() => openEdit(w)} style={{ padding: '0.35rem', background: 'none', border: 'none', cursor: 'pointer', color: 'var(--dim)' }}
                      onMouseEnter={e => ((e.currentTarget as HTMLElement).style.color = 'var(--accent)')}
                      onMouseLeave={e => ((e.currentTarget as HTMLElement).style.color = 'var(--dim)')}>
                      <Pencil size={13} />
                    </button>
                    {w.is_voided ? (
                      <button onClick={() => handleRestore(w.id)} title="Restaurer la garantie" style={{ padding: '0.35rem', background: 'none', border: 'none', cursor: 'pointer', color: 'var(--dim)' }}
                        onMouseEnter={e => ((e.currentTarget as HTMLElement).style.color = 'var(--accent)')}
                        onMouseLeave={e => ((e.currentTarget as HTMLElement).style.color = 'var(--dim)')}>
                        <RotateCcw size={13} />
                      </button>
                    ) : (
                      <button onClick={() => openVoid(w)} title="Annuler la garantie (réparation non autorisée)" style={{ padding: '0.35rem', background: 'none', border: 'none', cursor: 'pointer', color: 'var(--dim)' }}
                        onMouseEnter={e => ((e.currentTarget as HTMLElement).style.color = '#f87171')}
                        onMouseLeave={e => ((e.currentTarget as HTMLElement).style.color = 'var(--dim)')}>
                        <ShieldOff size={13} />
                      </button>
                    )}
                    <button onClick={() => handleDelete(w.id)} style={{ padding: '0.35rem', background: 'none', border: 'none', cursor: 'pointer', color: 'var(--dim)' }}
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
      {warranties && warranties.last_page > 1 && (
        <div style={{ display: 'flex', gap: '0.4rem', marginTop: '1.25rem' }}>
          {Array.from({ length: warranties.last_page }, (_, i) => i + 1).map(p => (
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

      {/* Create / Edit modal */}
      {showModal && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 50, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1rem', background: 'rgba(0,0,0,0.8)' }}>
          <div style={{ width: '100%', maxWidth: '38rem', maxHeight: '90vh', overflowY: 'auto', background: 'var(--surface)', border: '1px solid var(--border)' }}>
            <div style={{
              display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '1.1rem 1.5rem',
              position: 'sticky', top: 0, zIndex: 10, background: 'var(--surface)', borderBottom: '1px solid var(--border)',
            }}>
              <h3 style={{ fontSize: '1rem', fontWeight: 600, color: 'var(--text)' }}>
                {editing ? 'Modifier la garantie' : 'Nouvelle garantie'}
              </h3>
              <button onClick={() => setShowModal(false)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--dim)' }}>
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleSave} style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <div className="grid grid-cols-1 sm:grid-cols-2" style={{ gap: '1rem' }}>
                <div className="sm:col-span-2">
                  <label style={labelStyle}>Produit *</label>
                  <select required style={{ ...inputStyle, cursor: 'pointer' }} value={form.product_id} onChange={e => setForm(f => ({ ...f, product_id: e.target.value }))}>
                    <option value="">Choisir...</option>
                    {products.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
                  </select>
                </div>
                <div>
                  <label style={labelStyle}>Nom du client *</label>
                  <input required style={inputStyle} value={form.client_name} onChange={e => setForm(f => ({ ...f, client_name: e.target.value }))}
                    onFocus={focusAccent} onBlur={blurAccent} />
                </div>
                <div>
                  <label style={labelStyle}>Téléphone client</label>
                  <input style={inputStyle} value={form.client_phone} onChange={e => setForm(f => ({ ...f, client_phone: e.target.value }))}
                    onFocus={focusAccent} onBlur={blurAccent} />
                </div>
                <div>
                  <label style={labelStyle}>Matricule / Référence *</label>
                  <input required style={inputStyle} value={form.reference} onChange={e => setForm(f => ({ ...f, reference: e.target.value }))}
                    onFocus={focusAccent} onBlur={blurAccent} />
                </div>
                <div>
                  <label style={labelStyle}>N° Châssis *</label>
                  <input required style={inputStyle} value={form.chassis_number} onChange={e => setForm(f => ({ ...f, chassis_number: e.target.value }))}
                    onFocus={focusAccent} onBlur={blurAccent} />
                </div>
                <div>
                  <label style={labelStyle}>Début de garantie *</label>
                  <input required type="date" style={inputStyle} value={form.warranty_start_date} onChange={e => setForm(f => ({ ...f, warranty_start_date: e.target.value }))}
                    onFocus={focusAccent} onBlur={blurAccent} />
                </div>
                <div>
                  <label style={labelStyle}>Fin de garantie *</label>
                  <input required type="date" style={inputStyle} value={form.warranty_end_date} onChange={e => setForm(f => ({ ...f, warranty_end_date: e.target.value }))}
                    onFocus={focusAccent} onBlur={blurAccent} />
                </div>
                <div className="sm:col-span-2">
                  <label style={labelStyle}>Notes</label>
                  <textarea rows={3} style={{ ...inputStyle, resize: 'vertical' }} value={form.notes} onChange={e => setForm(f => ({ ...f, notes: e.target.value }))}
                    onFocus={focusAccent} onBlur={blurAccent} />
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

      {/* Detail modal (read-only) */}
      {detail && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 50, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1rem', background: 'rgba(0,0,0,0.8)' }}>
          <div style={{ width: '100%', maxWidth: '32rem', maxHeight: '90vh', overflowY: 'auto', background: 'var(--surface)', border: '1px solid var(--border)' }}>
            <div style={{
              display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '1.1rem 1.5rem',
              position: 'sticky', top: 0, zIndex: 10, background: 'var(--surface)', borderBottom: '1px solid var(--border)',
            }}>
              <h3 style={{ fontSize: '1rem', fontWeight: 600, color: 'var(--text)' }}>Détail de la garantie</h3>
              <button onClick={() => setDetail(null)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--dim)' }}>
                <X size={18} />
              </button>
            </div>
            <div style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1.1rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem' }}>
                {detail.product?.image_url && (
                  <img src={detail.product.image_url} alt="" style={{ width: '3.5rem', height: '3.5rem', objectFit: 'cover', border: '1px solid var(--border)' }} />
                )}
                <div>
                  <p style={{ fontSize: '0.95rem', fontWeight: 600, color: 'var(--text)' }}>{detail.product?.name ?? '—'}</p>
                  {detail.product?.brand && <p style={{ fontSize: '0.75rem', color: 'var(--dim)', marginTop: '0.15rem' }}>{detail.product.brand} {detail.product.model}</p>}
                </div>
              </div>

              {(() => {
                const { label, bg, color, Icon } = statusMeta(detail);
                return (
                  <span style={{
                    display: 'inline-flex', alignItems: 'center', gap: '0.35rem', alignSelf: 'flex-start',
                    fontSize: '0.68rem', fontWeight: 700, padding: '0.35rem 0.7rem',
                    background: bg, color,
                  }}>
                    <Icon size={13} />
                    {label}{detail.status !== 'voided' && <> — {daysLabel(detail.warranty_end_date)}</>}
                  </span>
                );
              })()}

              {detail.is_voided && (
                <div style={{ background: 'rgba(248,113,113,0.06)', border: '1px solid rgba(248,113,113,0.25)', padding: '0.85rem' }}>
                  <p style={{ ...labelStyle, color: '#f87171' }}>Motif de l'annulation</p>
                  <p style={{ fontSize: '0.82rem', color: 'var(--text)', lineHeight: 1.6 }}>{detail.voided_reason}</p>
                  {detail.voided_at && (
                    <p style={{ fontSize: '0.72rem', color: 'var(--dim)', marginTop: '0.5rem' }}>
                      Annulée le {formatDateTime(detail.voided_at)}{detail.voided_by_user ? ` par ${detail.voided_by_user.name}` : ''}
                    </p>
                  )}
                </div>
              )}

              <div className="grid grid-cols-2" style={{ gap: '0.9rem' }}>
                {[
                  { label: 'Client', value: detail.client_name },
                  { label: 'Téléphone', value: detail.client_phone ?? '—' },
                  { label: 'Matricule / Référence', value: detail.reference },
                  { label: 'N° Châssis', value: detail.chassis_number },
                  { label: 'Début de garantie', value: formatDate(detail.warranty_start_date) },
                  { label: 'Fin de garantie', value: formatDate(detail.warranty_end_date) },
                ].map(({ label, value }) => (
                  <div key={label}>
                    <p style={labelStyle}>{label}</p>
                    <p style={{ fontSize: '0.85rem', color: 'var(--text)' }}>{value}</p>
                  </div>
                ))}
              </div>

              {detail.notes && (
                <div>
                  <p style={labelStyle}>Notes</p>
                  <p style={{ fontSize: '0.82rem', color: 'var(--dim)', lineHeight: 1.6 }}>{detail.notes}</p>
                </div>
              )}

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', paddingTop: '0.25rem', flexWrap: 'wrap' }}>
                <button onClick={() => setDetail(null)} className="btn-outline" style={{ fontSize: '0.65rem' }}>Fermer</button>
                {detail.is_voided ? (
                  <button onClick={() => handleRestore(detail.id)} className="btn-outline" style={{ fontSize: '0.65rem' }}>
                    <RotateCcw size={13} /> Restaurer
                  </button>
                ) : (
                  <button onClick={() => { openVoid(detail); }} className="btn-outline" style={{ fontSize: '0.65rem', color: '#f87171', borderColor: '#f87171' }}>
                    <ShieldOff size={13} /> Annuler la garantie
                  </button>
                )}
                <button onClick={() => { setDetail(null); openEdit(detail); }} className="btn-primary" style={{ fontSize: '0.65rem' }}>
                  <Pencil size={13} /> Modifier
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Void confirmation modal */}
      {voidTarget && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 60, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1rem', background: 'rgba(0,0,0,0.85)' }}>
          <div style={{ width: '100%', maxWidth: '28rem', background: 'var(--surface)', border: '1px solid var(--border)' }}>
            <div style={{
              display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '1.1rem 1.5rem',
              borderBottom: '1px solid var(--border)',
            }}>
              <h3 style={{ fontSize: '1rem', fontWeight: 600, color: '#f87171', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <ShieldOff size={16} /> Annuler la garantie
              </h3>
              <button onClick={() => setVoidTarget(null)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--dim)' }}>
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleVoidConfirm} style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <p style={{ fontSize: '0.8rem', color: 'var(--dim)', lineHeight: 1.6 }}>
                Cette action révoque définitivement la garantie de <strong style={{ color: 'var(--text)' }}>{voidTarget.client_name}</strong> pour le produit
                <strong style={{ color: 'var(--text)' }}> {voidTarget.product?.name}</strong> — à utiliser lorsque le produit a été ouvert ou réparé en dehors de MOTORELM
                ou de la société mère (atelier non autorisé). La garantie n'est restaurable que manuellement.
              </p>
              <div>
                <label style={labelStyle}>Motif de l'annulation *</label>
                <textarea
                  required
                  rows={3}
                  placeholder="Ex : trottinette ouverte par un atelier tiers non agréé, casse du scellé de garantie constatée le..."
                  style={{ ...inputStyle, resize: 'vertical' }}
                  value={voidReason}
                  onChange={e => setVoidReason(e.target.value)}
                  onFocus={focusAccent}
                  onBlur={blurAccent}
                />
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', paddingTop: '0.5rem' }}>
                <button type="button" onClick={() => setVoidTarget(null)} className="btn-outline" style={{ fontSize: '0.65rem' }}>Annuler</button>
                <button type="submit" disabled={voiding} style={{
                  display: 'flex', alignItems: 'center', gap: '0.4rem', padding: '0.65rem 1.25rem',
                  fontSize: '0.65rem', fontWeight: 700, letterSpacing: '0.05em', textTransform: 'uppercase',
                  background: '#f87171', color: '#1a0505', border: 'none', cursor: 'pointer', opacity: voiding ? 0.6 : 1,
                }}>
                  {voiding ? 'Confirmation...' : 'Confirmer l\'annulation'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
