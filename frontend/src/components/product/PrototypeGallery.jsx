import { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Minus, Plus, RotateCcw } from 'lucide-react';

/**
 * Prototype-photo gallery with the same viewer behaviour as the photo stage:
 * dark stage with radial backdrop + grid, loading shimmer, zoom (buttons,
 * ctrl/pinch wheel, double-click), pan while zoomed, horizontal swipe to
 * change photo, arrow-key navigation, a thumbnail strip and the
 * "Prototype unit" tag. All touch targets are at least 44px.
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
  const stageRef = useRef(null);
  const dragRef = useRef(null);
  const zoomRef = useRef(zoom);
  zoomRef.current = zoom;

  const safeIndex = total > 0 ? ((index % total) + total) % total : 0;
  const active = total > 0 ? photos[safeIndex] : null;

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
              src={active.src}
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
              className={`pointer-events-none absolute inset-0 z-[3] block h-full w-full select-none object-contain transition-opacity duration-300 ${
                activeLoaded ? 'opacity-100' : 'opacity-0'
              }`}
            />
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
              <img
                src={photo.src}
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
