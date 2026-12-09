import { useEffect, useState } from 'react';

/** Gleiche Grenze wie im CSS: ab hier Querformat mit zwei Spalten (PC/Tablet). */
export const WIDE_QUERY = '(min-width: 860px) and (orientation: landscape)';

export function useWide() {
  const get = () => typeof window !== 'undefined' && !!window.matchMedia?.(WIDE_QUERY).matches;
  const [wide, setWide] = useState(get);
  useEffect(() => {
    const mq = window.matchMedia?.(WIDE_QUERY);
    if (!mq) return undefined;
    const on = () => setWide(mq.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);
  return wide;
}
