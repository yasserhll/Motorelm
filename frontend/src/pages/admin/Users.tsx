import { useEffect, useState, useCallback } from 'react';
import { Plus, Pencil, Trash2, X, Search, ShieldCheck, User as UserIcon, Ban, CheckCircle2 } from 'lucide-react';
import { adminApi } from '../../lib/api';
import { useAuth } from '../../contexts/AuthContext';
import { useDataRefresh } from '../../hooks/useDataRefresh';
import { useSyncState } from '../../lib/offline/engine';
import Pagination from '../../components/admin/Pagination';
import type { AdminUser, PaginatedResponse } from '../../types';
import { confirmDialog, notify, showError } from '../../lib/dialog';

function formatDate(value: string) {
  return new Date(value).toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric' });
}

const roleMeta = {
  admin: { label: 'Administrateur', bg: 'rgba(46,221,14,0.1)', color: 'var(--accent)', Icon: ShieldCheck },
  employee: { label: 'Employé', bg: 'rgba(148,163,184,0.12)', color: '#94a3b8', Icon: UserIcon },
};

const emptyForm = { name: '', email: '', password: '', role: 'employee' as 'admin' | 'employee' };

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

function focusAccent(e: React.FocusEvent<HTMLInputElement | HTMLSelectElement>) {
  e.target.style.borderColor = 'var(--accent)';
}
function blurAccent(e: React.FocusEvent<HTMLInputElement | HTMLSelectElement>) {
  e.target.style.borderColor = 'var(--border)';
}

