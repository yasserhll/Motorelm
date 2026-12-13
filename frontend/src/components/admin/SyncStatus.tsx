import { Cloud, CloudOff, RefreshCw, AlertTriangle, X, RotateCcw, Trash2, Clock } from 'lucide-react';
import { useSyncState, syncNow, retryFailed, discardFailed, refreshSnapshot } from '../../lib/offline/engine';
import { confirmDialog } from '../../lib/dialog';

function timeAgo(ts: number | null): string {
  if (!ts) return 'jamais';
  const s = Math.round((Date.now() - ts) / 1000);
  if (s < 60) return "à l'instant";
  if (s < 3600) return `il y a ${Math.round(s / 60)} min`;
  if (s < 86400) return `il y a ${Math.round(s / 3600)} h`;
  return new Date(ts).toLocaleString('fr-FR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
}

/** Small status pill (top bar / sidebar). Click opens the details panel. */
export function SyncIndicator({ onClick }: { onClick: () => void }) {
  const s = useSyncState();
  let color = 'var(--accent)';
  let label = 'En ligne';
  let Icon = Cloud;
  let spin = false;
  if (s.failed.length) { color = '#f87171'; label = `${s.failed.length} à vérifier`; Icon = AlertTriangle; }
  else if (s.syncing) { color = 'var(--accent)'; label = 'Synchronisation…'; Icon = RefreshCw; spin = true; }
  else if (!s.online) { color = '#fbbf24'; label = s.pending ? `Hors ligne · ${s.pending}` : 'Hors ligne'; Icon = CloudOff; }
  else if (s.pending) { color = '#fbbf24'; label = `${s.pending} en attente`; Icon = Clock; }

  return (
    <button
      onClick={onClick}
      aria-label={`État de la synchronisation : ${label}`}
      style={{
        display: 'inline-flex', alignItems: 'center', gap: '0.4rem', padding: '0.4rem 0.65rem', minHeight: '2.25rem',
        fontSize: '0.7rem', fontWeight: 600, color, background: 'var(--deep)', border: '1px solid var(--border)',
        cursor: 'pointer', whiteSpace: 'nowrap',
      }}
    >
      <Icon size={13} style={spin ? { animation: 'spin 0.9s linear infinite' } : undefined} />
      <span className="sync-label">{label}</span>
    </button>
  );
}

/** Explains the current mode at the top of every admin page when not fully synced. */
export function SyncBanner({ onDetails }: { onDetails: () => void }) {
  const s = useSyncState();
  if (s.online && !s.pending && !s.failed.length) return null;

  let tone = { bg: 'rgba(251,191,36,0.08)', border: 'rgba(251,191,36,0.3)', color: '#fbbf24' };
  let text: string;
  if (s.failed.length) {
    tone = { bg: 'rgba(248,113,113,0.08)', border: 'rgba(248,113,113,0.3)', color: '#f87171' };
    text = `${s.failed.length} modification(s) refusée(s) par le serveur — vérifiez-les.`;
  } else if (!s.online) {
    text = s.hasLocalData
      ? `Mode hors ligne — vous pouvez continuer à travailler. ${s.pending ? `${s.pending} modification(s) enregistrée(s) sur cet appareil, ` : 'Vos modifications seront enregistrées sur cet appareil et '}envoyée(s) automatiquement au retour de la connexion.`
      : 'Mode hors ligne — aucune donnée locale pour le moment. Connectez-vous une première fois à internet pour les télécharger.';
  } else {
    text = s.syncing ? `Envoi de ${s.pending} modification(s)…` : `${s.pending} modification(s) en attente d'envoi.`;
  }

  return (
    <div
      role="status"
      style={{
        display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap',
        padding: '0.7rem 0.9rem', marginBottom: '1.25rem', fontSize: '0.78rem', lineHeight: 1.5,
        background: tone.bg, border: `1px solid ${tone.border}`, color: tone.color,
      }}
    >
      {s.online ? <RefreshCw size={14} style={s.syncing ? { animation: 'spin 0.9s linear infinite' } : undefined} /> : <CloudOff size={14} />}
      <span style={{ flex: '1 1 14rem' }}>{text}</span>
      <button onClick={onDetails} style={{ background: 'none', border: `1px solid ${tone.border}`, color: tone.color, padding: '0.35rem 0.7rem', fontSize: '0.7rem', cursor: 'pointer', minHeight: '2rem' }}>
        Détails
      </button>
    </div>
  );
}

/** Full list of what's waiting / what failed, with actions. */
export function SyncPanel({ onClose }: { onClose: () => void }) {
  const s = useSyncState();

  const rowStyle: React.CSSProperties = {
    display: 'flex', alignItems: 'flex-start', gap: '0.6rem', padding: '0.7rem 0.85rem',
    borderBottom: '1px solid var(--border)', fontSize: '0.78rem',
  };
  const smallBtn: React.CSSProperties = {
    display: 'inline-flex', alignItems: 'center', gap: '0.3rem', padding: '0.35rem 0.6rem', minHeight: '2rem',
    fontSize: '0.68rem', background: 'none', border: '1px solid var(--border)', color: 'var(--dim)', cursor: 'pointer',
  };

  return (
    <div className="admin-modal-overlay" onClick={onClose} style={{ position: 'fixed', inset: 0, zIndex: 70, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1rem', background: 'rgba(0,0,0,0.8)' }}>
      <div className="admin-modal" onClick={e => e.stopPropagation()} style={{ width: '100%', maxWidth: '34rem', maxHeight: '90vh', overflowY: 'auto', background: 'var(--surface)', border: '1px solid var(--border)' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '1.1rem 1.5rem', position: 'sticky', top: 0, zIndex: 1, background: 'var(--surface)', borderBottom: '1px solid var(--border)' }}>
          <h3 style={{ fontSize: '1rem', fontWeight: 600, color: 'var(--text)' }}>Synchronisation</h3>
          <button onClick={onClose} aria-label="Fermer" className="icon-btn" style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--dim)' }}><X size={18} /></button>
        </div>

        <div style={{ padding: '1.25rem 1.5rem', display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem', alignItems: 'center', justifyContent: 'space-between' }}>
            <div style={{ fontSize: '0.8rem', color: 'var(--dim)', lineHeight: 1.6 }}>
              <div>
                Connexion : <strong style={{ color: s.online ? 'var(--accent)' : '#fbbf24' }}>{s.online ? 'disponible' : 'indisponible'}</strong>
              </div>
              <div>Dernière synchronisation : <span style={{ color: 'var(--text)' }}>{timeAgo(s.lastSync)}</span></div>
            </div>
            <button
              className="btn-primary"
              style={{ fontSize: '0.62rem', padding: '0.7rem 1.1rem' }}
              disabled={s.syncing}
              onClick={() => { void syncNow().then(() => refreshSnapshot()); }}
            >
              <RefreshCw size={13} style={s.syncing ? { animation: 'spin 0.9s linear infinite' } : undefined} />
              {s.syncing ? 'En cours…' : 'Synchroniser'}
            </button>
          </div>

          {!s.online && (
            <p style={{ fontSize: '0.75rem', color: 'var(--dim)', lineHeight: 1.6 }}>
              Pas de connexion : continuez à travailler normalement. Tout est enregistré sur cet appareil (même si vous fermez l'application) et sera
              envoyé automatiquement, dans l'ordre, dès que la connexion revient.
            </p>
          )}

          {s.failed.length > 0 && (
            <section>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem', flexWrap: 'wrap', marginBottom: '0.6rem' }}>
                <h4 style={{ fontSize: '0.75rem', fontWeight: 700, color: '#f87171', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                  Refusées par le serveur ({s.failed.length})
                </h4>
                <div style={{ display: 'flex', gap: '0.4rem' }}>
                  <button style={smallBtn} onClick={() => retryFailed()}><RotateCcw size={12} /> Tout réessayer</button>
                  <button style={smallBtn} onClick={() => { void confirmDialog({ title: 'Abandonner ces modifications ?', message: 'Les modifications refusées par le serveur seront définitivement abandonnées.', confirmLabel: 'Tout abandonner' }).then(ok => { if (ok) void discardFailed(); }); }}><Trash2 size={12} /> Tout abandonner</button>
                </div>
              </div>
              <div style={{ border: '1px solid rgba(248,113,113,0.3)' }}>
                {s.failed.map(op => (
                  <div key={op.id} style={rowStyle}>
                    <AlertTriangle size={14} color="#f87171" style={{ flexShrink: 0, marginTop: '0.15rem' }} />
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <p style={{ color: 'var(--text)', wordBreak: 'break-word' }}>{op.label}</p>
                      <p style={{ color: '#f87171', fontSize: '0.72rem', marginTop: '0.2rem' }}>{op.error}</p>
                    </div>
                    <div style={{ display: 'flex', gap: '0.3rem', flexShrink: 0 }}>
                      <button style={smallBtn} aria-label="Réessayer" title="Réessayer" onClick={() => retryFailed(op.id)}><RotateCcw size={12} /></button>
                      <button style={smallBtn} aria-label="Abandonner" title="Abandonner" onClick={() => discardFailed(op.id)}><Trash2 size={12} /></button>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          <section>
            <h4 style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--dim)', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: '0.6rem' }}>
              En attente d'envoi ({s.pending})
            </h4>
            {s.pending === 0 ? (
              <p style={{ fontSize: '0.8rem', color: 'var(--muted)' }}>Tout est synchronisé ✓</p>
            ) : (
              <div style={{ border: '1px solid var(--border)' }}>
                {s.pendingOps.map(op => (
                  <div key={op.id} style={rowStyle}>
                    <Clock size={14} color="#fbbf24" style={{ flexShrink: 0, marginTop: '0.15rem' }} />
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <p style={{ color: 'var(--text)', wordBreak: 'break-word' }}>{op.label}</p>
                      <p style={{ color: 'var(--muted)', fontSize: '0.7rem', marginTop: '0.15rem' }}>{timeAgo(op.createdAt)}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
