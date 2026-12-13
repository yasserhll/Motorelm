import { useCallback, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ShoppingBag, Search, Phone, Mail, MapPin, Trash2, ArrowLeft, MessageCircle, Save, Package } from 'lucide-react';
import { adminApi } from '../../lib/api';
import { ORDER_STATUSES, orderStatusMeta, formatMAD } from '../../lib/orders';
import type { Order, OrderStatus, PaginatedResponse } from '../../types';
import { useDataRefresh } from '../../hooks/useDataRefresh';
import Pagination from '../../components/admin/Pagination';
import PendingBadge from '../../components/admin/PendingBadge';
import { confirmDialog, notify, showError } from '../../lib/dialog';

function formatDateTime(v: string) {
  return new Date(v).toLocaleString('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}

/** 06 12 34 56 78 → 212612345678 (WhatsApp needs the international format). */
function whatsappNumber(phone: string) {
  let d = phone.replace(/\D/g, '');
  if (d.startsWith('00')) d = d.slice(2);
  else if (d.startsWith('0')) d = '212' + d.slice(1);
  return d;
}

function apiError(err: unknown): string {
  const data = (err as { response?: { data?: { message?: string; errors?: Record<string, string[]> } } })?.response?.data;
  if (data?.errors) return Object.values(data.errors).flat().join(' ');
  return data?.message ?? "L'opération a échoué. Réessayez.";
}

function StatusPill({ status }: { status: OrderStatus }) {
  const m = orderStatusMeta(status);
  return (
    <span style={{ fontSize: '0.62rem', fontWeight: 700, padding: '0.25rem 0.55rem', background: m.bg, color: m.color, whiteSpace: 'nowrap' }}>
      {m.label}
    </span>
  );
}

export default function AdminOrders() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [orders, setOrders] = useState<PaginatedResponse<Order> | null>(null);
  const [selected, setSelected] = useState<Order | null>(null);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [searchInput, setSearchInput] = useState(searchParams.get('search') ?? '');
  const [search, setSearch] = useState(searchParams.get('search') ?? '');
  const [notes, setNotes] = useState('');
  const [busy, setBusy] = useState(false);
  const detailRef = useRef<HTMLDivElement>(null);

  const statusParam = searchParams.get('status');
  const status = ORDER_STATUSES.some(s => s.key === statusParam) ? (statusParam as OrderStatus) : null;
  const requestedId = Number(searchParams.get('id')) || null;

  const setParam = useCallback((key: string, value: string | null) => {
    setSearchParams(prev => {
      const next = new URLSearchParams(prev);
      if (value) next.set(key, value); else next.delete(key);
      return next;
    }, { replace: true });
  }, [setSearchParams]);

  const fetchOrders = useCallback((silent?: boolean) => {
    if (!silent) setLoading(true);
    adminApi.getOrders({ page, status: status ?? undefined, search: search || undefined })
      .then(r => {
        setOrders(r.data);
        // keep the opened order up to date (status changed elsewhere, sync…)
        setSelected(cur => (cur ? r.data.data.find((o: Order) => o.id === cur.id) ?? cur : cur));
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [page, status, search]);

  useEffect(() => { fetchOrders(); }, [fetchOrders]);
  useEffect(() => { setPage(1); }, [status, search]);
  useEffect(() => {
    const t = setTimeout(() => setSearch(searchInput.trim()), 300);
    return () => clearTimeout(t);
  }, [searchInput]);
  useDataRefresh(fetchOrders);

  const open = useCallback((o: Order, scroll = true) => {
    setSelected(o);
    setNotes(o.admin_notes ?? '');
    setParam('id', String(o.id));
    if (scroll && window.matchMedia('(max-width: 1023px)').matches) {
      setTimeout(() => detailRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50);
    }
  }, [setParam]);

  // Open the order requested in the URL (dashboard link: ?id=12)
  useEffect(() => {
    if (!requestedId || !orders || selected?.id === requestedId) return;
    const o = orders.data.find(x => x.id === requestedId);
    if (o) { open(o, false); return; }
    adminApi.getOrder(requestedId).then(r => { if (r.data) open(r.data as Order, false); }).catch(() => {});
  }, [requestedId, orders, selected?.id, open]);

  const close = () => { setSelected(null); setParam('id', null); };

  const changeStatus = async (s: OrderStatus) => {
    if (!selected || s === selected.status) return;
    if (s === 'cancelled' && !(await confirmDialog({
      title: 'Annuler cette commande ?',
      message: `La commande ${selected.reference} passera au statut « Annulée ».`,
      detail: selected.stock_applied ? 'Le stock des produits sera remis à jour.' : undefined,
      confirmLabel: 'Annuler la commande', cancelLabel: 'Retour', tone: 'warning',
    }))) return;
    setBusy(true);
    try {
      const r = await adminApi.updateOrder(selected.id, { status: s });
      setSelected(cur => cur ? { ...cur, ...(r.data as Partial<Order>), status: s } : cur);
      fetchOrders(true);
    } catch (err) {
      void showError(apiError(err));
    } finally {
      setBusy(false);
    }
  };

  const saveNotes = async () => {
    if (!selected) return;
    setBusy(true);
    try {
      await adminApi.updateOrder(selected.id, { admin_notes: notes || null });
      setSelected(cur => cur ? { ...cur, admin_notes: notes || null } : cur);
      fetchOrders(true);
    } catch (err) {
      void showError(apiError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async (o: Order) => {
    const ok = await confirmDialog({
      title: 'Supprimer cette commande ?',
      message: `La commande ${o.reference}${o.customer_name ? ` de ${o.customer_name}` : ''} sera définitivement supprimée.`,
      detail: 'Cette action est irréversible. Pour garder une trace, utilisez plutôt le statut « Annulée ».',
    });
    if (!ok) return;
    if (selected?.id === o.id) close();   // the open order closes right away
    try {
      await adminApi.deleteOrder(o.id);
      notify('Commande supprimée.');
    } catch (err) {
      void showError(apiError(err), 'Suppression impossible');
    }
    fetchOrders(true);
  };

  const tabBtn = (active: boolean): React.CSSProperties => ({
    padding: '0.55rem 0.85rem', minHeight: '2.5rem', fontSize: '0.72rem', fontWeight: 600, cursor: 'pointer',
    border: '1px solid var(--border)', background: active ? 'var(--accent)' : 'var(--surface)', color: active ? 'var(--deep)' : 'var(--dim)',
  });
  const contactBtn: React.CSSProperties = {
    display: 'inline-flex', alignItems: 'center', gap: '0.4rem', padding: '0.55rem 0.8rem', minHeight: '2.5rem',
    fontSize: '0.75rem', fontWeight: 600, textDecoration: 'none', border: '1px solid var(--border)', color: 'var(--text)', background: 'var(--deep)',
  };
  const label: React.CSSProperties = { fontSize: '0.62rem', letterSpacing: '0.08em', textTransform: 'uppercase', color: 'var(--dim)', marginBottom: '0.35rem' };

  return (
    <div>
      <div style={{ marginBottom: '1.25rem' }}>
        <h1 className="display-lg" style={{ color: 'var(--text)' }}>Commandes</h1>
        <p style={{ fontSize: '0.85rem', color: 'var(--dim)', marginTop: '0.35rem' }}>
          {orders?.total ?? 0} commande(s){status ? ` — ${orderStatusMeta(status).short.toLowerCase()}` : ' au total'}
        </p>
      </div>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.6rem', marginBottom: '1.25rem' }}>
        <div style={{ position: 'relative', flex: '1 1 16rem', minWidth: 'min(16rem, 100%)' }}>
          <Search size={14} color="var(--dim)" style={{ position: 'absolute', left: '0.8rem', top: '50%', transform: 'translateY(-50%)' }} />
          <input
            type="search"
            aria-label="Rechercher une commande"
            placeholder="N° de commande, nom, téléphone, email..."
            value={searchInput}
            onChange={e => setSearchInput(e.target.value)}
            style={{ background: 'var(--deep)', border: '1px solid var(--border)', color: 'var(--text)', outline: 'none', padding: '0.6rem 0.8rem 0.6rem 2.2rem', fontSize: '0.8rem', width: '100%', minHeight: '2.5rem' }}
          />
        </div>
        <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
          <button style={tabBtn(!status)} onClick={() => setParam('status', null)}>Toutes</button>
          {ORDER_STATUSES.map(s => (
            <button key={s.key} style={tabBtn(status === s.key)} onClick={() => setParam('status', s.key)}>{s.short}</button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-5" style={{ gap: '1rem', alignItems: 'start' }}>
        {/* List */}
        <div className="lg:col-span-2">
          <div style={{ border: '1px solid var(--border)' }}>
            {loading ? (
              <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--dim)', fontSize: '0.85rem' }}>Chargement...</div>
            ) : orders?.data.length === 0 ? (
              <div style={{ padding: '2rem', textAlign: 'center' }}>
                <ShoppingBag size={32} color="var(--border)" style={{ margin: '0 auto 0.5rem' }} />
                <p style={{ fontSize: '0.85rem', color: 'var(--dim)' }}>Aucune commande</p>
              </div>
            ) : orders?.data.map(o => (
              <div
                key={o.id}
                role="button"
                tabIndex={0}
                onClick={() => open(o)}
                onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(o); } }}
                style={{
                  display: 'flex', alignItems: 'flex-start', gap: '0.75rem', padding: '0.85rem 1rem', cursor: 'pointer',
                  background: selected?.id === o.id ? 'rgba(46,221,14,0.08)' : 'var(--surface)', borderBottom: '1px solid var(--border)',
                }}
              >
                <div style={{ width: '0.45rem', height: '0.45rem', borderRadius: '50%', marginTop: '0.45rem', flexShrink: 0, background: o.status === 'pending' ? '#fbbf24' : 'transparent' }} />
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: '0.5rem', alignItems: 'center' }}>
                    <p style={{ fontSize: '0.82rem', fontWeight: 700, color: 'var(--text)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{o.customer_name}</p>
                    <span style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--accent)', whiteSpace: 'nowrap' }}>{formatMAD(o.total)}</span>
                  </div>
                  <p style={{ fontSize: '0.72rem', color: 'var(--dim)', marginTop: '0.15rem' }}>
                    {o.reference} · {o.items?.reduce((n, i) => n + i.quantity, 0) ?? 0} article(s)
                  </p>
                  <div style={{ display: 'flex', gap: '0.45rem', alignItems: 'center', flexWrap: 'wrap', marginTop: '0.35rem' }}>
                    <StatusPill status={o.status} />
                    <span style={{ fontSize: '0.68rem', color: 'var(--muted)' }}>{formatDateTime(o.created_at)}</span>
                    <PendingBadge show={o._pending} />
                  </div>
                </div>
              </div>
            ))}
          </div>
          {orders && <Pagination page={page} lastPage={orders.last_page} onChange={setPage} />}
        </div>

        {/* Detail */}
        <div ref={detailRef} className="lg:col-span-3" style={{ background: 'var(--surface)', border: '1px solid var(--border)', padding: 'clamp(1rem, 3vw, 1.5rem)', scrollMarginTop: '5rem' }}>
          {!selected ? (
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '10rem' }}>
              <ShoppingBag size={32} color="var(--border)" />
              <p style={{ fontSize: '0.85rem', color: 'var(--muted)', marginTop: '0.75rem', textAlign: 'center' }}>Cliquez sur une commande pour la traiter</p>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1.4rem' }}>
              <button onClick={close} className="lg:hidden inline-flex" style={{ alignItems: 'center', gap: '0.35rem', background: 'none', border: 'none', color: 'var(--dim)', fontSize: '0.75rem', cursor: 'pointer', padding: 0, minHeight: '2rem' }}>
                <ArrowLeft size={14} /> Fermer
              </button>

              <div style={{ display: 'flex', justifyContent: 'space-between', gap: '0.75rem', alignItems: 'flex-start', flexWrap: 'wrap' }}>
                <div>
                  <p className="font-display" style={{ fontSize: '1.3rem', color: 'var(--text)', letterSpacing: '0.03em' }}>{selected.reference}</p>
                  <p style={{ fontSize: '0.75rem', color: 'var(--dim)', marginTop: '0.2rem' }}>Reçue le {formatDateTime(selected.created_at)}</p>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <StatusPill status={selected.status} />
                  <button aria-label="Supprimer la commande" className="icon-btn" onClick={() => handleDelete(selected)}
                    style={{ background: 'none', border: 'none', color: 'var(--dim)', cursor: 'pointer' }}><Trash2 size={15} /></button>
                </div>
              </div>

              {/* Status */}
              <section>
                <p style={label}>Changer le statut</p>
                <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
                  {ORDER_STATUSES.map(s => (
                    <button key={s.key} disabled={busy} onClick={() => changeStatus(s.key)}
                      style={{
                        padding: '0.5rem 0.8rem', minHeight: '2.4rem', fontSize: '0.72rem', fontWeight: 700, cursor: busy ? 'wait' : 'pointer',
                        border: `1px solid ${selected.status === s.key ? s.color : 'var(--border)'}`,
                        background: selected.status === s.key ? s.bg : 'var(--deep)', color: selected.status === s.key ? s.color : 'var(--dim)',
                      }}>
                      {s.label}
                    </button>
                  ))}
                </div>
                <p style={{ fontSize: '0.7rem', color: 'var(--muted)', marginTop: '0.45rem', lineHeight: 1.5 }}>
                  Le stock des produits est déduit à la confirmation, et rendu si la commande est annulée.
                </p>
              </section>

              {/* Customer */}
              <section style={{ background: 'var(--deep)', border: '1px solid var(--border)', padding: '1rem' }}>
                <p style={label}>Client</p>
                <p style={{ fontSize: '0.95rem', fontWeight: 700, color: 'var(--text)' }}>{selected.customer_name}</p>
                <p style={{ fontSize: '0.8rem', color: 'var(--dim)', marginTop: '0.35rem', display: 'flex', gap: '0.4rem', alignItems: 'flex-start', wordBreak: 'break-word' }}>
                  <MapPin size={14} style={{ flexShrink: 0, marginTop: '0.15rem' }} />
                  {selected.customer_address}{selected.customer_city ? `, ${selected.customer_city}` : ''}
                </p>
                <p style={{ fontSize: '0.8rem', color: 'var(--dim)', marginTop: '0.25rem', wordBreak: 'break-all' }}>{selected.customer_phone} · {selected.customer_email}</p>
                <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', marginTop: '0.85rem' }}>
                  <a href={`tel:${selected.customer_phone.replace(/\s+/g, '')}`} style={contactBtn}><Phone size={14} /> Appeler</a>
                  <a href={`https://wa.me/${whatsappNumber(selected.customer_phone)}?text=${encodeURIComponent(`Bonjour ${selected.customer_name}, MOTORELM au sujet de votre commande ${selected.reference}.`)}`}
                    target="_blank" rel="noreferrer" style={{ ...contactBtn, color: '#25d366' }}><MessageCircle size={14} /> WhatsApp</a>
                  <a href={`mailto:${selected.customer_email}?subject=${encodeURIComponent(`Votre commande ${selected.reference}`)}`} style={contactBtn}><Mail size={14} /> Email</a>
                  <a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${selected.customer_address} ${selected.customer_city ?? ''}`)}`}
                    target="_blank" rel="noreferrer" style={contactBtn}><MapPin size={14} /> Carte</a>
                </div>
                {selected.notes && (
                  <p style={{ fontSize: '0.8rem', color: 'var(--text)', marginTop: '0.9rem', padding: '0.6rem 0.75rem', borderLeft: '2px solid var(--accent)', background: 'var(--surface)', whiteSpace: 'pre-wrap' }}>
                    « {selected.notes} »
                  </p>
                )}
              </section>

              {/* Items */}
              <section>
                <p style={label}>Articles</p>
                <div style={{ border: '1px solid var(--border)' }}>
                  {(selected.items ?? []).map(it => (
                    <div key={it.id} style={{ display: 'flex', gap: '0.75rem', alignItems: 'center', padding: '0.7rem 0.85rem', borderBottom: '1px solid var(--border)', fontSize: '0.82rem' }}>
                      <Package size={15} color="var(--muted)" style={{ flexShrink: 0 }} />
                      <span style={{ flex: 1, minWidth: 0, color: 'var(--text)' }}>
                        <strong>{it.quantity} ×</strong> {it.product_name}
                        {it.product_id == null && <span style={{ color: 'var(--muted)', fontSize: '0.7rem' }}> (produit supprimé)</span>}
                      </span>
                      <span style={{ color: 'var(--dim)', whiteSpace: 'nowrap', fontSize: '0.75rem' }}>{formatMAD(it.unit_price)} / u</span>
                      <span style={{ color: 'var(--text)', fontWeight: 700, whiteSpace: 'nowrap' }}>{formatMAD(it.line_total)}</span>
                    </div>
                  ))}
                  <div style={{ display: 'flex', justifyContent: 'space-between', padding: '0.8rem 0.85rem', background: 'var(--deep)' }}>
                    <span style={{ color: 'var(--text)', fontWeight: 700 }}>Total (paiement à la livraison)</span>
                    <span className="font-display" style={{ fontSize: '1.15rem', color: 'var(--accent)' }}>{formatMAD(selected.total)}</span>
                  </div>
                </div>
              </section>

              {/* Internal notes */}
              <section>
                <p style={label}>Note interne (visible seulement par l'équipe)</p>
                <textarea rows={3} value={notes} onChange={e => setNotes(e.target.value)} placeholder="Ex : livraison prévue samedi, livreur Ahmed…"
                  style={{ background: 'var(--deep)', border: '1px solid var(--border)', color: 'var(--text)', outline: 'none', padding: '0.6rem 0.8rem', fontSize: '0.8rem', width: '100%', resize: 'vertical' }} />
                <button onClick={saveNotes} disabled={busy || notes === (selected.admin_notes ?? '')} className="btn-outline"
                  style={{ marginTop: '0.5rem', fontSize: '0.62rem', padding: '0.65rem 1.1rem', opacity: busy || notes === (selected.admin_notes ?? '') ? 0.5 : 1 }}>
                  <Save size={13} /> Enregistrer la note
                </button>
              </section>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
