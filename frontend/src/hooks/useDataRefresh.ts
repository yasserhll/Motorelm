import { useEffect, useRef } from 'react';
import { onDataChanged } from '../lib/offline/engine';

/**
 * Re-runs `refetch` (silently) whenever the offline engine reports that the
 * data may have changed: sync finished, connection back, change saved offline…
 */
export function useDataRefresh(refetch: (silent?: boolean) => void) {
  const ref = useRef(refetch);
  useEffect(() => { ref.current = refetch; }, [refetch]);
  useEffect(() => onDataChanged(() => ref.current(true)), []);
}
