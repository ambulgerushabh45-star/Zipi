import { useEffect, useRef, useState } from 'react';
import { ImageOff } from 'lucide-react';

export default function ProductCardImage({ src, alt, className = '', compact = false }) {
  const [imageSrc, setImageSrc] = useState(src || '');
  const [loaded, setLoaded] = useState(!src);
  const [imageFailed, setImageFailed] = useState(!src);
  const previousSrcRef = useRef(src);

  useEffect(() => {
    if (previousSrcRef.current === src) return;
    previousSrcRef.current = src;
    setImageSrc(src || '');
    setLoaded(!src);
    setImageFailed(!src);
  }, [src]);

  const handleError = () => {
    setImageFailed(true);
    setLoaded(true);
  };

  return (
    <>
      {!loaded && (
        <div
          aria-hidden="true"
          className="absolute inset-3 animate-pulse rounded-xl bg-gradient-to-r from-[#101B2B] via-[#1B2C40] to-[#101B2B]"
        />
      )}
      {imageFailed ? (
        src ? (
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
        <img
          src={imageSrc}
          alt={alt}
          width="1200"
          height="900"
          loading="lazy"
          decoding="async"
          onLoad={() => setLoaded(true)}
          onError={handleError}
          className={`h-full w-full object-contain ${compact ? '' : 'p-3'} transition-opacity duration-200 ${
            loaded ? 'opacity-100' : 'opacity-0'
          } ${className}`}
        />
      )}
    </>
  );
}
