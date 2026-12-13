import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell, BellOff, BellRing, MessageSquare, ShoppingBag, Smartphone, Volume2, VolumeX, X } from 'lucide-react';
import { dismissToast, setSoundEnabled, useLiveNotifications, type LiveToast } from '../../lib/liveNotifications';
import { disablePush, enablePush, getPushStatus, testPush, type PushStatus } from '../../lib/push';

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

/** Sound + push-notification controls, shown in the admin sidebar. */
export function LiveSettings() {
  const { sound } = useLiveNotifications();
  const [push, setPush] = useState<PushStatus | null>(null);
  const [busy, setBusy] = useState(false);
  const [info, setInfo] = useState<string | null>(null);

  useEffect(() => { void getPushStatus().then(setPush); }, []);

  const btn = {
    display: 'flex', alignItems: 'center', gap: '0.75rem', padding: '0.55rem 0.85rem', width: '100%',
    fontSize: '0.78rem', color: 'var(--dim)', background: 'transparent', border: 'none',
    cursor: 'pointer', textAlign: 'left' as const,
  };
  const note = { fontSize: '0.7rem', color: 'var(--muted)', padding: '0 0.85rem 0.4rem 2.6rem', lineHeight: 1.4 };

  const enable = async () => {
    setBusy(true); setInfo(null);
    try {
      const st = await enablePush();
      setPush(st);
      if (st === 'on') setInfo('Activées : vous serez alerté même application fermée.');
      else if (st === 'denied') setInfo('Refusé : autorisez les notifications dans les réglages du navigateur.');
    } catch {
      setInfo('Activation impossible pour le moment. Réessayez.');
    } finally { setBusy(false); }
  };
  const test = async () => {
    setBusy(true); setInfo(null);
    try { setInfo(await testPush()); } catch { setInfo('Envoi impossible (connexion ?).'); } finally { setBusy(false); }
  };
  const disable = async () => {
    setBusy(true); setInfo(null);
    try { await disablePush(); setPush(await getPushStatus()); } finally { setBusy(false); }
  };

  return (
    <>
      <button style={btn} onClick={() => setSoundEnabled(!sound)}>
        {sound ? <Volume2 size={16} /> : <VolumeX size={16} />}
        {sound ? 'Son des alertes : activé' : 'Son des alertes : coupé'}
      </button>

      {push === 'off' && (
        <button style={{ ...btn, color: 'var(--accent)', fontWeight: 600 }} disabled={busy} onClick={() => void enable()}>
          <Bell size={16} />
          {busy ? 'Activation…' : 'Activer les notifications'}
        </button>
      )}
      {push === 'on' && (
        <>
          <div style={{ ...btn, cursor: 'default', color: 'var(--accent)' }}>
            <BellRing size={16} />
            Notifications activées
          </div>
          <div style={{ display: 'flex', gap: '0.5rem', padding: '0 0.85rem 0.3rem 2.6rem' }}>
            <button onClick={() => void test()} disabled={busy} style={{ ...btn, width: 'auto', padding: '0.2rem 0', textDecoration: 'underline' }}>Tester</button>
            <button onClick={() => void disable()} disabled={busy} style={{ ...btn, width: 'auto', padding: '0.2rem 0', textDecoration: 'underline' }}>Désactiver</button>
          </div>
        </>
      )}
      {push === 'ios-install' && (
        <>
          <div style={{ ...btn, cursor: 'default' }}><Smartphone size={16} />Notifications sur iPhone</div>
          <p style={note}>Dans Safari : bouton Partager → « Sur l'écran d'accueil », puis ouvrez MOTORELM depuis l'icône et activez les notifications.</p>
        </>
      )}
      {push === 'denied' && (
        <>
          <div style={{ ...btn, cursor: 'default' }}><BellOff size={16} />Notifications bloquées</div>
          <p style={note}>Autorisez les notifications pour motorelm.com dans les réglages du navigateur, puis rechargez.</p>
        </>
      )}
      {push === 'unsupported' && (
        <p style={{ ...note, paddingLeft: '0.85rem' }}>Ce navigateur ne gère pas les notifications push.</p>
      )}
      {info && <p style={note}>{info}</p>}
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
