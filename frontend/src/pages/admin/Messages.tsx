import { useEffect, useState } from 'react';
import { Trash2, Eye, Mail } from 'lucide-react';
import { adminApi } from '../../lib/api';
import type { ContactMessage, PaginatedResponse } from '../../types';

export default function AdminMessages() {
  const [messages, setMessages] = useState<PaginatedResponse<ContactMessage> | null>(null);
  const [selected, setSelected] = useState<ContactMessage | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchMessages = () => {
    setLoading(true);
    adminApi.getMessages().then(r => setMessages(r.data)).finally(() => setLoading(false));
  };

  useEffect(() => { fetchMessages(); }, []);

  const handleView = (msg: ContactMessage) => {
    // Show instantly from local data — the list already has the full message
    // body, no need to wait on a network round-trip before rendering it.
    setSelected(msg);
    if (msg.is_read) return;
    // Mark as read in the background; update local state instead of
    // re-fetching (and flashing) the whole list.
    adminApi.getMessage(msg.id).then(() => {
      setMessages(prev => prev ? { ...prev, data: prev.data.map(m => m.id === msg.id ? { ...m, is_read: true } : m) } : prev);
    }).catch(() => {});
  };

  const handleDelete = async (id: number) => {
    if (!confirm('Supprimer ce message ?')) return;
    await adminApi.deleteMessage(id);
    if (selected?.id === id) setSelected(null);
    fetchMessages();
  };

  return (
    <div>
      <div style={{ marginBottom: '1.75rem' }}>
        <h1 className="display-lg" style={{ color: 'var(--text)' }}>Messages</h1>
        <p style={{ fontSize: '0.85rem', color: 'var(--dim)', marginTop: '0.35rem' }}>{messages?.total ?? 0} message(s) au total</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-5" style={{ gap: '1rem' }}>
        {/* List */}
        <div className="lg:col-span-2" style={{ border: '1px solid var(--border)', overflow: 'hidden' }}>
          {loading ? (
            <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--dim)', fontSize: '0.85rem' }}>Chargement...</div>
          ) : messages?.data.length === 0 ? (
            <div style={{ padding: '2rem', textAlign: 'center' }}>
              <Mail size={32} color="var(--border)" style={{ margin: '0 auto 0.5rem' }} />
              <p style={{ fontSize: '0.85rem', color: 'var(--dim)' }}>Aucun message</p>
            </div>
          ) : messages?.data.map(msg => (
            <div
              key={msg.id}
              onClick={() => handleView(msg)}
              style={{
                display: 'flex', alignItems: 'flex-start', gap: '0.75rem', padding: '0.85rem 1.1rem', cursor: 'pointer',
                transition: 'background 0.2s ease',
                background: selected?.id === msg.id ? 'rgba(46,221,14,0.08)' : 'var(--surface)',
                borderBottom: '1px solid var(--border)',
              }}
              onMouseEnter={e => { if (selected?.id !== msg.id) (e.currentTarget as HTMLElement).style.background = 'var(--lift)'; }}
              onMouseLeave={e => { if (selected?.id !== msg.id) (e.currentTarget as HTMLElement).style.background = 'var(--surface)'; }}
            >
              <div style={{ width: '0.4rem', height: '0.4rem', borderRadius: '50%', marginTop: '0.35rem', flexShrink: 0, background: msg.is_read ? 'transparent' : 'var(--accent)' }} />
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem' }}>
                  <p style={{ fontSize: '0.8rem', fontWeight: 600, color: msg.is_read ? 'var(--dim)' : 'var(--text)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{msg.name}</p>
                  <button
                    onClick={e => { e.stopPropagation(); handleDelete(msg.id); }}
                    style={{ flexShrink: 0, padding: '0.2rem', background: 'none', border: 'none', cursor: 'pointer', color: 'var(--muted)' }}
                    onMouseEnter={e => ((e.currentTarget as HTMLElement).style.color = '#f87171')}
                    onMouseLeave={e => ((e.currentTarget as HTMLElement).style.color = 'var(--muted)')}
                  >
                    <Trash2 size={12} />
                  </button>
                </div>
                <p style={{ fontSize: '0.72rem', color: 'var(--dim)', marginTop: '0.15rem', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{msg.subject}</p>
                <p style={{ fontSize: '0.68rem', color: 'var(--muted)', marginTop: '0.15rem' }}>
                  {new Date(msg.created_at).toLocaleDateString('fr-FR')}
                </p>
              </div>
            </div>
          ))}
        </div>

        {/* Detail */}
        <div className="lg:col-span-3" style={{ background: 'var(--surface)', border: '1px solid var(--border)', padding: '1.75rem' }}>
          {selected ? (
            <>
              <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: '1.75rem' }}>
                <div>
                  <h3 style={{ fontSize: '0.95rem', fontWeight: 600, color: 'var(--text)' }}>{selected.subject}</h3>
                  <p style={{ fontSize: '0.78rem', color: 'var(--dim)', marginTop: '0.35rem' }}>
                    De : <span style={{ color: 'var(--text)' }}>{selected.name}</span> — {selected.email}
                  </p>
                  {selected.phone && (
                    <p style={{ fontSize: '0.78rem', color: 'var(--dim)', marginTop: '0.15rem' }}>Tél : {selected.phone}</p>
                  )}
                  <p style={{ fontSize: '0.72rem', color: 'var(--muted)', marginTop: '0.2rem' }}>
                    {new Date(selected.created_at).toLocaleString('fr-FR')}
                  </p>
                </div>
                <button onClick={() => handleDelete(selected.id)} style={{ padding: '0.5rem', background: 'none', border: 'none', cursor: 'pointer', color: 'var(--dim)' }}
                  onMouseEnter={e => ((e.currentTarget as HTMLElement).style.color = '#f87171')}
                  onMouseLeave={e => ((e.currentTarget as HTMLElement).style.color = 'var(--dim)')}>
                  <Trash2 size={15} />
                </button>
              </div>
              <div style={{ padding: '1.1rem', fontSize: '0.85rem', lineHeight: 1.7, background: 'var(--deep)', color: 'var(--dim)', border: '1px solid var(--border)' }}>
                {selected.message}
              </div>
              <div style={{ marginTop: '1.1rem' }}>
                <a
                  href={`mailto:${selected.email}?subject=Re: ${selected.subject}`}
                  className="btn-primary"
                  style={{ fontSize: '0.65rem' }}
                >
                  Répondre par email
                </a>
              </div>
            </>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '10rem' }}>
              <Eye size={32} color="var(--border)" />
              <p style={{ fontSize: '0.85rem', color: 'var(--muted)', marginTop: '0.75rem' }}>Cliquez sur un message pour le lire</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
