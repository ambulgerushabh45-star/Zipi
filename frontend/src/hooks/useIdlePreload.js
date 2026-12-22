import { useEffect, useRef } from 'react';

/**
 * After the first product view has loaded, preload the remaining view images
 * while the browser is idle so switching views is instant without competing
 * with the initial stage paint.
 */
export default function useIdlePreload(views, shouldStart, onLoaded) {
  const onLoadedRef = useRef(onLoaded);
  onLoadedRef.current = onLoaded;

  useEffect(() => {
    if (!shouldStart || !Array.isArray(views) || views.length === 0) {
      return undefined;
    }
    let cancelled = false;
    const loadedImages = [];

    const preload = () => {
      if (cancelled) return;
      views.forEach((view) => {
        if (!view || !view.id || !view.src) return;
        const image = new Image();
        image.decoding = 'async';
        image.onload = () => {
          if (!cancelled) onLoadedRef.current?.(view.id);
        };
        image.src = view.src;
        loadedImages.push(image);
      });
    };

    let idleId;
    let timeoutId;
    if (typeof window !== 'undefined' && typeof window.requestIdleCallback === 'function') {
      idleId = window.requestIdleCallback(preload, { timeout: 2500 });
    } else if (typeof window !== 'undefined') {
      timeoutId = window.setTimeout(preload, 450);
    }

    return () => {
      cancelled = true;
      loadedImages.forEach((image) => {
        image.onload = null;
      });
      if (idleId !== undefined && typeof window.cancelIdleCallback === 'function') {
        window.cancelIdleCallback(idleId);
      }
      if (timeoutId !== undefined) window.clearTimeout(timeoutId);
    };
  }, [shouldStart, views]);
}
