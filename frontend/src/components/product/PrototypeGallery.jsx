import { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Minus, Plus, RotateCcw } from 'lucide-react';
import { shouldFrameStudioPhoto } from '@/lib/productMeta';
import useImageBackdrop from '@/hooks/useImageBackdrop';
import useCutout from '@/hooks/useCutout';
import CutoutThumb from '@/components/product/CutoutThumb';

/**
 * Prototype-photo gallery with the same viewer behaviour as the photo stage:
 * the Nano-style dark stage (radial cyan spotlight + grid, glow, floor
 * shadow, rounded border), a framed studio card for white-background photos
 * that swaps for their background-free runtime cutout once it is ready (so
 * the photo sits straight on the stage, no white box), loading shimmer, zoom
 * (buttons, ctrl/pinch wheel, double-click), pan while zoomed, horizontal
 * drag to turn to the next photo with a cross-fade, arrow-key navigation, a
 * thumbnail strip, the "Drag to see other angles" hint (fades after the first
 * drag) and the "Prototype unit" tag. All touch targets are at least 44px.
 */
const ZOOM_MIN = 1;
const ZOOM_MAX = 3;
const ZOOM_STEP = 0.5;
const SWIPE_THRESHOLD_PX = 48;

export default function PrototypeGallery({ photos, productName = 'product', staticMode = false }) {
  const total = Array.isArray(photos) ? photos.length : 0;
  const [index, setIndex] = useState(0);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [loaded, setLoaded] = useState(() => new Set());
  const [failed, setFailed] = useState(() => new Set());
  const [dragging, setDragging] = useState(false);
  // "Drag to see other angles" hint: fades out after the first horizontal drag.
  const [hintHidden, setHintHidden] = useState(false);
  // Outgoing photo of the last switch, dissolved over ~300ms.
  const [crossfadeFrom, setCrossfadeFrom] = useState(null);
  const stageRef = useRef(null);
  const dragRef = useRef(null);
  const prevIndexRef = useRef(0);
  const zoomRef = useRef(zoom);
  zoomRef.current = zoom;

  const safeIndex = total > 0 ? ((index % total) + total) % total : 0;
  const active = total > 0 ? photos[safeIndex] : null;

  // One-time per-photo backdrop analysis → framed studio card only for
  // white-background photos; transparent files sit straight on the spotlight.
  const backdrop = useImageBackdrop(active?.src);
  const framed = shouldFrameStudioPhoto(active?.src, active?.background, backdrop);
  // Runtime cutout of that white backdrop: the original shows at once in the
  // studio card, then swaps for the background-free cutout (same cached
  // cutout as every other surface) so the photo sits directly on the stage;
  // a failed quality check keeps the card.
  const cutout = useCutout(active?.src, framed);

  // Smooth cross-fade between photos (instant for reduced motion).
  useEffect(() => {
    const previous = prevIndexRef.current;
    if (previous === safeIndex) return undefined;
    prevIndexRef.current = safeIndex;
    if (staticMode || !photos[previous]) {
      setCrossfadeFrom(null);
      return undefined;
    }
    setCrossfadeFrom(photos[previous]);
    const timer = window.setTimeout(() => setCrossfadeFrom(null), 320);
    return () => window.clearTimeout(timer);
  }, [safeIndex, photos, staticMode]);

  const markLoaded = useCallback((src) => {
    setLoaded((prev) => (prev.has(src) ? prev : new Set(prev).add(src)));
  }, []);
  const markFailed = useCallback((src) => {
    setFailed((prev) => (prev.has(src) ? prev : new Set(prev).add(src)));
  }, []);

  const clampPan = useCallback((point, level) => {
    const stage = stageRef.current;
    if (!stage) return point;
    const rect = stage.getBoundingClientRect();
    const maxX = ((level - 1) * rect.width) / 2;
    const maxY = ((level - 1) * rect.height) / 2;
    return {
      x: Math.min(maxX, Math.max(-maxX, point.x)),
      y: Math.min(maxY, Math.max(-maxY, point.y)),
    };
  }, []);

  const select = useCallback(
    (next) => {
      if (total === 0) return;
      setIndex(((next % total) + total) % total);
      setZoom(1);
      setPan({ x: 0, y: 0 });
    },
    [total]
  );

  const stepZoom = useCallback((direction) => {
    setZoom((current) => Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, current + direction * ZOOM_STEP)));
  }, []);

  // Keep the pan inside the zoomed image whenever the zoom level changes.
  useEffect(() => {
    setPan((point) => clampPan(point, zoom));
  }, [zoom, clampPan]);

  // Warm the neighbouring photos so swipes feel instant.
  useEffect(() => {
    if (total < 2) return;
    [photos[(safeIndex + 1) % total], photos[(safeIndex - 1 + total) % total]].forEach((photo) => {
      if (!photo?.src) return;
      const image = new Image();
      image.decoding = 'async';
      image.src = photo.src;
    });
  }, [photos, safeIndex, total]);

  // Wheel zoom: only take over the scroll when already zoomed, or when the
  // browser reports a pinch gesture (ctrl+wheel); otherwise the page scrolls.
  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return undefined;
    const onWheel = (event) => {
      if (!event.ctrlKey && zoomRef.current === 1) return;
      event.preventDefault();
      stepZoom(event.deltaY < 0 ? 1 : -1);
    };
    stage.addEventListener('wheel', onWheel, { passive: false });
    return () => stage.removeEventListener('wheel', onWheel);
  }, [stepZoom]);

  const handlePointerDown = (event) => {
    if (event.target?.closest?.('button')) return;
    if (event.button !== undefined && event.button !== 0) return;
    const stage = stageRef.current;
    const width = (stage && stage.getBoundingClientRect().width) || 1;
    dragRef.current = {
      id: event.pointerId,
      width,
      startX: event.clientX,
      startY: event.clientY,
      startPanX: pan.x,
      startPanY: pan.y,
      dx: 0,
    };
    if (typeof event.currentTarget.setPointerCapture === 'function') {
      event.currentTarget.setPointerCapture(event.pointerId);
    }
    setDragging(true);
  };

  const handlePointerMove = (event) => {
    const drag = dragRef.current;
    if (!drag || drag.id !== event.pointerId) return;
    const dx = event.clientX - drag.startX;
    drag.dx = dx;
    if (zoom > 1) {
      const dy = event.clientY - drag.startY;
      setPan(clampPan({ x: drag.startPanX + dx, y: drag.startPanY + dy }, zoom));
    }
  };

  const endDrag = (event) => {
    const drag = dragRef.current;
    if (!drag || drag.id !== event.pointerId) return;
    dragRef.current = null;
    setDragging(false);
    const horizontal = Math.abs(drag.dx) >= 8 && Math.abs(drag.dx) > Math.abs(drag.dy || 0);
    if (horizontal) setHintHidden(true);
    if (zoom === 1 && Math.abs(drag.dx) > SWIPE_THRESHOLD_PX) {
      select(safeIndex + (drag.dx < 0 ? 1 : -1));
    }
  };

  const handleDoubleClick = () => {
    if (zoom > 1) {
      setZoom(1);
      setPan({ x: 0, y: 0 });
    } else {
      setZoom(2);
    }
  };

  const handleKeyDown = (event) => {
    if (event.key === 'ArrowRight') {
      event.preventDefault();
      select(safeIndex + 1);
    } else if (event.key === 'ArrowLeft') {
      event.preventDefault();
      select(safeIndex - 1);
    } else if (event.key === '+' || event.key === '=') {
      event.preventDefault();
      stepZoom(1);
    } else if (event.key === '-' || event.key === '_') {
      event.preventDefault();
      stepZoom(-1);
    } else if (event.key === '0') {
      event.preventDefault();
      setZoom(1);
      setPan({ x: 0, y: 0 });
    }
  };

  if (total === 0 || !active) {
    return (
      <div className="zipi-card-glow w-full min-w-0 rounded-2xl border border-cyan-400/25 bg-[#08121f]/95 p-5 text-center">
        <p className="font-mono text-[10px] uppercase tracking-wider text-slate-400">
          No prototype photos are listed for this product.
        </p>
      </div>
    );
  }

  const activeLoaded = loaded.has(active.src);
  const activeFailed = failed.has(active.src);
  // Swap in the cutout only once the original has decoded, so the fade never
  // reveals an empty frame; sizing is keyed on `framed`, which does not change
  // when the cutout arrives, so nothing on the stage moves.
  const showingCutout = framed && activeLoaded && Boolean(cutout.url);
  const shownSrc = showingCutout ? cutout.url : active.src;

  return (
    <div className="zipi-card-glow w-full min-w-0 rounded-2xl border border-cyan-400/25 bg-[#08121f]/95 p-2.5 shadow-[0_12px_36px_rgba(0,0,0,0.45)] sm:p-3">
      <div className="flex min-w-0 items-center justify-between gap-2 px-1 pb-2">
        <span className="font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-cyan-300">
          Prototype photos
        </span>
        <span className="font-mono text-[10px] uppercase tracking-wider text-slate-400">
          {safeIndex + 1} / {total}
        </span>
      </div>

      <div
        ref={stageRef}
        role="group"
        tabIndex={0}
        aria-label={`${productName} prototype photo ${safeIndex + 1} of ${total}. Swipe or drag to change photo, arrow keys to step, plus and minus to zoom.`}
        onKeyDown={handleKeyDown}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        onDoubleClick={handleDoubleClick}
        className={`zipi-photo-stage relative block aspect-square w-full touch-pan-y select-none overflow-hidden rounded-2xl border border-cyan-400/25 bg-[#040910] outline-none focus-visible:ring-2 focus-visible:ring-cyan-300 ${
          dragging ? 'cursor-grabbing' : zoom > 1 ? 'cursor-grab' : 'cursor-pointer'
        }`}
      >
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 block"
          style={{
            background:
              'radial-gradient(circle at 50% 38%, rgba(0,200,232,0.14) 0%, transparent 58%), linear-gradient(180deg, #07111f 0%, #040910 100%)',
          }}
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 block opacity-30"
          style={{
            backgroundImage:
              'linear-gradient(rgba(0,200,232,0.08) 1px, transparent 1px), linear-gradient(90deg, rgba(0,200,232,0.08) 1px, transparent 1px)',
            backgroundSize: '32px 32px',
          }}
        />

        {/* Provenance tag: these are photos of the physical prototype unit */}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute left-3 top-3 z-[14] rounded-full border border-amber-300/40 bg-[#040910]/85 px-2.5 py-1 font-mono text-[9px] font-bold uppercase tracking-[0.18em] text-amber-200 backdrop-blur"
        >
          Prototype unit
        </span>

        {/* Drag hint: fades out after the first horizontal drag */}
        <span
          aria-hidden="true"
          className={`pointer-events-none absolute bottom-3 left-1/2 z-[14] -translate-x-1/2 whitespace-nowrap rounded-full border border-cyan-400/40 bg-[#040910]/85 px-3 py-1.5 font-mono text-[11px] font-semibold tracking-wide text-cyan-100 backdrop-blur transition-opacity duration-300 motion-reduce:transition-none ${
            hintHidden ? 'opacity-0' : 'opacity-100'
          }`}
        >
          Drag to see other angles
        </span>

        {/* Floor shadow the photo (or its studio card) sits on */}
        <span
          aria-hidden="true"
          className={`pointer-events-none absolute bottom-[9%] left-1/2 z-[3] block h-[6.5%] w-[58%] -translate-x-1/2 rounded-[50%] bg-black/75 blur-xl ${
            staticMode ? 'opacity-50' : 'zipi-stage-shadow'
          }`}
        />

        {/* Zoomable / pannable image layer */}
        <span className="absolute inset-0 z-[10] flex items-center justify-center overflow-hidden">
          <span
            className="relative block h-full w-full"
            style={{
              transform: `translate3d(${pan.x}px, ${pan.y}px, 0) scale(${zoom})`,
              transition: dragging || staticMode ? 'none' : 'transform 200ms ease-out',
            }}
          >
            {!activeLoaded && !activeFailed && (
              <span
                aria-hidden="true"
                className="zipi-shimmer pointer-events-none absolute inset-0 z-[2] block"
              />
            )}
            <img
              key={active.src}
              src={shownSrc}
              alt={`${productName} prototype photo ${safeIndex + 1} of ${total}`}
              draggable="false"
              decoding="async"
              onLoad={(event) => {
                const image = event.currentTarget;
                const finish = () => markLoaded(active.src);
                if (typeof image.decode === 'function') {
                  image.decode().then(finish).catch(finish);
                } else {
                  finish();
                }
              }}
              onError={() => markFailed(active.src)}
              className={`pointer-events-none absolute z-[3] block select-none transition-opacity duration-300 motion-reduce:transition-none ${
                framed
                  /* White backdrop: framed studio card while the cutout is
                     prepared, the background-free cutout once it is ready —
                     both hug the photo, so nothing on the stage moves. */
                  ? 'inset-0 m-auto h-auto max-h-full max-w-full w-auto'
                  : 'inset-0 h-full w-full object-contain'
              } ${framed && !showingCutout ? 'zipi-studio-card' : ''} ${
                showingCutout ? 'zipi-cutout-in' : ''
              } ${activeLoaded ? 'opacity-100' : 'opacity-0'}`}
            />
            {/* Outgoing photo of a cross-fade (320ms dissolve) */}
            {crossfadeFrom && (
              <img
                key={`xfade-${crossfadeFrom.src}`}
                src={crossfadeFrom.src}
                alt=""
                aria-hidden="true"
                draggable="false"
                decoding="async"
                className={`zipi-xfade-out pointer-events-none absolute z-[3] block ${
                  framed
                    ? 'inset-0 m-auto h-auto max-h-full max-w-full w-auto zipi-studio-card'
                    : 'inset-0 h-full w-full object-contain'
                }`}
              />
            )}
            {activeFailed && (
              <span className="absolute inset-0 z-[4] flex items-center justify-center px-6 text-center font-mono text-[10px] uppercase tracking-wider text-slate-500">
                Photo unavailable
              </span>
            )}
          </span>
        </span>

        <button
          type="button"
          onClick={() => select(safeIndex - 1)}
          aria-label="Previous prototype photo"
          className="zipi-press absolute left-2 top-1/2 z-[15] flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full border border-white/15 bg-[#040910]/80 text-slate-200 backdrop-blur transition hover:border-cyan-400/60 hover:text-cyan-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300"
        >
          <ChevronLeft className="h-5 w-5" aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={() => select(safeIndex + 1)}
          aria-label="Next prototype photo"
          className="zipi-press absolute right-2 top-1/2 z-[15] flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full border border-white/15 bg-[#040910]/80 text-slate-200 backdrop-blur transition hover:border-cyan-400/60 hover:text-cyan-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300"
        >
          <ChevronRight className="h-5 w-5" aria-hidden="true" />
        </button>

        <span className="pointer-events-none absolute bottom-3 right-3 z-[15] rounded-full border border-white/10 bg-[#040910]/80 px-2.5 py-1 font-mono text-[10px] uppercase tracking-wider text-slate-300 backdrop-blur">
          {Math.round(zoom * 100)}%
        </span>
      </div>

      {/* Zoom controls */}
      <div className="mt-2 flex min-w-0 flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <button
            type="button"
            onClick={() => stepZoom(-1)}
            disabled={zoom <= ZOOM_MIN}
            aria-label="Zoom out"
            className="zipi-press flex h-11 w-11 items-center justify-center rounded-xl border border-white/10 bg-white/[0.04] text-slate-200 transition hover:border-cyan-400/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Minus className="h-4 w-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => {
              setZoom(1);
              setPan({ x: 0, y: 0 });
            }}
            disabled={zoom === 1}
            aria-label="Reset zoom"
            className="zipi-press flex h-11 w-11 items-center justify-center rounded-xl border border-white/10 bg-white/[0.04] text-slate-200 transition hover:border-cyan-400/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => stepZoom(1)}
            disabled={zoom >= ZOOM_MAX}
            aria-label="Zoom in"
            className="zipi-press flex h-11 w-11 items-center justify-center rounded-xl border border-white/10 bg-white/[0.04] text-slate-200 transition hover:border-cyan-400/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
        <span className="font-mono text-[10px] uppercase tracking-wider text-slate-400">
          Swipe to change · double-click to zoom
        </span>
      </div>

      {/* Thumbnail strip */}
      <div
        role="group"
        aria-label="Prototype photo thumbnails"
        className="no-scrollbar mt-2 flex min-w-0 gap-2 overflow-x-auto pb-1"
      >
        {photos.map((photo, photoIndex) => {
          const isActive = photoIndex === safeIndex;
          return (
            <button
              key={photo.id || photo.src}
              type="button"
              onClick={() => select(photoIndex)}
              aria-label={`Show prototype photo ${photoIndex + 1}`}
              aria-current={isActive ? 'true' : undefined}
              className={`zipi-press flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-xl border bg-[#040910] p-1 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300 ${
                isActive
                  ? 'border-cyan-300 shadow-[0_0_14px_rgba(0,200,232,0.35)]'
                  : 'border-white/10 hover:border-cyan-400/50'
              }`}
            >
              <CutoutThumb
                src={photo.src}
                background={photo.background}
                alt=""
                aria-hidden="true"
                loading="lazy"
                decoding="async"
                draggable="false"
                className="h-full w-full object-contain"
              />
            </button>
          );
        })}
      </div>
    </div>
  );
}
