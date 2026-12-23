import { useEffect, useMemo, useRef, useState } from 'react';
import { useReducedMotion } from 'framer-motion';
import { ImageOff } from 'lucide-react';
import { wantsStudioPlate } from '@/lib/productMeta';

/**
 * Card photo with the shared ZIPI treatment: object-contain centered on the
 * dark card, a lighter radial spotlight behind the product, a faint cyan rim
 * glow (low-opacity CSS drop-shadow) and a slow 6px / 6s float. The float is
 * switched off for prefers-reduced-motion and the existing low-power signals
 * (save-data, slow connection, ≤2 cores, ≤2 GB memory).
 *
 * White-background studio packs (see `wantsStudioPlate`) swap the dark
 * spotlight for a light studio plate instead: a rounded #F4F7FA → #E6ECF2
 * gradient with a soft inner shadow and a faint floor shadow, so the white
 * photo reads as a print on a light card. Every other product is untouched.
 *
 * `fallbackSrc` is tried exactly once when `src` fails to load, so legacy
 * photos stay on disk purely as an onError fallback.
 */
export default function ProductCardImage({
  src,
  alt,
  className = '',
  compact = false,
  fallbackSrc = '',
}) {
  const prefersReducedMotion = useReducedMotion();
  const lowPower = useMemo(
    () =>
      typeof navigator !== 'undefined' &&
      (Boolean(navigator.connection && navigator.connection.saveData) ||
        ['slow-2g', '2g'].includes(
          (navigator.connection && navigator.connection.effectiveType) || ''
        ) ||
        (Number(navigator.hardwareConcurrency) > 0 &&
          Number(navigator.hardwareConcurrency) <= 2) ||
        (Number(navigator.deviceMemory) > 0 && Number(navigator.deviceMemory) <= 2)),
    []
  );
  const floatEnabled = !prefersReducedMotion && !lowPower;

  const initialSrc = src || fallbackSrc || '';
  const [imageSrc, setImageSrc] = useState(initialSrc);
  const [loaded, setLoaded] = useState(!initialSrc);
  const [imageFailed, setImageFailed] = useState(!initialSrc);
  const previousSrcRef = useRef(src);
  const triedFallbackRef = useRef(false);

  useEffect(() => {
    if (previousSrcRef.current === src) return;
    previousSrcRef.current = src;
    const nextSrc = src || fallbackSrc || '';
    triedFallbackRef.current = false;
    setImageSrc(nextSrc);
    setLoaded(!nextSrc);
    setImageFailed(!nextSrc);
  }, [src, fallbackSrc]);

  const handleError = () => {
    if (fallbackSrc && !triedFallbackRef.current && imageSrc !== fallbackSrc) {
      // One-shot onError fallback to the legacy photo kept on disk.
      triedFallbackRef.current = true;
      setImageSrc(fallbackSrc);
      setLoaded(false);
      setImageFailed(false);
      return;
    }
    setImageFailed(true);
    setLoaded(true);
  };

  const plate = wantsStudioPlate(imageSrc);

  return (
    <>
      {/* Stage behind the product: the light studio plate for white-background
          studio packs, the cyan radial spotlight on the dark card otherwise. */}
      {!imageFailed && plate && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 block rounded-2xl"
          style={{
            background:
              'radial-gradient(ellipse 62% 24% at 50% 90%, rgba(14,32,54,0.16) 0%, rgba(14,32,54,0) 72%), linear-gradient(180deg, #F4F7FA 0%, #E6ECF2 100%)',
            boxShadow:
              'inset 0 2px 10px rgba(14,32,54,0.12), inset 0 0 0 1px rgba(14,32,54,0.07)',
          }}
        />
      )}
      {!imageFailed && !plate && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 block"
          style={{
            background:
              'radial-gradient(circle at 50% 44%, rgba(0,200,232,0.16) 0%, rgba(0,200,232,0.06) 42%, transparent 72%)',
          }}
        />
      )}
      {!loaded && (
        <div
          aria-hidden="true"
          className="absolute inset-3 animate-pulse rounded-xl bg-gradient-to-r from-[#101B2B] via-[#1B2C40] to-[#101B2B]"
        />
      )}
      {imageFailed ? (
        imageSrc ? (
          <div
            role={!compact && alt ? 'img' : undefined}
            aria-label={!compact && alt ? `${alt}; image unavailable` : undefined}
            aria-hidden={compact || !alt ? true : undefined}
            className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-slate-500"
          >
            <ImageOff className={compact ? 'h-3 w-3' : 'h-8 w-8'} />
            {!compact && <span className="font-mono text-[9px] uppercase tracking-wider">Image unavailable</span>}
          </div>
        ) : (
          /* No photo of its own: neutral placeholder, never another product's image. */
          <div
            role={!compact && alt ? 'img' : undefined}
            aria-label={!compact && alt ? `${alt}; image coming soon` : undefined}
            aria-hidden={compact || !alt ? true : undefined}
            className="absolute inset-0 flex flex-col items-center justify-center gap-2 px-3 text-center"
          >
            <img
              src="/zipi-mark-transparent.webp"
              alt=""
              aria-hidden="true"
              className="h-[40%] w-[40%] max-w-[40%] object-contain opacity-90"
            />
            {!compact && (
              <span className="font-mono text-[9px] uppercase tracking-wider text-slate-500">
                Image coming soon
              </span>
            )}
          </div>
        )
      ) : (
        <span
          className={`absolute inset-0 block ${floatEnabled ? 'zipi-stage-float' : ''}`}
          style={plate ? undefined : { filter: 'drop-shadow(0 0 6px rgba(34,211,238,0.22))' }}
        >
          <img
            src={imageSrc}
            alt={alt}
            width="1200"
            height="900"
            loading="lazy"
            decoding="async"
            onLoad={() => setLoaded(true)}
            onError={handleError}
            /* The plate carries the treatment; caller-supplied cyan glows are
               neutralised so the white studio photo stays clean on it. */
            style={plate ? { filter: 'none' } : undefined}
            className={`h-full w-full object-contain ${compact ? '' : plate ? 'p-4' : 'p-3'} transition-opacity duration-200 ${
              loaded ? 'opacity-100' : 'opacity-0'
            } ${className}`}
          />
        </span>
      )}
    </>
  );
}
