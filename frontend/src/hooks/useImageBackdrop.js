import { useEffect, useState } from 'react';
import { analyzeImageBackdrop, getCachedBackdrop } from '@/lib/productMeta';

/**
 * Resolves the backdrop of a photo — 'white' | 'transparent' | 'other' —
 * for the framed studio-card treatment. Returns null while the (cached,
 * one-time) analysis is still in flight, which callers read as "assume the
 * manifest / photo pack says white" so nothing flickers on first paint.
 */
export default function useImageBackdrop(src) {
  const [backdrop, setBackdrop] = useState(() => getCachedBackdrop(src));

  useEffect(() => {
    if (!src) {
      setBackdrop(null);
      return undefined;
    }
    const cached = getCachedBackdrop(src);
    if (cached) {
      setBackdrop(cached);
      return undefined;
    }
    let alive = true;
    analyzeImageBackdrop(src).then((result) => {
      if (alive) setBackdrop(result);
    });
    return () => {
      alive = false;
    };
  }, [src]);

  return backdrop;
}