export default function AdminUsers() {
  const { user: currentUser } = useAuth();
  const [users, setUsers] = useState<PaginatedResponse<AdminUser> | null>(null);
  const [loading, setLoading] = useState(true);
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState<AdminUser | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const fetchUsers = useCallback((silent?: boolean) => {
    if (!silent) setLoading(true);
    adminApi.getUsers({ page, search: search || undefined }).then(r => setUsers(r.data)).catch(() => {}).finally(() => setLoading(false));
  }, [page, search]);

  useEffect(() => { fetchUsers(); }, [fetchUsers]);
  useDataRefresh(fetchUsers);
  const { online } = useSyncState();
  useEffect(() => { setPage(1); }, [search]);
  useEffect(() => {
    const t = setTimeout(() => setSearch(searchInput), 300);
    return () => clearTimeout(t);
  }, [searchInput]);

  const openCreate = () => {
    setEditing(null);
    setForm(emptyForm);
    setError('');
    setShowModal(true);
  };

  const openEdit = (u: AdminUser) => {
    setEditing(u);
    setForm({ name: u.name, email: u.email, password: '', role: u.role });
    setError('');
    setShowModal(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      if (editing) {
        const payload: Record<string, unknown> = { name: form.name, email: form.email, role: form.role };
        if (form.password) payload.password = form.password;
        await adminApi.updateUser(editing.id, payload);
      } else {
        await adminApi.createUser(form);
      }
      setShowModal(false);
      fetchUsers(true);
    } catch (err: unknown) {
      const message = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      setError(message || "Une erreur est survenue.");
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (u: AdminUser) => {
    try {
      await adminApi.updateUser(u.id, { is_active: !u.is_active });
      fetchUsers(true);
    } catch (err: unknown) {
      const message = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      if (message) void showError(message);
    }
  };

  const handleDelete = async (u: AdminUser) => {
    const ok = await confirmDialog({
      title: 'Supprimer ce compte ?',
      message: `Le compte de ${u.name} (${u.email}) sera définitivement supprimé. Cette personne ne pourra plus se connecter.`,
      detail: 'Pour bloquer l\'accès sans supprimer le compte, désactivez-le plutôt.',
    });
    if (!ok) return;
    try {
      await adminApi.deleteUser(u.id);
      notify('Compte supprimé.');
      fetchUsers(true);
    } catch (err: unknown) {
      const message = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      void showError(message ?? 'La suppression a échoué.', 'Suppression impossible');
    }
  };

  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1.75rem', flexWrap: 'wrap', gap: '1rem' }}>
        <div>
          <h1 className="display-lg" style={{ color: 'var(--text)' }}>Comptes</h1>
          <p style={{ fontSize: '0.85rem', color: 'var(--dim)', marginTop: '0.35rem' }}>{users?.total ?? 0} compte(s) — gérez l'accès de votre équipe à l'administration</p>
          {!online && (
            <p style={{ fontSize: '0.75rem', color: '#fbbf24', marginTop: '0.35rem' }}>
              Hors ligne : consultation uniquement. Pour des raisons de sécurité (mots de passe), la gestion des comptes nécessite une connexion.
            </p>
          )}
        </div>
        <button onClick={openCreate} className="btn-primary">
          <Plus size={14} /> Ajouter un compte
        </button>
      </div>

      <div style={{ position: 'relative', maxWidth: '24rem', marginBottom: '1.25rem' }}>
        <Search size={14} color="var(--dim)" style={{ position: 'absolute', left: '0.8rem', top: '50%', transform: 'translateY(-50%)' }} />
        <input
          type="search"
          aria-label="Rechercher un compte"
          placeholder="Rechercher par nom ou email..."
          style={{ ...inputStyle, paddingLeft: '2.2rem' }}
          value={searchInput}
          onChange={e => setSearchInput(e.target.value)}
          onFocus={focusAccent}
          onBlur={blurAccent}
        />
      </div>

      {/* Phones: cards */}
      <div className="md:hidden flex flex-col" style={{ gap: '1px', border: '1px solid var(--border)', background: 'var(--border)' }}>
        {loading ? Array.from({ length: 3 }).map((_, i) => (
          <div key={i} style={{ background: 'var(--surface)', padding: '0.9rem' }}>
            <div style={{ height: '0.8rem', width: '50%', background: 'var(--border)', marginBottom: '0.5rem' }} />
            <div style={{ height: '0.7rem', width: '70%', background: 'var(--border)' }} />
          </div>
        )) : users?.data.length === 0 ? (
          <div style={{ background: 'var(--surface)', padding: '2rem', textAlign: 'center', fontSize: '0.85rem', color: 'var(--dim)' }}>Aucun compte trouvé.</div>
        ) : users?.data.map(u => {
          const { label, bg, color, Icon } = roleMeta[u.role];
          const isSelf = u.id === currentUser?.id;
          return (
            <div key={u.id} style={{ background: 'var(--surface)', padding: '0.9rem' }}>
              <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '0.5rem' }}>
                <div style={{ minWidth: 0 }}>
                  <p style={{ fontWeight: 600, color: 'var(--text)', fontSize: '0.85rem' }}>
                    {u.name}{isSelf && <span style={{ marginLeft: '0.4rem', fontSize: '0.65rem', color: 'var(--dim)', fontWeight: 400 }}>(vous)</span>}
                  </p>
                  <p style={{ fontSize: '0.75rem', color: 'var(--dim)', marginTop: '0.15rem', wordBreak: 'break-all' }}>{u.email}</p>
                </div>
                <div style={{ display: 'flex', gap: '0.15rem', flexShrink: 0 }}>
                  <button aria-label={`Modifier ${u.name}`} className="icon-btn" onClick={() => openEdit(u)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--dim)' }}><Pencil size={14} /></button>
                  <button aria-label={u.is_active ? 'Désactiver' : 'Réactiver'} className="icon-btn" disabled={isSelf} onClick={() => handleToggleActive(u)} style={{ background: 'none', border: 'none', cursor: isSelf ? 'not-allowed' : 'pointer', color: 'var(--dim)', opacity: isSelf ? 0.4 : 1 }}>
                    {u.is_active ? <Ban size={14} /> : <CheckCircle2 size={14} />}
                  </button>
                  <button aria-label={`Supprimer ${u.name}`} className="icon-btn" disabled={isSelf} onClick={() => handleDelete(u)} style={{ background: 'none', border: 'none', cursor: isSelf ? 'not-allowed' : 'pointer', color: 'var(--dim)', opacity: isSelf ? 0.4 : 1 }}><Trash2 size={14} /></button>
                </div>
              </div>
              <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap', marginTop: '0.55rem', alignItems: 'center' }}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem', fontSize: '0.62rem', fontWeight: 700, padding: '0.25rem 0.55rem', background: bg, color }}>
                  <Icon size={11} /> {label}
                </span>
                <span style={{
                  display: 'inline-flex', alignItems: 'center', gap: '0.3rem', fontSize: '0.62rem', fontWeight: 700, padding: '0.25rem 0.55rem',
                  background: u.is_active ? 'rgba(46,221,14,0.1)' : 'rgba(248,113,113,0.12)', color: u.is_active ? 'var(--accent)' : '#f87171',
                }}>
                  {u.is_active ? <CheckCircle2 size={11} /> : <Ban size={11} />} {u.is_active ? 'Actif' : 'Désactivé'}
                </span>
                <span style={{ fontSize: '0.68rem', color: 'var(--muted)' }}>Créé le {formatDate(u.created_at)}</span>
              </div>
            </div>
          );
        })}
      </div>

      <div className="hidden md:block" style={{ border: '1px solid var(--border)', overflowX: 'auto' }}>
        <table style={{ width: '100%', fontSize: '0.85rem', borderCollapse: 'collapse' }}>
          <thead>
            <tr style={{ background: 'var(--surface)', borderBottom: '1px solid var(--border)' }}>
              {['Nom', 'Email', 'Rôle', 'Statut', 'Créé le', ''].map(h => (
                <th key={h} style={{ textAlign: 'left', padding: '0.85rem 1.1rem', fontSize: '0.65rem', letterSpacing: '0.08em', textTransform: 'uppercase', color: 'var(--dim)' }}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {loading ? (
              Array.from({ length: 4 }).map((_, i) => (
                <tr key={i} style={{ borderBottom: '1px solid var(--border)' }}>
                  {Array.from({ length: 6 }).map((_, j) => (
                    <td key={j} style={{ padding: '0.85rem 1.1rem' }}>
                      <div style={{ height: '0.7rem', width: j === 0 ? '70%' : '50%', background: 'var(--border)' }} />
                    </td>
                  ))}
                </tr>
              ))
            ) : users?.data.length === 0 ? (
              <tr>
                <td colSpan={6} style={{ padding: '2.5rem', textAlign: 'center', fontSize: '0.85rem', color: 'var(--dim)' }}>
                  Aucun compte trouvé.
                </td>
              </tr>
            ) : users?.data.map(u => {
              const { label, bg, color, Icon } = roleMeta[u.role];
              const isSelf = u.id === currentUser?.id;
              return (
                <tr key={u.id} style={{ background: 'var(--surface)', borderBottom: '1px solid var(--border)' }}>
                  <td style={{ padding: '0.85rem 1.1rem', fontWeight: 600, color: 'var(--text)' }}>
                    {u.name}{isSelf && <span style={{ marginLeft: '0.5rem', fontSize: '0.65rem', color: 'var(--dim)', fontWeight: 400 }}>(vous)</span>}
                  </td>
                  <td style={{ padding: '0.85rem 1.1rem', fontSize: '0.78rem', color: 'var(--dim)' }}>{u.email}</td>
                  <td style={{ padding: '0.85rem 1.1rem' }}>
                    <span style={{
                      display: 'inline-flex', alignItems: 'center', gap: '0.3rem',
                      fontSize: '0.62rem', fontWeight: 700, padding: '0.25rem 0.55rem',
                      background: bg, color,
                    }}>
                      <Icon size={11} />
                      {label}
                    </span>
                  </td>
                  <td style={{ padding: '0.85rem 1.1rem' }}>
                    <span style={{
                      display: 'inline-flex', alignItems: 'center', gap: '0.3rem',
                      fontSize: '0.62rem', fontWeight: 700, padding: '0.25rem 0.55rem',
                      background: u.is_active ? 'rgba(46,221,14,0.1)' : 'rgba(248,113,113,0.12)',
                      color: u.is_active ? 'var(--accent)' : '#f87171',
                    }}>
                      {u.is_active ? <CheckCircle2 size={11} /> : <Ban size={11} />}
                      {u.is_active ? 'Actif' : 'Désactivé'}
                    </span>
                  </td>
                  <td style={{ padding: '0.85rem 1.1rem', fontSize: '0.78rem', color: 'var(--text)' }}>{formatDate(u.created_at)}</td>
                  <td style={{ padding: '0.85rem 1.1rem' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', justifyContent: 'flex-end' }}>
                      <button aria-label={`Modifier ${u.name}`} onClick={() => openEdit(u)} className="icon-btn" style={{ padding: '0.35rem', background: 'none', border: 'none', cursor: 'pointer', color: 'var(--dim)' }}
                        onMouseEnter={e => ((e.currentTarget as HTMLElement).style.color = 'var(--accent)')}
                        onMouseLeave={e => ((e.currentTarget as HTMLElement).style.color = 'var(--dim)')}>
                        <Pencil size={13} />
                      </button>
                      <button
                        onClick={() => handleToggleActive(u)}
                        disabled={isSelf}
                        title={u.is_active ? 'Désactiver' : 'Réactiver'}
                        className="icon-btn" style={{ padding: '0.35rem', background: 'none', border: 'none', cursor: isSelf ? 'not-allowed' : 'pointer', color: 'var(--dim)', opacity: isSelf ? 0.4 : 1 }}
                        onMouseEnter={e => !isSelf && ((e.currentTarget as HTMLElement).style.color = '#fbbf24')}
                        onMouseLeave={e => ((e.currentTarget as HTMLElement).style.color = 'var(--dim)')}>
                        {u.is_active ? <Ban size={13} /> : <CheckCircle2 size={13} />}
                      </button>
                      <button
                        aria-label={`Supprimer ${u.name}`}
                        onClick={() => handleDelete(u)}
                        disabled={isSelf}
                        className="icon-btn" style={{ padding: '0.35rem', background: 'none', border: 'none', cursor: isSelf ? 'not-allowed' : 'pointer', color: 'var(--dim)', opacity: isSelf ? 0.4 : 1 }}
                        onMouseEnter={e => !isSelf && ((e.currentTarget as HTMLElement).style.color = '#f87171')}
                        onMouseLeave={e => ((e.currentTarget as HTMLElement).style.color = 'var(--dim)')}>
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {users && <Pagination page={page} lastPage={users.last_page} onChange={setPage} />}

      {showModal && (
        <div className="admin-modal-overlay" style={{ position: 'fixed', inset: 0, zIndex: 50, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1rem', background: 'rgba(0,0,0,0.8)' }}>
          <div className="admin-modal" style={{ width: '100%', maxWidth: '28rem', maxHeight: '90vh', overflowY: 'auto', background: 'var(--surface)', border: '1px solid var(--border)' }}>
            <div style={{
              display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '1.1rem 1.5rem',
              position: 'sticky', top: 0, zIndex: 10, background: 'var(--surface)', borderBottom: '1px solid var(--border)',
            }}>
              <h3 style={{ fontSize: '1rem', fontWeight: 600, color: 'var(--text)' }}>
                {editing ? 'Modifier le compte' : 'Nouveau compte'}
              </h3>
              <button aria-label="Fermer" className="icon-btn" onClick={() => setShowModal(false)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--dim)' }}>
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleSave} style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              {error && (
                <div style={{ background: 'rgba(248,113,113,0.08)', border: '1px solid rgba(248,113,113,0.3)', padding: '0.7rem 0.9rem', fontSize: '0.78rem', color: '#f87171' }}>
                  {error}
                </div>
              )}
              <div>
                <label style={labelStyle}>Nom complet *</label>
                <input required style={inputStyle} value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
                  onFocus={focusAccent} onBlur={blurAccent} />
              </div>
              <div>
                <label style={labelStyle}>Email *</label>
                <input required type="email" style={inputStyle} value={form.email} onChange={e => setForm(f => ({ ...f, email: e.target.value }))}
                  onFocus={focusAccent} onBlur={blurAccent} />
              </div>
              <div>
                <label style={labelStyle}>{editing ? 'Nouveau mot de passe (laisser vide pour ne pas changer)' : 'Mot de passe *'}</label>
                <input required={!editing} type="password" minLength={8} style={inputStyle} value={form.password} onChange={e => setForm(f => ({ ...f, password: e.target.value }))}
                  onFocus={focusAccent} onBlur={blurAccent} />
              </div>
              <div>
                <label style={labelStyle}>Rôle *</label>
                <select
                  required
                  style={{ ...inputStyle, cursor: 'pointer' }}
                  value={form.role}
                  onChange={e => setForm(f => ({ ...f, role: e.target.value as 'admin' | 'employee' }))}
                  onFocus={focusAccent}
                  onBlur={blurAccent}
                  disabled={editing?.id === currentUser?.id}
                >
                  <option value="employee">Employé — accès complet sauf gestion des comptes</option>
                  <option value="admin">Administrateur — accès total</option>
                </select>
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', paddingTop: '0.5rem', flexWrap: 'wrap' }}>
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
