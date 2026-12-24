import { useEffect, useState } from 'react';
import { acquireCutout, releaseCutout } from '@/lib/cutout';

const EMPTY = { url: null, failed: false };

/**
 * Runtime cutout of a white-backdrop photo (see `@/lib/cutout`).
 *
 * Returns `{ url, failed }`:
 * - `url` — blob URL of the background-free cutout, decoded and ready to swap
 *   into an <img> that is showing the original right now (no blank frame);
 * - `failed` — the quality check rejected it, so the caller keeps its framed
 *   studio card.
 *
 * `enabled` is normally `shouldFrameStudioPhoto(...)`, which means only
 * white-backdrop photos are ever processed — transparent photos (the ZIPI
 * Nano Drone) and every other product never touch this code path.
 *
 * The state is keyed by `src` + `enabled`, so a src change reads as "no
 * cutout yet" during the same render instead of flashing the previous
 * photo's cutout. The blob URL is released on unmount.
 */
export default function useCutout(src, enabled) {
  const [state, setState] = useState({ src: null, enabled: false, ...EMPTY });
  const active =
    state.src === src && state.enabled === Boolean(enabled)
      ? { url: state.url, failed: state.failed }
      : EMPTY;

  useEffect(() => {
    if (!src || !enabled) return undefined;
    let alive = true;
    acquireCutout(src).then(({ url, failed }) => {
      if (alive) setState({ src, enabled: true, url, failed });
    });
    return () => {
      alive = false;
      releaseCutout(src);
    };
  }, [src, enabled]);

  return active;
}
