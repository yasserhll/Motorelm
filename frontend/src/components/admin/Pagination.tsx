import { ChevronLeft, ChevronRight } from 'lucide-react';

interface Props {
  page: number;
  lastPage: number;
  onChange: (page: number) => void;
}

/** Compact pagination: ‹ 1 … 4 5 6 … 12 › — never overflows on small screens. */
export default function Pagination({ page, lastPage, onChange }: Props) {
  if (lastPage <= 1) return null;

  const pages: (number | '…')[] = [];
  const window = new Set([1, lastPage, page - 1, page, page + 1]);
  for (let p = 1; p <= lastPage; p++) {
    if (window.has(p)) pages.push(p);
    else if (pages[pages.length - 1] !== '…') pages.push('…');
  }

  const btn = (active: boolean, disabled = false): React.CSSProperties => ({
    minWidth: '2.25rem', height: '2.25rem', padding: '0 0.5rem', fontSize: '0.75rem',
    border: '1px solid var(--border)', cursor: disabled ? 'not-allowed' : 'pointer',
    display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
    background: active ? 'var(--accent)' : 'var(--surface)',
    color: active ? 'var(--deep)' : 'var(--dim)',
    opacity: disabled ? 0.4 : 1,
  });

  return (
    <nav aria-label="Pagination" style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem', marginTop: '1.25rem', alignItems: 'center' }}>
      <button aria-label="Page précédente" disabled={page <= 1} onClick={() => onChange(page - 1)} style={btn(false, page <= 1)}>
        <ChevronLeft size={14} />
      </button>
      {pages.map((p, i) =>
        p === '…' ? (
          <span key={`gap-${i}`} style={{ color: 'var(--muted)', fontSize: '0.75rem', padding: '0 0.2rem' }}>…</span>
        ) : (
          <button key={p} aria-current={p === page ? 'page' : undefined} onClick={() => onChange(p)} style={btn(p === page)}>
            {p}
          </button>
        ),
      )}
      <button aria-label="Page suivante" disabled={page >= lastPage} onClick={() => onChange(page + 1)} style={btn(false, page >= lastPage)}>
        <ChevronRight size={14} />
      </button>
    </nav>
  );
}
