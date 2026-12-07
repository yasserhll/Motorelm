import { CloudOff } from 'lucide-react';

/** Marks a record changed on this device and not yet sent to the server. */
export default function PendingBadge({ show }: { show?: boolean }) {
  if (!show) return null;
  return (
    <span
      title="Modification enregistrée sur cet appareil — elle sera envoyée automatiquement dès le retour de la connexion."
      style={{
        display: 'inline-flex', alignItems: 'center', gap: '0.25rem', whiteSpace: 'nowrap',
        fontSize: '0.6rem', fontWeight: 700, padding: '0.15rem 0.45rem',
        background: 'rgba(251,191,36,0.12)', color: '#fbbf24',
      }}
    >
      <CloudOff size={10} /> En attente
    </span>
  );
}
