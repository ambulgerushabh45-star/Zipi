import { useEffect, useMemo, useRef, useState } from 'react';
import { useReducedMotion } from 'framer-motion';
import { ImageOff } from 'lucide-react';
import { shouldFrameStudioPhoto } from '@/lib/productMeta';
import useImageBackdrop from '@/hooks/useImageBackdrop';
import useCutout from '@/hooks/useCutout';

/**
 * Card photo with the shared ZIPI treatment: object-contain centered on the
 * dark card, a lighter radial spotlight behind the product, a faint cyan rim
 * glow (low-opacity CSS drop-shadow) and a slow 6px / 6s float. The float is
 * switched off for prefers-reduced-motion and the existing low-power signals
 * (save-data, slow connection, ≤2 cores, ≤2 GB memory).
 *
 * White-background studio packs (see `shouldFrameStudioPhoto`) never show as
 * a raw white rectangle on the dark card: the photo is wrapped in the framed
 * studio card (rounded corners, thin cyan/white border, soft inner shadow,
 * glow underneath) sitting on the same dark spotlight. Transparent files and
 * every other product are untouched.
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

  // One-time backdrop analysis: white studio pack → framed studio card,
  // transparent file → straight on the dark spotlight.
  const backdrop = useImageBackdrop(imageSrc);
  const framed = shouldFrameStudioPhoto(imageSrc, undefined, backdrop);
  // Runtime cutout of that white backdrop: the original shows at once in the
  // studio card and swaps for the background-free cutout (the same cached
  // cutout every other surface uses), which then sits on the dark card with
  // the drone's cyan drop shadow; a cutout that fails its quality check
  // keeps the card.
  const cutout = useCutout(imageSrc, framed);
  const showingCutout = framed && loaded && Boolean(cutout.url);
  const shownSrc = showingCutout ? cutout.url : imageSrc;
  const showCard = framed && !showingCutout;

  return (
    <>
      {/* Dark cyan spotlight behind the product — the stage every photo sits
          on; white studio shots are framed by the card below instead. */}
      {!imageFailed && (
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
          style={showCard ? undefined : { filter: 'drop-shadow(0 0 6px rgba(34,211,238,0.22))' }}
        >
          <img
            src={shownSrc}
            alt={alt}
            width="1200"
            height="900"
            loading="lazy"
            decoding="async"
            onLoad={() => setLoaded(true)}
            onError={handleError}
            /* While the card is up it carries the treatment, so caller-supplied
               cyan glows are neutralised; the cutout takes the caller's glow
               (and the wrapper's) like any other photo on the dark card. */
            style={showCard ? { filter: 'none' } : undefined}
            className={`${
              showCard
                /* Framed studio card: hugs the white photo on the dark card. */
                ? `zipi-studio-card ${compact ? 'zipi-studio-card--sm' : ''} absolute inset-0 m-auto h-auto max-h-full max-w-full w-auto`
                : 'h-full w-full object-contain'
            } ${showingCutout ? 'zipi-cutout-in' : ''} ${compact || showCard ? '' : 'p-3'} transition-opacity duration-200 motion-reduce:transition-none ${
              loaded ? 'opacity-100' : 'opacity-0'
            } ${className}`}
          />
        </span>
      )}
    </>
  );
}
