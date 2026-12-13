import { useEffect, useRef } from 'react';
import { AlertTriangle, CheckCircle2, Trash2 } from 'lucide-react';
import { closeDialog, useDialogs, type DialogRequest } from '../../lib/dialog';

const TONE = {
  danger: { color: '#f87171', bg: 'rgba(248,113,113,0.12)', btn: '#dc2626' },
  warning: { color: '#fbbf24', bg: 'rgba(251,191,36,0.12)', btn: 'var(--accent)' },
  default: { color: 'var(--accent)', bg: 'rgba(46,221,14,0.12)', btn: 'var(--accent)' },
};

function Dialog({ d }: { d: DialogRequest }) {
  const okRef = useRef<HTMLButtonElement>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);
  const t = TONE[d.tone];
  const Icon = d.kind === 'confirm' && d.tone === 'danger' ? Trash2 : AlertTriangle;

  useEffect(() => {
    // Deletions: keyboard focus on « Annuler » so Enter never deletes by accident
    (d.kind === 'confirm' && d.tone === 'danger' ? cancelRef : okRef).current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { e.preventDefault(); closeDialog(d.id, false); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [d.id, d.kind, d.tone]);

  return (
    <div
      onMouseDown={e => { if (e.target === e.currentTarget) closeDialog(d.id, false); }}
      style={{
        position: 'fixed', inset: 0, zIndex: 100, display: 'flex', alignItems: 'center', justifyContent: 'center',
        padding: '1rem', background: 'rgba(0,0,0,0.72)', backdropFilter: 'blur(3px)', animation: 'dlgFade 0.15s ease',
      }}
    >
      <div
        role="alertdialog" aria-modal="true" aria-labelledby={`dlg-t-${d.id}`} aria-describedby={`dlg-m-${d.id}`}
        style={{
          width: '100%', maxWidth: '25rem', background: 'var(--surface)', border: '1px solid var(--border)',
          borderRadius: '0.85rem', boxShadow: '0 24px 60px rgba(0,0,0,0.55)', padding: '1.5rem',
          animation: 'dlgPop 0.2s cubic-bezier(0.22, 1, 0.36, 1)',
        }}
      >
        <div style={{ display: 'flex', gap: '0.9rem', alignItems: 'flex-start' }}>
          <div style={{ flexShrink: 0, width: '2.6rem', height: '2.6rem', borderRadius: '50%', background: t.bg, color: t.color, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <Icon size={19} />
          </div>
          <div style={{ minWidth: 0 }}>
            <h3 id={`dlg-t-${d.id}`} style={{ fontSize: '1rem', fontWeight: 650, color: 'var(--text)', marginBottom: '0.35rem' }}>{d.title}</h3>
            {d.message && <p id={`dlg-m-${d.id}`} style={{ fontSize: '0.85rem', color: 'var(--dim)', lineHeight: 1.5, wordBreak: 'break-word' }}>{d.message}</p>}
            {d.detail && <p style={{ fontSize: '0.78rem', color: 'var(--muted)', lineHeight: 1.5, marginTop: '0.5rem' }}>{d.detail}</p>}
          </div>
        </div>
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.6rem', marginTop: '1.4rem', flexWrap: 'wrap' }}>
          {d.kind === 'confirm' && (
            <button ref={cancelRef} type="button" onClick={() => closeDialog(d.id, false)}
              style={{ padding: '0.6rem 1.1rem', fontSize: '0.83rem', fontWeight: 600, background: 'transparent', color: 'var(--dim)', border: '1px solid var(--border)', borderRadius: '0.55rem', cursor: 'pointer' }}>
              {d.cancelLabel}
            </button>
          )}
          <button ref={okRef} type="button" onClick={() => closeDialog(d.id, true)}
            style={{ padding: '0.6rem 1.2rem', fontSize: '0.83rem', fontWeight: 700, background: t.btn, color: d.tone === 'danger' ? '#fff' : 'var(--deep)', border: 'none', borderRadius: '0.55rem', cursor: 'pointer' }}>
            {d.confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

/** Renders in-app confirmations, error boxes and the short success toast. */
export default function DialogHost() {
  const { dialogs, toast } = useDialogs();
  const top = dialogs[dialogs.length - 1];
  return (
    <>
      {top && <Dialog key={top.id} d={top} />}
      {toast && (
        <div role="status" key={toast.id}
          style={{
            position: 'fixed', left: '50%', bottom: '1.5rem', transform: 'translateX(-50%)', zIndex: 101,
            display: 'flex', alignItems: 'center', gap: '0.5rem', padding: '0.65rem 1rem', fontSize: '0.83rem',
            background: 'var(--surface)', color: 'var(--text)', border: '1px solid var(--accent)', borderRadius: '0.6rem',
            boxShadow: '0 10px 30px rgba(0,0,0,0.45)', animation: 'fadeUp 0.25s ease',
          }}>
          <CheckCircle2 size={16} style={{ color: 'var(--accent)' }} /> {toast.text}
        </div>
      )}
    </>
  );
}
