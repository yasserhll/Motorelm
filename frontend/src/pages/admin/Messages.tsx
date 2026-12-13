import { useCallback, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Trash2, Eye, Mail, ArrowLeft, Phone } from 'lucide-react';
import { adminApi } from '../../lib/api';
import type { ContactMessage, PaginatedResponse } from '../../types';
import { useDataRefresh } from '../../hooks/useDataRefresh';
import Pagination from '../../components/admin/Pagination';
import PendingBadge from '../../components/admin/PendingBadge';
import { confirmDialog, notify, showError } from '../../lib/dialog';

const tabs = [
  { key: 'all', label: 'Tous' },
  { key: 'unread', label: 'Non lus' },
] as const;

export default function AdminMessages() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [messages, setMessages] = useState<PaginatedResponse<ContactMessage> | null>(null);
  const [selected, setSelected] = useState<ContactMessage | null>(null);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const detailRef = useRef<HTMLDivElement>(null);

  // Filter & selected message live in the URL (dashboard links: ?filter=unread, ?id=12)
  const filter = searchParams.get('filter') === 'unread' ? 'unread' : 'all';
  const requestedId = Number(searchParams.get('id')) || null;

  const setParam = useCallback((key: string, value: string | null) => {
    setSearchParams(prev => {
      const next = new URLSearchParams(prev);
      if (value) next.set(key, value); else next.delete(key);
      return next;
    }, { replace: true });
  }, [setSearchParams]);

  const fetchMessages = useCallback((silent?: boolean) => {
    if (!silent) setLoading(true);
    adminApi.getMessages({ page, unread: filter === 'unread' ? 1 : undefined })
      .then(r => setMessages(r.data))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [page, filter]);

  useEffect(() => { fetchMessages(); }, [fetchMessages]);
  useEffect(() => { setPage(1); }, [filter]);
  useDataRefresh(fetchMessages);

  const markRead = useCallback((msg: ContactMessage) => {
    if (msg.is_read) return;
    // Update locally right away; the server call is queued if offline.
    setMessages(prev => prev ? { ...prev, data: prev.data.map(m => m.id === msg.id ? { ...m, is_read: true } : m) } : prev);
    adminApi.getMessage(msg.id).catch(() => {});
  }, []);

  const handleView = (msg: ContactMessage) => {
    setSelected({ ...msg, is_read: true });
    setParam('id', String(msg.id));
    markRead(msg);
    // On phones the detail is below the list: bring it into view
    if (window.matchMedia('(max-width: 1023px)').matches) {
      setTimeout(() => detailRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50);
    }
  };

  // Open the message requested in the URL once the list is loaded
  useEffect(() => {
    if (!requestedId || !messages || selected?.id === requestedId) return;
    const msg = messages.data.find(m => m.id === requestedId);
    if (msg) {
      setSelected({ ...msg, is_read: true });
      markRead(msg);
    } else {
      // Not on this page (or filtered out): fetch it directly (also marks it as read)
      adminApi.getMessage(requestedId)
        .then(r => { if (r.data && 'subject' in (r.data as object)) setSelected(r.data as ContactMessage); })
        .catch(() => {});
    }
  }, [requestedId, messages, selected?.id, markRead]);

  const closeDetail = () => {
    setSelected(null);
    setParam('id', null);
  };

  const handleDelete = async (id: number) => {
    const msg = selected?.id === id ? selected : messages?.data.find(m => m.id === id);
    const ok = await confirmDialog({
      title: 'Supprimer ce message ?',
      message: msg ? `Le message de ${msg.name}${msg.subject ? ` « ${msg.subject} »` : ''} sera définitivement supprimé.` : 'Ce message sera définitivement supprimé.',
      detail: 'Cette action est irréversible.',
    });
    if (!ok) return;
    if (selected?.id === id) closeDetail();   // the open message closes right away
    try {
      await adminApi.deleteMessage(id);
      notify('Message supprimé.');
    } catch (err) {
      void showError((err as { response?: { data?: { message?: string } } })?.response?.data?.message ?? 'La suppression a échoué.', 'Suppression impossible');
    }
    fetchMessages(true);
  };

  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', flexWrap: 'wrap', gap: '1rem', marginBottom: '1.5rem' }}>
        <div>
          <h1 className="display-lg" style={{ color: 'var(--text)' }}>Messages</h1>
          <p style={{ fontSize: '0.85rem', color: 'var(--dim)', marginTop: '0.35rem' }}>
            {messages?.total ?? 0} message(s){filter === 'unread' ? ' non lu(s)' : ' au total'}
          </p>
        </div>
        <div style={{ display: 'flex', gap: '0.4rem' }}>
          {tabs.map(tab => (
            <button
              key={tab.key}
              onClick={() => setParam('filter', tab.key === 'all' ? null : tab.key)}
              style={{
                padding: '0.55rem 0.9rem', minHeight: '2.5rem', fontSize: '0.72rem', fontWeight: 600, cursor: 'pointer',
                border: '1px solid var(--border)',
                background: filter === tab.key ? 'var(--accent)' : 'var(--surface)',
                color: filter === tab.key ? 'var(--deep)' : 'var(--dim)',
              }}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-5" style={{ gap: '1rem', alignItems: 'start' }}>
        {/* List */}
        <div className="lg:col-span-2">
          <div style={{ border: '1px solid var(--border)', overflow: 'hidden' }}>
            {loading ? (
              <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--dim)', fontSize: '0.85rem' }}>Chargement...</div>
            ) : messages?.data.length === 0 ? (
              <div style={{ padding: '2rem', textAlign: 'center' }}>
                <Mail size={32} color="var(--border)" style={{ margin: '0 auto 0.5rem' }} />
                <p style={{ fontSize: '0.85rem', color: 'var(--dim)' }}>{filter === 'unread' ? 'Aucun message non lu' : 'Aucun message'}</p>
              </div>
            ) : messages?.data.map(msg => (
              <div
                key={msg.id}
                role="button"
                tabIndex={0}
                onClick={() => handleView(msg)}
                onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); handleView(msg); } }}
                style={{
                  display: 'flex', alignItems: 'flex-start', gap: '0.75rem', padding: '0.85rem 1.1rem', cursor: 'pointer',
                  transition: 'background 0.2s ease',
                  background: selected?.id === msg.id ? 'rgba(46,221,14,0.08)' : 'var(--surface)',
                  borderBottom: '1px solid var(--border)',
                }}
                onMouseEnter={e => { if (selected?.id !== msg.id) (e.currentTarget as HTMLElement).style.background = 'var(--lift)'; }}
                onMouseLeave={e => { if (selected?.id !== msg.id) (e.currentTarget as HTMLElement).style.background = 'var(--surface)'; }}
              >
                <div style={{ width: '0.45rem', height: '0.45rem', borderRadius: '50%', marginTop: '0.4rem', flexShrink: 0, background: msg.is_read ? 'transparent' : 'var(--accent)' }} />
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem' }}>
                    <p style={{ fontSize: '0.82rem', fontWeight: 600, color: msg.is_read ? 'var(--dim)' : 'var(--text)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{msg.name}</p>
                    <button
                      aria-label={`Supprimer le message de ${msg.name}`}
                      className="icon-btn"
                      onClick={e => { e.stopPropagation(); handleDelete(msg.id); }}
                      style={{ flexShrink: 0, padding: '0.2rem', background: 'none', border: 'none', cursor: 'pointer', color: 'var(--muted)', marginTop: '-0.4rem', marginRight: '-0.4rem' }}
                      onMouseEnter={e => ((e.currentTarget as HTMLElement).style.color = '#f87171')}
                      onMouseLeave={e => ((e.currentTarget as HTMLElement).style.color = 'var(--muted)')}
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                  <p style={{ fontSize: '0.74rem', color: 'var(--dim)', marginTop: '0.1rem', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{msg.subject}</p>
                  <p style={{ fontSize: '0.68rem', color: 'var(--muted)', marginTop: '0.15rem', display: 'flex', gap: '0.4rem', alignItems: 'center' }}>
                    {new Date(msg.created_at).toLocaleDateString('fr-FR')} <PendingBadge show={msg._pending} />
                  </p>
                </div>
              </div>
            ))}
          </div>
          {messages && <Pagination page={page} lastPage={messages.last_page} onChange={setPage} />}
        </div>

        {/* Detail */}
        <div ref={detailRef} className="lg:col-span-3" style={{ background: 'var(--surface)', border: '1px solid var(--border)', padding: '1.5rem', scrollMarginTop: '5rem' }}>
          {selected ? (
            <>
              <button onClick={closeDetail} className="lg:hidden inline-flex" style={{ alignItems: 'center', gap: '0.35rem', background: 'none', border: 'none', color: 'var(--dim)', fontSize: '0.75rem', cursor: 'pointer', padding: '0 0 1rem', minHeight: '2rem' }}>
                <ArrowLeft size={14} /> Fermer
              </button>
              <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '0.75rem', marginBottom: '1.5rem' }}>
                <div style={{ minWidth: 0 }}>
                  <h3 style={{ fontSize: '0.95rem', fontWeight: 600, color: 'var(--text)', wordBreak: 'break-word' }}>{selected.subject}</h3>
                  <p style={{ fontSize: '0.78rem', color: 'var(--dim)', marginTop: '0.35rem', wordBreak: 'break-word' }}>
                    De : <span style={{ color: 'var(--text)' }}>{selected.name}</span> — {selected.email}
                  </p>
                  {selected.phone && (
                    <p style={{ fontSize: '0.78rem', color: 'var(--dim)', marginTop: '0.15rem' }}>Tél : {selected.phone}</p>
                  )}
                  <p style={{ fontSize: '0.72rem', color: 'var(--muted)', marginTop: '0.2rem' }}>
                    {new Date(selected.created_at).toLocaleString('fr-FR')}
                  </p>
                </div>
                <button aria-label="Supprimer ce message" className="icon-btn" onClick={() => handleDelete(selected.id)} style={{ padding: '0.5rem', background: 'none', border: 'none', cursor: 'pointer', color: 'var(--dim)', flexShrink: 0 }}
                  onMouseEnter={e => ((e.currentTarget as HTMLElement).style.color = '#f87171')}
                  onMouseLeave={e => ((e.currentTarget as HTMLElement).style.color = 'var(--dim)')}>
                  <Trash2 size={15} />
                </button>
              </div>
              <div style={{ padding: '1.1rem', fontSize: '0.85rem', lineHeight: 1.7, background: 'var(--deep)', color: 'var(--dim)', border: '1px solid var(--border)', whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>
                {selected.message}
              </div>
              <div style={{ marginTop: '1.1rem', display: 'flex', gap: '0.6rem', flexWrap: 'wrap' }}>
                <a
                  href={`mailto:${selected.email}?subject=${encodeURIComponent(`Re: ${selected.subject}`)}`}
                  className="btn-primary"
                  style={{ fontSize: '0.65rem' }}
                >
                  <Mail size={13} /> Répondre par email
                </a>
                {selected.phone && (
                  <a href={`tel:${selected.phone.replace(/\s+/g, '')}`} className="btn-outline" style={{ fontSize: '0.65rem' }}>
                    <Phone size={13} /> Appeler
                  </a>
                )}
              </div>
            </>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '10rem' }}>
              <Eye size={32} color="var(--border)" />
              <p style={{ fontSize: '0.85rem', color: 'var(--muted)', marginTop: '0.75rem', textAlign: 'center' }}>Cliquez sur un message pour le lire</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
