import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell, BellOff, MessageSquare, ShoppingBag, Volume2, VolumeX, X } from 'lucide-react';
import {
  dismissToast, requestNotificationPermission, setSoundEnabled, useLiveNotifications, type LiveToast,
} from '../../lib/liveNotifications';

const TOAST_MS = 12_000;

function Toast({ t }: { t: LiveToast }) {
  const navigate = useNavigate();
  useEffect(() => {
    const id = setTimeout(() => dismissToast(t.key), TOAST_MS);
    return () => clearTimeout(id);
  }, [t.key]);
  const Icon = t.kind === 'order' ? ShoppingBag : MessageSquare;
  return (
    <div
      role="status"
      onClick={() => { dismissToast(t.key); navigate(t.url); }}
      style={{
        display: 'flex', gap: '0.8rem', alignItems: 'flex-start', cursor: 'pointer',
        background: 'var(--surface)', border: '1px solid var(--accent)', borderLeftWidth: '3px',
        padding: '0.85rem 0.9rem', boxShadow: '0 10px 30px rgba(0,0,0,0.5)',
        animation: 'fadeUp 0.25s ease', width: '100%',
      }}
    >
      <Icon size={18} style={{ color: 'var(--accent)', flexShrink: 0, marginTop: '0.1rem' }} />
      <div style={{ flex: 1, minWidth: 0 }}>
        <p style={{ fontSize: '0.82rem', fontWeight: 700, color: 'var(--text)' }}>{t.title}</p>
        <p style={{ fontSize: '0.76rem', color: 'var(--dim)', marginTop: '0.2rem', overflowWrap: 'anywhere' }}>{t.body}</p>
        <p style={{ fontSize: '0.68rem', color: 'var(--accent)', marginTop: '0.35rem' }}>Cliquer pour ouvrir</p>
      </div>
      <button
        aria-label="Fermer"
        onClick={e => { e.stopPropagation(); dismissToast(t.key); }}
        style={{ background: 'none', border: 'none', color: 'var(--muted)', cursor: 'pointer', padding: '0.1rem' }}
      >
        <X size={15} />
      </button>
    </div>
  );
}

/** Stack of live toasts (new orders / messages), bottom-right. */
export function LiveToasts() {
  const { toasts } = useLiveNotifications();
  if (!toasts.length) return null;
  return (
    <div
      aria-live="polite"
      style={{
        position: 'fixed', right: '1rem', bottom: '1rem', zIndex: 80,
        display: 'flex', flexDirection: 'column', gap: '0.6rem',
        width: 'min(22rem, calc(100vw - 2rem))',
      }}
    >
      {toasts.map(t => <Toast key={t.key} t={t} />)}
    </div>
  );
}

/** Sound + system-notification toggles, shown in the admin sidebar. */
export function LiveSettings() {
  const { sound, permission } = useLiveNotifications();
  const btn = {
    display: 'flex', alignItems: 'center', gap: '0.75rem', padding: '0.55rem 0.85rem', width: '100%',
    fontSize: '0.78rem', color: 'var(--dim)', background: 'transparent', border: 'none',
    cursor: 'pointer', textAlign: 'left' as const,
  };
  return (
    <>
      <button style={btn} onClick={() => setSoundEnabled(!sound)}>
        {sound ? <Volume2 size={16} /> : <VolumeX size={16} />}
        {sound ? 'Son des alertes : activé' : 'Son des alertes : coupé'}
      </button>
      {permission === 'default' && (
        <button style={{ ...btn, color: 'var(--accent)' }} onClick={() => void requestNotificationPermission()}>
          <Bell size={16} />
          Activer les notifications
        </button>
      )}
      {permission === 'denied' && (
        <p style={{ ...btn, cursor: 'default' }} title="Autorisez les notifications dans les réglages du navigateur pour ce site">
          <BellOff size={16} />
          Notifications bloquées
        </p>
      )}
    </>
  );
}

/** Small counter badge for the sidebar links. */
export function CountBadge({ n }: { n: number }) {
  if (!n) return null;
  return (
    <span
      aria-label={`${n} nouveau(x)`}
      style={{
        marginLeft: 'auto', minWidth: '1.25rem', height: '1.25rem', padding: '0 0.35rem',
        borderRadius: '999px', background: 'var(--accent)', color: '#0c0f0c',
        fontSize: '0.68rem', fontWeight: 700, display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
      }}
    >
      {n > 99 ? '99+' : n}
    </span>
  );
}
