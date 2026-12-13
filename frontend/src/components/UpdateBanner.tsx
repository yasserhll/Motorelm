import { useEffect, useRef, useState } from 'react';
import { RefreshCw, Sparkles } from 'lucide-react';
import { applyUpdate, startUpdateWatcher, useUpdateAvailable } from '../lib/appUpdate';

const SECONDS = 5;

/**
 * Bottom banner shown once when a new version is deployed: a button to
 * update now and a 5 s countdown (animated bar + ring) after which the page
 * updates by itself. The countdown pauses while the user is typing in a
 * field, so nothing being written is lost.
 */
export default function UpdateBanner() {
  const update = useUpdateAvailable();
  const [left, setLeft] = useState(SECONDS * 1000);
  const [paused, setPaused] = useState(false);
  const [updating, setUpdating] = useState(false);
  const last = useRef<number | null>(null);

  useEffect(() => { startUpdateWatcher(); }, []);

  // Pause while a form field has focus
  useEffect(() => {
    if (!update) return;
    const sync = () => {
      const el = document.activeElement as HTMLElement | null;
      setPaused(!!el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || el.isContentEditable));
    };
    const later = () => setTimeout(sync, 0);
    sync();
    document.addEventListener('focusin', sync);
    document.addEventListener('focusout', later);
    return () => { document.removeEventListener('focusin', sync); document.removeEventListener('focusout', later); };
  }, [update]);

  // Countdown (requestAnimationFrame: smooth bar, exact timing)
  useEffect(() => {
    if (!update || updating || paused) { last.current = null; return; }
    let raf = 0;
    const tick = (now: number) => {
      if (last.current !== null) setLeft(l => Math.max(0, l - (now - last.current!)));
      last.current = now;
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [update, updating, paused]);

  useEffect(() => {
    if (update && left <= 0 && !updating) { setUpdating(true); void applyUpdate(); }
  }, [left, update, updating]);

  if (!update) return null;

  const now = () => { setUpdating(true); void applyUpdate(); };
  const progress = left / (SECONDS * 1000);          // 1 → 0
  const secs = Math.ceil(left / 1000);
  const R = 15, C = 2 * Math.PI * R;

  return (
    <div
      role="status"
      aria-live="polite"
      style={{
        position: 'fixed', left: 0, right: 0, bottom: 0, zIndex: 90,
        background: 'rgba(12, 15, 12, 0.97)', backdropFilter: 'blur(8px)',
        borderTop: '1px solid var(--accent)', boxShadow: '0 -10px 30px rgba(0,0,0,0.45)',
        animation: 'updateBarIn 0.45s cubic-bezier(0.22, 1, 0.36, 1)',
        paddingBottom: 'env(safe-area-inset-bottom)',
      }}
    >
      {/* progress bar draining from left to right */}
      <div style={{ position: 'absolute', top: 0, left: 0, height: '3px', width: `${progress * 100}%`, background: 'var(--accent)', boxShadow: '0 0 12px var(--accent)', transition: paused ? 'none' : undefined }} />

      <div style={{ maxWidth: '72rem', margin: '0 auto', padding: '0.85rem 1.25rem', display: 'flex', alignItems: 'center', gap: '1rem', flexWrap: 'wrap' }}>
        {/* countdown ring */}
        <div style={{ position: 'relative', width: 38, height: 38, flexShrink: 0 }}>
          <svg width="38" height="38" viewBox="0 0 38 38" style={{ transform: 'rotate(-90deg)' }}>
            <circle cx="19" cy="19" r={R} fill="none" stroke="var(--border)" strokeWidth="3" />
            <circle cx="19" cy="19" r={R} fill="none" stroke="var(--accent)" strokeWidth="3" strokeLinecap="round"
              strokeDasharray={C} strokeDashoffset={C * (1 - progress)} />
          </svg>
          <span style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.85rem', fontWeight: 700, color: 'var(--text)', fontVariantNumeric: 'tabular-nums' }}>
            {updating ? <RefreshCw size={15} style={{ animation: 'spin 0.8s linear infinite' }} /> : secs}
          </span>
        </div>

        <div style={{ flex: '1 1 14rem', minWidth: 0 }}>
          <p style={{ margin: 0, fontSize: '0.9rem', fontWeight: 600, color: 'var(--text)', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
            <Sparkles size={15} style={{ color: 'var(--accent)' }} /> Nouvelle version disponible
          </p>
          <p style={{ margin: '0.15rem 0 0', fontSize: '0.78rem', color: 'var(--dim)' }}>
            {updating ? 'Mise à jour en cours…'
              : paused ? 'Mise à jour en pause pendant votre saisie.'
              : `La page sera mise à jour automatiquement dans ${secs} seconde${secs > 1 ? 's' : ''}.`}
          </p>
        </div>

        <button type="button" className="btn-primary" onClick={now} disabled={updating}
          style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem', whiteSpace: 'nowrap', opacity: updating ? 0.7 : 1 }}>
          <RefreshCw size={15} style={updating ? { animation: 'spin 0.8s linear infinite' } : undefined} />
          Mettre à jour maintenant
        </button>
      </div>
    </div>
  );
}
