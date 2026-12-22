import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { ChevronLeft, ChevronRight, Crosshair, ImageOff, X, ZoomIn } from 'lucide-react';
import { useFocusTrap } from '@/hooks/useFocusTrap';
import { hasProductViews } from '@/data/products';
import ProductHotspots from './ProductHotspots';

export default function ProductGallery({
  product,
  className = '',
  activeColorHex,
  showHotspotsDefault = true,
}) {
  const navigate = useNavigate();
  const hasViews = hasProductViews(product);
  const viewImages = hasViews ? product.views.map((view) => view.src).filter(Boolean) : [];
  const images = hasViews
    ? Array.from(new Set(viewImages))
    : Array.from(new Set([product?.image, ...(product?.gallery || [])].filter(Boolean)));

  const [activeIdx, setActiveIdx] = useState(0);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [showHotspots, setShowHotspots] = useState(showHotspotsDefault);
  const [isZooming, setIsZooming] = useState(false);
  const [imageFailed, setImageFailed] = useState(false);
  const [zoomOrigin, setZoomOrigin] = useState({ x: 50, y: 50 });
  const lightboxRef = useRef(null);
  const touchStartX = useRef(null);

  useFocusTrap(lightboxOpen && !hasViews, lightboxRef, () => setLightboxOpen(false));

  const activeImage = images[activeIdx] || product?.image;
  const imageAlt = product?.imageAlt || `${product?.name} view ${activeIdx + 1}`;
  const activeViewId = hasViews
    ? (product.views.find((view) => view.src === activeImage)?.id ||
        product.views[activeIdx]?.id ||
        product.views[0]?.id)
    : null;

  const openFullView = () => {
    if (!hasViews) {
      setLightboxOpen(true);
      return;
    }
    // View products always open Stage 1 at the selected photo; never an overlay.
    navigate(`/product/${product.id}?view=${encodeURIComponent(activeViewId)}`);
  };

  useEffect(() => {
    setImageFailed(false);
  }, [activeImage]);

  const nextImage = () => {
    setActiveIdx((prev) => (prev + 1) % Math.max(1, images.length));
  };

  const prevImage = () => {
    setActiveIdx((prev) => (prev - 1 + Math.max(1, images.length)) % Math.max(1, images.length));
  };

  const handleMouseMove = (e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = Math.max(0, Math.min(100, ((e.clientX - rect.left) / rect.width) * 100));
    const y = Math.max(0, Math.min(100, ((e.clientY - rect.top) / rect.height) * 100));
    setZoomOrigin({ x, y });
  };

  return (
    <div className={`relative flex flex-col gap-4 select-none ${className}`}>
      {/* Main Image Frame with Hover Zoom, Hotspots & Click Lightbox */}
      <div
        onTouchStart={(e) => {
          touchStartX.current = e.changedTouches[0]?.clientX ?? null;
        }}
        onTouchEnd={(e) => {
          const endX = e.changedTouches[0]?.clientX;
          if (touchStartX.current === null || typeof endX !== 'number') return;
          const delta = endX - touchStartX.current;
          if (Math.abs(delta) > 48) {
            delta < 0 ? nextImage() : prevImage();
          }
          touchStartX.current = null;
        }}
        onMouseEnter={() => setIsZooming(true)}
        onMouseLeave={() => setIsZooming(false)}
        onMouseMove={handleMouseMove}
        className="group relative aspect-[4/3] w-full touch-pan-y overflow-hidden rounded-3xl border border-[#101B2A] bg-[#07111F] flex items-center justify-center p-4 sm:p-6"
      >
        <AnimatePresence mode="wait">
          {imageFailed ? (
            <div
              key={activeImage}
              role="img"
              aria-label={`${imageAlt}; image unavailable`}
              className="flex h-full w-full flex-col items-center justify-center gap-3 text-slate-500"
            >
              <ImageOff className="h-10 w-10" />
              <span className="font-mono text-xs uppercase tracking-wider">Image unavailable</span>
            </div>
          ) : (
            <motion.img
              key={activeImage}
              src={activeImage}
              alt={imageAlt}
              width="1200"
              height="900"
              loading="lazy"
              decoding="async"
              initial={{ opacity: 0, scale: 0.97 }}
              animate={{
                opacity: 1,
                scale: isZooming && !showHotspots ? 1.55 : 1,
              }}
              exit={{ opacity: 0 }}
              transition={{ duration: isZooming ? 0.12 : 0.28 }}
              style={{ transformOrigin: `${zoomOrigin.x}% ${zoomOrigin.y}%` }}
              className="h-full w-full object-contain filter drop-shadow-[0_20px_40px_rgba(0,0,0,0.7)] cursor-zoom-in"
              onClick={openFullView}
              onError={() => setImageFailed(true)}
            />
          )}
        </AnimatePresence>

        {/* Interactive Spec Hotspots on the first product view */}
        {showHotspots && activeIdx === 0 && (
          <ProductHotspots product={product} activeColorHex={activeColorHex} />
        )}

        {/* Ambient Glow */}
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background: activeColorHex
              ? `radial-gradient(circle at center, ${activeColorHex}26 0%, transparent 65%)`
              : 'radial-gradient(circle at center, rgba(0,200,232,0.12) 0%, transparent 65%)',
          }}
        />

        {/* Top-Right Controls: Hotspot Toggle + Lightbox */}
        <div className="absolute top-3.5 right-3.5 z-30 flex items-center gap-2">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setShowHotspots((v) => !v);
            }}
            className={`flex items-center gap-1 rounded-xl border px-2.5 py-1.5 font-mono text-[10px] font-bold uppercase tracking-wider backdrop-blur transition ${
              showHotspots
                ? 'border-[#00C8E8]/60 bg-[#00C8E8]/20 text-[#00C8E8]'
                : 'border-white/15 bg-[#080F1B]/80 text-[#AAB7C6] hover:text-white'
            }`}
            title={showHotspots ? 'Hide Hotspots (Enables Hover Zoom)' : 'Show Interactive Spec Hotspots'}
          >
            <Crosshair className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">{showHotspots ? 'Hotspots On' : 'Hover Zoom'}</span>
          </button>

          <button
            type="button"
            onClick={openFullView}
            className="flex h-8 w-8 items-center justify-center rounded-xl border border-white/15 bg-[#080F1B]/80 text-[#AAB7C6] backdrop-blur hover:border-[#00C8E8] hover:text-[#00C8E8] transition"
            title={hasViews ? 'Open interactive product view' : 'Click to enlarge'}
            aria-label={hasViews ? 'Open interactive product view' : 'Open full image lightbox'}
          >
            <ZoomIn className="h-4 w-4" />
          </button>
        </div>

        {/* Next / Prev Chevrons */}
        {images.length > 1 && (
          <>
            <button
              type="button"
              onClick={prevImage}
              className="absolute left-4 top-1/2 -translate-y-1/2 z-30 flex h-9 w-9 items-center justify-center rounded-full border border-white/15 bg-[#080F1B]/85 text-[#AAB7C6] backdrop-blur hover:border-[#00C8E8] hover:text-[#00C8E8] transition opacity-80 group-hover:opacity-100"
              aria-label="Previous image"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={nextImage}
              className="absolute right-4 top-1/2 -translate-y-1/2 z-30 flex h-9 w-9 items-center justify-center rounded-full border border-white/15 bg-[#080F1B]/85 text-[#AAB7C6] backdrop-blur hover:border-[#00C8E8] hover:text-[#00C8E8] transition opacity-80 group-hover:opacity-100"
              aria-label="Next image"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </>
        )}
      </div>

      {/* Thumbnails Row */}
      {images.length > 1 && (
        <div className="flex items-center gap-3 overflow-x-auto pb-2 no-scrollbar">
          {images.map((img, idx) => (
            <button
              type="button"
              key={`${img}-${idx}`}
              onClick={() => setActiveIdx(idx)}
              className={`relative h-20 w-24 flex-shrink-0 overflow-hidden rounded-2xl border transition-all p-2 bg-[#101B2A]/60 ${
                activeIdx === idx
                  ? 'border-[#00C8E8] shadow-[0_0_15px_rgba(0,200,232,0.4)] scale-[1.03]'
                  : 'border-[#101B2A] opacity-65 hover:opacity-100 hover:border-white/25'
              }`}
              aria-label={`Select photo ${idx + 1}`}
            >
              <img
                src={img}
                alt={product?.imageAlt || `${product?.name} thumbnail ${idx + 1}`}
                width="1200"
                height="900"
                loading="lazy"
                className="h-full w-full object-contain"
              />
            </button>
          ))}
        </div>
      )}

      {/* Lightbox Modal with Focus Trap (non-view products only) */}
      <AnimatePresence>
        {lightboxOpen && !hasViews && (
          <div className="fixed inset-0 z-[120] flex items-center justify-center bg-black/95 p-4 sm:p-8 backdrop-blur-md">
            <motion.div
              ref={lightboxRef}
              role="dialog"
              aria-modal="true"
              aria-label={`${product?.name} photo lightbox`}
              initial={{ opacity: 0, scale: 0.94 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.94 }}
              className="relative max-h-full max-w-5xl w-full flex flex-col items-center outline-none"
            >
              <div className="flex w-full items-center justify-between pb-4 border-b border-white/10 mb-4 text-[#F5F8FC]">
                <div className="font-mono text-xs uppercase tracking-wider text-[#00C8E8]">
                  {product?.name} // Photo {activeIdx + 1} of {images.length}
                </div>
                <button
                  type="button"
                  onClick={() => setLightboxOpen(false)}
                  className="rounded-full p-2 text-[#AAB7C7] hover:bg-white/10 hover:text-white transition"
                  aria-label="Close Lightbox"
                >
                  <X className="h-6 w-6" />
                </button>
              </div>

              <div className="relative flex items-center justify-center w-full max-h-[75vh]">
                <img
                  src={activeImage}
                  alt={imageAlt}
                  width="1200"
                  height="900"
                  loading="lazy"
                  className="max-h-[70vh] w-auto max-w-full object-contain rounded-xl"
                />

                {images.length > 1 && (
                  <>
                    <button
                      type="button"
                      onClick={prevImage}
                      className="absolute left-2 top-1/2 -translate-y-1/2 flex h-11 w-11 items-center justify-center rounded-full bg-white/10 text-white backdrop-blur hover:bg-white/20 transition"
                      aria-label="Previous image"
                    >
                      <ChevronLeft className="h-6 w-6" />
                    </button>
                    <button
                      type="button"
                      onClick={nextImage}
                      className="absolute right-2 top-1/2 -translate-y-1/2 flex h-11 w-11 items-center justify-center rounded-full bg-white/10 text-white backdrop-blur hover:bg-white/20 transition"
                      aria-label="Next image"
                    >
                      <ChevronRight className="h-6 w-6" />
                    </button>
                  </>
                )}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
