import { useState } from 'react';
import { Download, Share, Smartphone } from 'lucide-react';
import { promptInstall, useInstallState } from '../../lib/install';

/** "Installer l'application" button / instructions. Hidden once installed. */
export default function InstallApp({ variant = 'sidebar' }: { variant?: 'sidebar' | 'card' }) {
  const state = useInstallState();
  const [help, setHelp] = useState(false);
  if (state === 'installed') return null;

  const card = variant === 'card';
  const btn = card
    ? { display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem', width: '100%', padding: '0.7rem', fontSize: '0.85rem', fontWeight: 600, color: 'var(--accent)', background: 'transparent', border: '1px solid var(--accent)', borderRadius: '0.5rem', cursor: 'pointer' }
    : { display: 'flex', alignItems: 'center', gap: '0.75rem', padding: '0.55rem 0.85rem', width: '100%', fontSize: '0.78rem', fontWeight: 600, color: 'var(--accent)', background: 'transparent', border: 'none', cursor: 'pointer', textAlign: 'left' as const };
  const note = { fontSize: '0.72rem', color: 'var(--muted)', lineHeight: 1.5, padding: card ? '0.5rem 0 0' : '0 0.85rem 0.4rem 2.6rem' };

  const onClick = async () => {
    if (state === 'ready') { await promptInstall(); return; }
    setHelp(h => !h);
  };

  return (
    <div style={card ? { marginTop: '1.25rem' } : undefined}>
      <button type="button" style={btn} onClick={() => void onClick()}>
        {state === 'ios' ? <Smartphone size={16} /> : <Download size={16} />}
        Installer l'application
      </button>
      {help && state === 'ios' && (
        <p style={note}>
          Dans Safari : touchez <Share size={12} style={{ verticalAlign: '-2px' }} /> <b>Partager</b>, puis
          « <b>Sur l'écran d'accueil</b> » et « Ajouter ». Ouvrez ensuite MOTORELM depuis l'icône.
        </p>
      )}
      {help && state === 'manual' && (
        <p style={note}>
          Ouvrez le menu du navigateur <b>⋮</b> puis « <b>Installer l'application</b> » ou
          « <b>Ajouter à l'écran d'accueil</b> ». Utilisez Chrome sur Android (pas un navigateur
          intégré à Facebook, Instagram ou WhatsApp).
        </p>
      )}
    </div>
  );
}
