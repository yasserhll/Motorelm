import { useEffect, useState, type ReactNode } from 'react';
import { Bell, BellOff, BellRing, Download, ExternalLink, Volume2, VolumeX } from 'lucide-react';
import { setSoundEnabled, useLiveNotifications } from '../../lib/liveNotifications';
import { disablePush, enablePush, getPushStatus, testPush, type PushStatus } from '../../lib/push';
import { promptInstall, useInstallState } from '../../lib/install';

/**
 * Compact row of icon buttons at the bottom of the admin sidebar:
 * install app · alert sound · device notifications · open the public site.
 * Details / options only appear under the row when an icon is tapped.
 */
function IconBtn({ label, onClick, active, href, children }: {
  label: string; onClick?: () => void; active?: boolean; href?: string; children: ReactNode;
}) {
  const style = {
    display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: '2.25rem', height: '2.25rem',
    borderRadius: '0.55rem', border: `1px solid ${active ? 'var(--accent)' : 'var(--border)'}`,
    background: 'transparent', color: active ? 'var(--accent)' : 'var(--dim)', cursor: 'pointer',
    transition: 'color 0.2s ease, border-color 0.2s ease', textDecoration: 'none',
  } as const;
  const hover = (on: boolean) => (e: React.MouseEvent<HTMLElement>) => {
    if (!active) e.currentTarget.style.color = on ? 'var(--text)' : 'var(--dim)';
  };
  return href ? (
    <a href={href} target="_blank" rel="noreferrer" title={label} aria-label={label} style={style}
      onMouseEnter={hover(true)} onMouseLeave={hover(false)}>{children}</a>
  ) : (
    <button type="button" title={label} aria-label={label} onClick={onClick} style={style}
      onMouseEnter={hover(true)} onMouseLeave={hover(false)}>{children}</button>
  );
}

export default function SidebarTools() {
  const { sound } = useLiveNotifications();
  const install = useInstallState();
  const [push, setPush] = useState<PushStatus | null>(null);
  const [panel, setPanel] = useState<null | 'install' | 'push'>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => { void getPushStatus().then(setPush); }, []);
  // Transient messages disappear by themselves
  useEffect(() => {
    if (!info) return;
    const id = setTimeout(() => setInfo(null), 6000);
    return () => clearTimeout(id);
  }, [info]);

  const toggle = (p: 'install' | 'push') => { setInfo(null); setPanel(cur => (cur === p ? null : p)); };

  const onInstall = async () => {
    if (install === 'ready') { setPanel(null); await promptInstall(); return; }
    toggle('install');
  };

  const onPush = async () => {
    if (push === 'off') {
      setBusy(true); setPanel(null);
      try {
        const st = await enablePush();
        setPush(st);
        setInfo(st === 'on' ? 'Notifications activées sur cet appareil.' : st === 'denied' ? 'Notifications refusées par le navigateur.' : null);
      } catch { setInfo('Activation impossible pour le moment.'); } finally { setBusy(false); }
      return;
    }
    toggle('push');
  };

  const test = async () => {
    setBusy(true);
    try { setInfo(await testPush()); } catch { setInfo('Envoi impossible (connexion ?).'); } finally { setBusy(false); setPanel(null); }
  };
  const disable = async () => {
    setBusy(true);
    try { await disablePush(); setPush(await getPushStatus()); setInfo('Notifications désactivées sur cet appareil.'); }
    finally { setBusy(false); setPanel(null); }
  };

  const pushLabel = push === 'on' ? 'Notifications activées' : push === 'off' ? 'Activer les notifications'
    : push === 'denied' ? 'Notifications bloquées' : push === 'ios-install' ? 'Notifications (iPhone)' : 'Notifications';
  const PushIcon = push === 'on' ? BellRing : push === 'denied' || push === 'unsupported' ? BellOff : Bell;

  const note = { fontSize: '0.72rem', color: 'var(--muted)', lineHeight: 1.45, margin: '0.5rem 0.25rem 0' } as const;
  const link = { background: 'none', border: 'none', padding: 0, color: 'var(--accent)', cursor: 'pointer', fontSize: '0.72rem', textDecoration: 'underline' } as const;

  return (
    <div style={{ padding: '0.35rem 0.6rem 0.5rem' }}>
      <div style={{ display: 'flex', gap: '0.45rem' }}>
        {install !== 'installed' && (
          <IconBtn label="Installer l'application" onClick={() => void onInstall()} active={panel === 'install'}>
            <Download size={16} />
          </IconBtn>
        )}
        <IconBtn label={sound ? 'Son des alertes : activé' : 'Son des alertes : coupé'} onClick={() => setSoundEnabled(!sound)}>
          {sound ? <Volume2 size={16} /> : <VolumeX size={16} />}
        </IconBtn>
        <IconBtn label={busy ? 'Patientez…' : pushLabel} onClick={() => void onPush()} active={push === 'on'}>
          <PushIcon size={16} />
        </IconBtn>
        <IconBtn label="Voir le site" href="/">
          <ExternalLink size={16} />
        </IconBtn>
      </div>

      {panel === 'install' && install === 'ios' && (
        <p style={note}>Safari : <b>Partager</b> → « <b>Sur l'écran d'accueil</b> », puis ouvrez MOTORELM depuis l'icône.</p>
      )}
      {panel === 'install' && install === 'manual' && (
        <p style={note}>Menu du navigateur <b>⋮</b> → « <b>Installer l'application</b> » (dans Chrome, pas depuis WhatsApp/Facebook).</p>
      )}
      {panel === 'push' && push === 'on' && (
        <p style={note}>
          Notifications activées.{' '}
          <button type="button" style={link} disabled={busy} onClick={() => void test()}>Tester</button>{' · '}
          <button type="button" style={link} disabled={busy} onClick={() => void disable()}>Désactiver</button>
        </p>
      )}
      {panel === 'push' && push === 'denied' && (
        <p style={note}>Autorisez les notifications pour motorelm.com dans les réglages du navigateur, puis rechargez.</p>
      )}
      {panel === 'push' && push === 'ios-install' && (
        <p style={note}>Sur iPhone, installez d'abord l'application (icône <Download size={11} style={{ verticalAlign: '-1px' }} />), puis activez les notifications depuis l'icône.</p>
      )}
      {panel === 'push' && push === 'unsupported' && (
        <p style={note}>Ce navigateur ne gère pas les notifications push.</p>
      )}
      {info && <p style={note}>{info}</p>}
    </div>
  );
}
