import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useReducedMotion } from 'framer-motion';
import {
  Hand,
  Pause,
  Play,
  RotateCcw,
  RotateCw,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';

const COMPASS_LABELS = [
  { deg: 0, label: '0° FRONT' },
  { deg: 90, label: '90° RIGHT' },
  { deg: 180, label: '180° REAR' },
  { deg: 270, label: '270° LEFT' },
];

const PRESETS = [
  { id: 'front', label: 'Front', yaw: 0, tilt: 14 },
  { id: 'right', label: 'Right', yaw: 90, tilt: 48 },
  { id: 'rear', label: 'Rear', yaw: 180, tilt: 48 },
  { id: 'left', label: 'Left', yaw: 270, tilt: 48 },
  { id: 'top', label: 'Top', yaw: 0, tilt: 0 },
];

function normalizeDeg(deg) {
  return ((deg % 360) + 360) % 360;
}

function shortestAngleDiff(from, to) {
  const diff = normalizeDeg(to - from);
  return diff > 180 ? diff - 360 : diff;
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

// Compute the shortest angular distance from 0° (front) in [0, 180]
function frontDistance(yaw) {
  const n = normalizeDeg(yaw);
  return n > 180 ? 360 - n : n;
}

export default function Drone360Viewer({
  product,
  views = [],
  className = '',
  isPhone = false,
}) {
  const prefersReducedMotion = useReducedMotion();
  const stageRef = useRef(null);

  // Extract real product angle photos
  const viewSources = useMemo(() => {
    const byId = {};
    for (const v of views) {
      if (v?.id && v?.src) byId[v.id] = v.src;
    }
    const turntable = Array.isArray(product?.turntableFrames)
      ? product.turntableFrames.filter((src) => typeof src === 'string' && src.trim())
      : [];

    const fallback = byId.front || product?.image || '';
    return {
      front: byId.front || fallback,
      angle: byId.angle || byId.front || fallback,
      top: byId.top || byId.angle || fallback,
      hasTop: Boolean(byId.top),
      hasAngle: Boolean(byId.angle),
      turntable,
    };
  }, [product, views]);

  const hasMultiFrameTurntable = viewSources.turntable.length >= 4;

  // yaw: 0..360 rotation around vertical axis
  // tilt: 0 (flat overhead top-down) .. 64 (steep angled turntable / front view)
  const [yaw, setYaw] = useState(32);
  const [tilt, setTilt] = useState(46);
  const [zoom, setZoom] = useState(1);
  const [autoRotate, setAutoRotate] = useState(!prefersReducedMotion);
  const [dragging, setDragging] = useState(false);
  const [interacted, setInteracted] = useState(false);

  const yawRef = useRef(yaw);
  const tiltRef = useRef(tilt);
  const zoomRef = useRef(zoom);
  const velocityRef = useRef(0);
  const dragRef = useRef(null);
  const pinchRef = useRef(null);
  const tweenRef = useRef(null);

  yawRef.current = yaw;
  tiltRef.current = tilt;
  zoomRef.current = zoom;

  // Preload all real view images so crossfades & scrubbing are instantaneous
  useEffect(() => {
    const urls = new Set([
      viewSources.front,
      viewSources.angle,
      viewSources.top,
      ...viewSources.turntable,
    ]);
    urls.forEach((src) => {
      if (!src) return;
      const img = new Image();
      img.decoding = 'async';
      img.src = src;
    });
  }, [viewSources]);

  // Continuous auto-rotate + release inertia loop
  useEffect(() => {
    let rafId = 0;
    let lastTime = performance.now();

    const tick = (now) => {
      const dt = Math.min(48, now - lastTime);
      lastTime = now;

      if (tweenRef.current) {
        const target = tweenRef.current;
        const dy = shortestAngleDiff(yawRef.current, target.yaw);
        const dtilt = target.tilt - tiltRef.current;
        const factor = prefersReducedMotion ? 1 : 1 - Math.pow(0.001, dt / 1000);
        const nextYaw = normalizeDeg(yawRef.current + dy * factor);
        const nextTilt = tiltRef.current + dtilt * factor;

        if (Math.abs(dy) < 0.25 && Math.abs(dtilt) < 0.25) {
          setYaw(normalizeDeg(target.yaw));
          setTilt(target.tilt);
          tweenRef.current = null;
        } else {
          setYaw(nextYaw);
          setTilt(nextTilt);
        }
      } else if (!dragRef.current) {
        if (!prefersReducedMotion && Math.abs(velocityRef.current) > 0.01) {
          const nextYaw = normalizeDeg(yawRef.current + velocityRef.current * dt);
          velocityRef.current *= Math.pow(0.92, dt / 16.67);
          if (Math.abs(velocityRef.current) < 0.01) velocityRef.current = 0;
          setYaw(nextYaw);
        } else if (autoRotate && !prefersReducedMotion) {
          setYaw((prev) => normalizeDeg(prev + dt * 0.022));
        }
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [autoRotate, prefersReducedMotion]);

  // Wheel zoom inside the 360 stage
  useEffect(() => {
    const node = stageRef.current;
    if (!node) return undefined;

    const handleWheel = (event) => {
      event.preventDefault();
      setZoom((prev) => clamp(prev - event.deltaY * 0.0015, 0.8, 2.4));
    };

    node.addEventListener('wheel', handleWheel, { passive: false });
    return () => node.removeEventListener('wheel', handleWheel);
  }, []);

  // Pinch zoom for two-finger touch gestures
  useEffect(() => {
    const node = stageRef.current;
    if (!node) return undefined;

    const onTouchStart = (event) => {
      if (event.touches.length === 2) {
        const [a, b] = event.touches;
        pinchRef.current = {
          startDist: Math.max(1, Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY)),
          startZoom: zoomRef.current,
        };
      }
    };

    const onTouchMove = (event) => {
      if (event.touches.length === 2 && pinchRef.current) {
        event.preventDefault();
        const [a, b] = event.touches;
        const dist = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
        const nextZoom = pinchRef.current.startZoom * (dist / pinchRef.current.startDist);
        setZoom(clamp(nextZoom, 0.8, 2.4));
      }
    };

    const onTouchEnd = (event) => {
      if (event.touches.length < 2) pinchRef.current = null;
    };

    node.addEventListener('touchstart', onTouchStart, { passive: true });
    node.addEventListener('touchmove', onTouchMove, { passive: false });
    node.addEventListener('touchend', onTouchEnd, { passive: true });
    node.addEventListener('touchcancel', onTouchEnd, { passive: true });
    return () => {
      node.removeEventListener('touchstart', onTouchStart);
      node.removeEventListener('touchmove', onTouchMove);
      node.removeEventListener('touchend', onTouchEnd);
      node.removeEventListener('touchcancel', onTouchEnd);
    };
  }, []);

  const handlePointerDown = useCallback((event) => {
    if (event.target instanceof Element && event.target.closest('button, input, a')) {
      return;
    }
    if (pinchRef.current) return;

    tweenRef.current = null;
    velocityRef.current = 0;
    setAutoRotate(false);
    setDragging(true);
    setInteracted(true);

    dragRef.current = {
      pointerId: event.pointerId,
      lastX: event.clientX,
      lastY: event.clientY,
      lastTime: performance.now(),
    };

    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      // Safe fallback when pointer capture is unavailable
    }
  }, []);

  const handlePointerMove = useCallback((event) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId || pinchRef.current) return;

    const now = performance.now();
    const dx = event.clientX - drag.lastX;
    const dy = event.clientY - drag.lastY;
    const dt = Math.max(8, now - drag.lastTime);

    drag.lastX = event.clientX;
    drag.lastY = event.clientY;
    drag.lastTime = now;

    const yawDelta = dx * 0.55;
    const tiltDelta = dy * 0.35;

    velocityRef.current = clamp(yawDelta / dt, -0.5, 0.5);
    setYaw((prev) => normalizeDeg(prev + yawDelta));
    setTilt((prev) => clamp(prev + tiltDelta, 0, 66));
  }, []);

  const handlePointerEnd = useCallback((event) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    dragRef.current = null;
    setDragging(false);

    try {
      event.currentTarget.releasePointerCapture(event.pointerId);
    } catch {
      // Safe fallback
    }
  }, []);

  const goToPreset = useCallback((preset) => {
    setAutoRotate(false);
    setInteracted(true);
    velocityRef.current = 0;
    tweenRef.current = { yaw: preset.yaw, tilt: preset.tilt };
  }, []);

  const resetView = useCallback(() => {
    velocityRef.current = 0;
    setZoom(1);
    tweenRef.current = { yaw: 32, tilt: 46 };
    setAutoRotate(!prefersReducedMotion);
  }, [prefersReducedMotion]);

  const handleKeyDown = useCallback(
    (event) => {
      if (event.target instanceof Element && event.target.closest('input')) return;
      if (event.key === 'ArrowLeft') {
        event.preventDefault();
        setAutoRotate(false);
        setInteracted(true);
        setYaw((prev) => normalizeDeg(prev - 15));
      } else if (event.key === 'ArrowRight') {
        event.preventDefault();
        setAutoRotate(false);
        setInteracted(true);
        setYaw((prev) => normalizeDeg(prev + 15));
      } else if (event.key === 'ArrowUp') {
        event.preventDefault();
        setTilt((prev) => clamp(prev - 8, 0, 66));
      } else if (event.key === 'ArrowDown') {
        event.preventDefault();
        setTilt((prev) => clamp(prev + 8, 0, 66));
      } else if (event.key === ' ') {
        event.preventDefault();
        setAutoRotate((prev) => !prev);
      } else if (event.key === 'r' || event.key === 'R') {
        resetView();
      }
    },
    [resetView]
  );

  // Determine layer blend between real front/angle photos (low-front view) and
  // the physically accurate 360° rotating top-down turntable view.
  const roundedYaw = Math.round(normalizeDeg(yaw)) % 360;
  const distFromFront = frontDistance(yaw);

  // Show front/angle close-up blend when facing near the front at low elevation.
  const frontAngleFactor = useMemo(() => {
    if (hasMultiFrameTurntable) return 0;
    if (!viewSources.hasTop) return 1;
    const yawBlend = clamp(1 - (distFromFront - 18) / 28, 0, 1);
    const tiltBlend = clamp((tilt - 48) / 14, 0, 1);
    return yawBlend * tiltBlend;
  }, [distFromFront, hasMultiFrameTurntable, tilt, viewSources.hasTop]);

  // Between front.webp and angle.webp within front closeup
  const angleMix = clamp((tilt - 54) / 12, 0, 1);
  const signedFrontYaw = shortestAngleDiff(0, yaw);
  const frontRotateY = clamp(signedFrontYaw * 0.45, -22, 22);
  const frontRotateX = clamp((58 - tilt) * 0.65, -8, 18);

  const turntableFrameSrc = hasMultiFrameTurntable
    ? viewSources.turntable[
        Math.floor((normalizeDeg(yaw) / 360) * viewSources.turntable.length) %
          viewSources.turntable.length
      ]
    : null;

  const currentHeadingLabel =
    roundedYaw < 45 || roundedYaw >= 315
      ? 'FRONT'
      : roundedYaw < 135
        ? 'RIGHT'
        : roundedYaw < 225
          ? 'REAR'
          : 'LEFT';

  return (
    <div
      className={`relative w-full overflow-hidden rounded-3xl border border-cyan-400/35 bg-[#040910] shadow-[0_0_60px_rgba(0,200,232,0.16)] ${className}`}
    >
      {/* Interactive Drag / Touch Stage */}
      <div
        ref={stageRef}
        tabIndex={0}
        role="application"
        aria-roledescription="360-degree viewer"
        aria-label={`${product?.name || 'Drone'} 360-degree interactive viewer. Drag left or right to rotate, up or down to tilt, scroll or pinch to zoom.`}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerEnd}
        onPointerCancel={handlePointerEnd}
        onKeyDown={handleKeyDown}
        style={{ touchAction: 'none' }}
        className={`relative w-full select-none overflow-hidden outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-cyan-300 ${
          dragging ? 'cursor-grabbing' : 'cursor-grab'
        } ${isPhone ? 'h-[52dvh] min-h-[320px]' : 'aspect-square'}`}
      >
        {/* Background gradient & blueprint grid */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              'radial-gradient(circle at 50% 42%, rgba(0,200,232,0.18) 0%, rgba(4,12,24,0.92) 60%, #03070d 100%)',
          }}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-25"
          style={{
            backgroundImage:
              'linear-gradient(rgba(0,200,232,0.09) 1px, transparent 1px), linear-gradient(90deg, rgba(0,200,232,0.09) 1px, transparent 1px)',
            backgroundSize: '36px 36px',
          }}
        />

        {/* Top HUD Badge */}
        <div className="pointer-events-none absolute left-3 right-3 top-3 z-30 flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-cyan-400/40 bg-[#050e1a]/85 px-3 py-1 font-mono text-[10px] font-bold uppercase tracking-widest text-cyan-200 backdrop-blur">
            <RotateCw className="h-3 w-3 text-cyan-300" aria-hidden="true" />
            <span>360° Orbit</span>
          </span>

          <span
            aria-live="polite"
            className="inline-flex items-center gap-2 rounded-full border border-cyan-400/35 bg-[#050e1a]/85 px-3 py-1 font-mono text-[11px] font-bold tabular-nums text-white backdrop-blur"
          >
            <span className="text-cyan-300">{String(roundedYaw).padStart(3, '0')}°</span>
            <span className="text-slate-500">·</span>
            <span className="text-[10px] tracking-wider text-slate-200">
              {currentHeadingLabel}
            </span>
          </span>
        </div>

        {/* 3D Orbit Scene */}
        <div
          className="absolute inset-0 z-10 flex items-center justify-center"
          style={{ perspective: '1150px' }}
        >
          <div
            className="relative flex h-full w-full items-center justify-center transition-transform duration-75"
            style={{ transform: `scale(${zoom})` }}
          >
            {/* Multi-frame photo turntable mode (when a product provides turntableFrames) */}
            {hasMultiFrameTurntable ? (
              <div className="relative h-[78%] w-[78%] flex items-center justify-center">
                <img
                  src={turntableFrameSrc}
                  alt={`${product?.name || 'Drone'} at ${roundedYaw} degrees`}
                  draggable="false"
                  className="max-h-full max-w-full object-contain drop-shadow-[0_28px_40px_rgba(0,0,0,0.7)]"
                />
              </div>
            ) : (
              <>
                {/* 3D Tilted Turntable Ring + True 360°-Rotating Top-Down Drone */}
                <div
                  className="relative flex h-[78%] w-[78%] items-center justify-center"
                  style={{
                    opacity: 1 - frontAngleFactor,
                    transform: `rotateX(${tilt}deg)`,
                    transformStyle: 'preserve-3d',
                    pointerEvents: 'none',
                  }}
                >
                  {/* Holographic rotating degree ring */}
                  <div
                    aria-hidden="true"
                    className="absolute inset-[2%] rounded-full border border-cyan-400/35 shadow-[0_0_50px_rgba(0,200,232,0.16),inset_0_0_40px_rgba(0,200,232,0.08)]"
                    style={{
                      transform: `translateZ(-28px) rotateZ(${yaw}deg)`,
                      background:
                        'radial-gradient(circle, rgba(0,200,232,0.08) 0%, transparent 68%)',
                    }}
                  >
                    {/* Inner ring */}
                    <div className="absolute inset-[14%] rounded-full border border-dashed border-cyan-300/25" />

                    {/* 24 degree tick marks */}
                    {Array.from({ length: 24 }).map((_, i) => {
                      const major = i % 6 === 0;
                      return (
                        <span
                          key={i}
                          style={{
                            transform: `rotate(${i * 15}deg)`,
                          }}
                          className="absolute inset-0 flex justify-center"
                        >
                          <span
                            className={`block ${
                              major
                                ? 'h-3.5 w-[2px] bg-cyan-300/80'
                                : 'h-2 w-px bg-cyan-400/35'
                            }`}
                          />
                        </span>
                      );
                    })}

                    {/* Cardinal direction labels orbiting on the ring */}
                    {COMPASS_LABELS.map((item) => (
                      <span
                        key={item.deg}
                        style={{ transform: `rotate(${item.deg}deg)` }}
                        className="absolute inset-0 flex justify-center"
                      >
                        <span
                          style={{ transform: `rotate(${-item.deg - yaw}deg)` }}
                          className="mt-5 rounded bg-[#050e1a]/80 px-1.5 py-0.5 font-mono text-[9px] font-bold tracking-wider text-cyan-200"
                        >
                          {item.label}
                        </span>
                      </span>
                    ))}
                  </div>

                  {/* Ground contact shadow under drone */}
                  <div
                    aria-hidden="true"
                    className="absolute h-[58%] w-[58%] rounded-full bg-black/70 blur-2xl"
                    style={{
                      transform: `translateZ(-22px) rotateZ(${yaw}deg)`,
                    }}
                  />

                  {/* Real overhead drone photo rotating smoothly 360° */}
                  <div
                    className="relative h-[80%] w-[80%] flex items-center justify-center"
                    style={{
                      transform: `translateZ(18px) rotateZ(${yaw}deg)`,
                    }}
                  >
                    <img
                      src={viewSources.top}
                      alt={`${product?.name || 'Drone'} 360° overhead view at ${roundedYaw} degrees`}
                      draggable="false"
                      className="h-full w-full object-contain drop-shadow-[0_24px_30px_rgba(0,0,0,0.65)]"
                    />
                  </div>
                </div>

                {/* Real Front / Angle Low-Elevation Close-Up Layer */}
                {frontAngleFactor > 0.01 && (
                  <div
                    className="pointer-events-none absolute inset-0 flex items-center justify-center"
                    style={{
                      opacity: frontAngleFactor,
                      transform: `rotateX(${frontRotateX}deg) rotateY(${frontRotateY}deg)`,
                      transformStyle: 'preserve-3d',
                    }}
                  >
                    {/* Subtle ground shadow */}
                    <div
                      aria-hidden="true"
                      className="absolute bottom-[14%] h-[8%] w-[56%] rounded-[50%] bg-black/75 blur-xl"
                    />
                    <img
                      src={viewSources.front}
                      alt={`${product?.name || 'Drone'} front close-up`}
                      draggable="false"
                      style={{ opacity: 1 - angleMix }}
                      className="absolute h-[82%] w-[82%] object-contain drop-shadow-[0_22px_36px_rgba(0,0,0,0.7)]"
                    />
                    {viewSources.hasAngle && (
                      <img
                        src={viewSources.angle}
                        alt={`${product?.name || 'Drone'} low-angle close-up`}
                        draggable="false"
                        style={{ opacity: angleMix }}
                        className="absolute h-[82%] w-[82%] object-contain drop-shadow-[0_22px_36px_rgba(0,0,0,0.7)]"
                      />
                    )}
                  </div>
                )}
              </>
            )}
          </div>
        </div>

        {/* Drag-with-hand hint pill (fades once user interacts) */}
        {!interacted && (
          <div className="pointer-events-none absolute bottom-4 left-1/2 z-30 -translate-x-1/2">
            <div className="inline-flex items-center gap-2 whitespace-nowrap rounded-full border border-cyan-300/45 bg-[#050e1a]/90 px-3.5 py-1.5 font-mono text-[10px] font-bold uppercase tracking-wider text-cyan-100 shadow-[0_0_24px_rgba(0,200,232,0.28)] backdrop-blur">
              <Hand className="h-3.5 w-3.5 animate-pulse text-cyan-300" aria-hidden="true" />
              <span>Drag to rotate 360°</span>
            </div>
          </div>
        )}

        {/* Right Floating Zoom & Auto-Spin Stack */}
        <div className="absolute bottom-3 right-3 z-30 flex flex-col gap-1.5">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setAutoRotate((prev) => !prev);
              setInteracted(true);
            }}
            aria-label={autoRotate ? 'Pause auto-rotate' : 'Play auto-rotate'}
            aria-pressed={autoRotate}
            title={autoRotate ? 'Pause rotation' : 'Auto-rotate'}
            className={`inline-flex h-9 w-9 items-center justify-center rounded-full border backdrop-blur transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300 ${
              autoRotate
                ? 'border-cyan-300 bg-cyan-300 text-[#031018]'
                : 'border-white/20 bg-[#050e1a]/85 text-slate-200 hover:border-cyan-400 hover:text-white'
            }`}
          >
            {autoRotate ? (
              <Pause className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <Play className="h-3.5 w-3.5" aria-hidden="true" />
            )}
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setZoom((prev) => clamp(prev + 0.2, 0.8, 2.4));
            }}
            aria-label="Zoom in"
            className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-white/20 bg-[#050e1a]/85 text-slate-200 backdrop-blur transition hover:border-cyan-400 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300"
          >
            <ZoomIn className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setZoom((prev) => clamp(prev - 0.2, 0.8, 2.4));
            }}
            aria-label="Zoom out"
            className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-white/20 bg-[#050e1a]/85 text-slate-200 backdrop-blur transition hover:border-cyan-400 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300"
          >
            <ZoomOut className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              resetView();
            }}
            aria-label="Reset 360° view"
            className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-white/20 bg-[#050e1a]/85 text-slate-200 backdrop-blur transition hover:border-cyan-400 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Controls Strip: Angle Scrubber, Tilt & Presets */}
      <div className="space-y-3 border-t border-cyan-400/20 bg-[#07101c]/95 px-3 py-3 sm:px-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block">
            <div className="mb-1 flex items-center justify-between font-mono text-[10px] uppercase tracking-wider text-slate-400">
              <span>Rotation</span>
              <span className="tabular-nums text-cyan-300">{roundedYaw}°</span>
            </div>
            <input
              type="range"
              min={0}
              max={359}
              step={1}
              value={roundedYaw}
              aria-label="360-degree rotation angle"
              onChange={(e) => {
                setAutoRotate(false);
                setInteracted(true);
                tweenRef.current = null;
                velocityRef.current = 0;
                setYaw(Number(e.target.value));
              }}
              className="h-1.5 w-full cursor-pointer appearance-none rounded-full bg-white/15 accent-cyan-300"
            />
          </label>

          {!hasMultiFrameTurntable && (
            <label className="block">
              <div className="mb-1 flex items-center justify-between font-mono text-[10px] uppercase tracking-wider text-slate-400">
                <span>Camera Tilt</span>
                <span className="tabular-nums text-cyan-300">
                  {tilt < 15 ? 'Top' : tilt < 52 ? 'Orbit' : 'Front'}
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={66}
                step={1}
                value={Math.round(tilt)}
                aria-label="Camera elevation tilt"
                onChange={(e) => {
                  setInteracted(true);
                  tweenRef.current = null;
                  setTilt(Number(e.target.value));
                }}
                className="h-1.5 w-full cursor-pointer appearance-none rounded-full bg-white/15 accent-cyan-300"
              />
            </label>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              onClick={() => goToPreset(preset)}
              className="rounded-lg border border-white/15 bg-white/[0.04] px-2.5 py-1 font-mono text-[10px] font-bold uppercase tracking-wider text-slate-200 transition hover:border-cyan-300 hover:text-cyan-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300"
            >
              {preset.label}
            </button>
          ))}
          <span className="ml-auto font-mono text-[9px] uppercase tracking-wider text-slate-500">
            {hasMultiFrameTurntable
              ? `${viewSources.turntable.length}-frame turntable`
              : 'Interactive orbit from front, angle & top photos'}
          </span>
        </div>
      </div>
    </div>
  );
}
