import { useCallback, useEffect, useRef, useState } from 'react';
import { Pause, Play } from 'lucide-react';

/**
 * Lazy 360° spin viewer for the Spin tab.
 *
 * - Drag (mouse / touch) maps one stage-width of travel to one full turn,
 *   with eased inertia and wrap-around; arrow keys step one frame.
 * - The nearest frame is shown; below 24 frames the two nearest frames
 *   cross-fade so the rotation stays smooth.
 * - Auto-rotate (Play / Pause) runs via requestAnimationFrame at ~30°/s and
 *   pauses when the tab is hidden or the stage scrolls off-screen; it is off
 *   entirely for prefers-reduced-motion and low-power (staticMode).
 * - Faint ground ring + live angle label.
 * - The selected colourway's frames preload in the background after the tab
 *   opens, and switching colourways keeps the old frames on screen until the
 *   new set has decoded (no blank flash).
 */
const AUTO_ROTATE_DEG_PER_SEC = 30;
const INERTIA_FLOOR_DEG_PER_SEC = 2;
const MAX_VELOCITY_DEG_PER_SEC = 900;
const BLEND_FRAME_LIMIT = 24;

const wrap360 = (value) => ((value % 360) + 360) % 360;

export default function SpinViewer({
  frames = [],
  degreesPerFrame = 0,
  label = '',
  productName = 'product',
  staticMode = false,
}) {
  const [shown, setShown] = useState(() => ({
    frames: Array.isArray(frames) ? frames : [],
    degreesPerFrame: Number(degreesPerFrame) || 0,
  }));
  const [angle, setAngle] = useState(0);
  const [playing, setPlaying] = useState(!staticMode);
  const [dragging, setDragging] = useState(false);
  const [loaded, setLoaded] = useState(() => new Set());
  const [broken, setBroken] = useState(() => new Set());

  const stageRef = useRef(null);
  const angleRef = useRef(0);
  const velocityRef = useRef(0);
  const draggingRef = useRef(false);
  const dragRef = useRef(null);
  const playingRef = useRef(playing);
  const staticRef = useRef(staticMode);
  const visibleRef = useRef(true);
  const rafRef = useRef(null);
  const lastTsRef = useRef(0);
  const tickRef = useRef(null);
  const shownRef = useRef(shown);

  playingRef.current = playing;
  staticRef.current = staticMode;
  shownRef.current = shown;

  const markLoaded = useCallback((src) => {
    setLoaded((prev) => (prev.has(src) ? prev : new Set(prev).add(src)));
  }, []);
  const markBroken = useCallback((src) => {
    setBroken((prev) => (prev.has(src) ? prev : new Set(prev).add(src)));
  }, []);

  const stopLoop = useCallback(() => {
    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    lastTsRef.current = 0;
  }, []);

  const startLoop = useCallback(() => {
    if (rafRef.current !== null) return;
    lastTsRef.current = 0;
    rafRef.current = window.requestAnimationFrame((ts) => tickRef.current?.(ts));
  }, []);

  const tick = (ts) => {
    rafRef.current = window.requestAnimationFrame((nextTs) => tickRef.current?.(nextTs));
    if (document.hidden || !visibleRef.current || draggingRef.current) {
      lastTsRef.current = ts;
      return;
    }
    const dt = lastTsRef.current ? Math.min(0.05, (ts - lastTsRef.current) / 1000) : 0;
    lastTsRef.current = ts;
    const autoRotating = playingRef.current && !staticRef.current;
    const velocity = velocityRef.current;
    if (!autoRotating && Math.abs(velocity) <= INERTIA_FLOOR_DEG_PER_SEC) {
      // Nothing to animate: park the loop until the next interaction.
      velocityRef.current = 0;
      stopLoop();
      return;
    }
    let next = angleRef.current;
    if (autoRotating) next += AUTO_ROTATE_DEG_PER_SEC * dt;
    if (Math.abs(velocity) > INERTIA_FLOOR_DEG_PER_SEC) {
      next += velocity * dt;
      // Eased inertia decay (time-based, frame-rate independent).
      velocityRef.current = velocity * Math.pow(0.05, dt);
    }
    angleRef.current = wrap360(next);
    setAngle(angleRef.current);
  };
  tickRef.current = tick;

  // Keep the previous colourway's frames on screen until every frame of the
  // new set has decoded — switching colourways never flashes blank.
  useEffect(() => {
    const nextFrames = Array.isArray(frames) ? frames : [];
    if (nextFrames === shownRef.current.frames) return undefined;
    if (nextFrames.length === 0) {
      setShown({ frames: nextFrames, degreesPerFrame: Number(degreesPerFrame) || 0 });
      return undefined;
    }
    let cancelled = false;
    let settled = 0;
    let applied = false;
    const done = () => {
      settled += 1;
      if (!applied && !cancelled && settled >= nextFrames.length) {
        applied = true;
        setShown({ frames: nextFrames, degreesPerFrame: Number(degreesPerFrame) || 0 });
      }
    };
    nextFrames.forEach((src) => {
      const image = new Image();
      image.decoding = 'async';
      image.onload = done;
      image.onerror = done;
      image.src = src;
      if (image.complete) done();
    });
    return () => {
      cancelled = true;
    };
  }, [frames, degreesPerFrame]);

  // Preload the selected colourway's frames in the background once the tab
  // has opened (idle callback when available).
  useEffect(() => {
    const list = Array.isArray(frames) ? frames : [];
    if (list.length === 0) return undefined;
    let cancelled = false;
    const preload = () => {
      if (cancelled) return;
      list.forEach((src) => {
        const image = new Image();
        image.decoding = 'async';
        image.src = src;
      });
    };
    if (typeof window.requestIdleCallback === 'function') {
      const idleId = window.requestIdleCallback(preload);
      return () => {
        cancelled = true;
        window.cancelIdleCallback(idleId);
      };
    }
    const timerId = window.setTimeout(preload, 200);
    return () => {
      cancelled = true;
      window.clearTimeout(timerId);
    };
  }, [frames]);

  // Auto-rotate loop starts when Play is on; the loop parks itself when there
  // is nothing left to animate (paused + inertia settled).
  useEffect(() => {
    if (playing && !staticMode && visibleRef.current && !document.hidden) startLoop();
  }, [playing, staticMode, startLoop]);

  // Pause while the document is hidden.
  useEffect(() => {
    const onVisibility = () => {
      if (document.hidden) {
        stopLoop();
      } else if (playingRef.current && visibleRef.current && !staticRef.current) {
        startLoop();
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, [startLoop, stopLoop]);

  // Pause while the stage is scrolled off-screen.
  useEffect(() => {
    const stage = stageRef.current;
    if (!stage || typeof IntersectionObserver === 'undefined') {
      visibleRef.current = true;
      return undefined;
    }
    const observer = new IntersectionObserver(
      ([entry]) => {
        visibleRef.current = entry.isIntersecting;
        if (entry.isIntersecting) {
          if (playingRef.current && !staticRef.current && !document.hidden) startLoop();
        } else {
          stopLoop();
        }
      },
      { threshold: 0.25 }
    );
    observer.observe(stage);
    return () => observer.disconnect();
  }, [startLoop, stopLoop]);

  useEffect(
    () => () => {
      stopLoop();
    },
    [stopLoop]
  );

  const handlePointerDown = (event) => {
    if (event.target?.closest?.('button')) return;
    if (event.button !== undefined && event.button !== 0) return;
    const stage = stageRef.current;
    const width = (stage && stage.getBoundingClientRect().width) || 1;
    dragRef.current = {
      id: event.pointerId,
      width,
      startX: event.clientX,
      startAngle: angleRef.current,
      lastX: event.clientX,
      lastT: performance.now(),
    };
    draggingRef.current = true;
    velocityRef.current = 0;
    setDragging(true);
    if (typeof event.currentTarget.setPointerCapture === 'function') {
      event.currentTarget.setPointerCapture(event.pointerId);
    }
  };

  const handlePointerMove = (event) => {
    const drag = dragRef.current;
    if (!drag || drag.id !== event.pointerId || !draggingRef.current) return;
    // One stage-width of drag = one full 360° turn.
    const totalDx = event.clientX - drag.startX;
    angleRef.current = wrap360(drag.startAngle + (totalDx / drag.width) * 360);
    const now = performance.now();
    const dt = (now - drag.lastT) / 1000;
    if (dt > 0.008) {
      const instant = (((event.clientX - drag.lastX) / drag.width) * 360) / dt;
      velocityRef.current = Math.max(
        -MAX_VELOCITY_DEG_PER_SEC,
        Math.min(MAX_VELOCITY_DEG_PER_SEC, instant)
      );
      drag.lastX = event.clientX;
      drag.lastT = now;
    }
    setAngle(angleRef.current);
  };

  const endDrag = (event) => {
    const drag = dragRef.current;
    if (!drag || drag.id !== event.pointerId) return;
    dragRef.current = null;
    draggingRef.current = false;
    setDragging(false);
    if (Math.abs(velocityRef.current) < INERTIA_FLOOR_DEG_PER_SEC) velocityRef.current = 0;
    // Resume inertia (and auto-rotate if it is on); the loop parks itself.
    startLoop();
  };

  const stepFrame = (direction) => {
    const step =
      shown.degreesPerFrame ||
      (shown.frames.length > 0 ? 360 / shown.frames.length : AUTO_ROTATE_DEG_PER_SEC);
    velocityRef.current = 0;
    angleRef.current = wrap360(angleRef.current + direction * step);
    setAngle(angleRef.current);
  };

  const handleKeyDown = (event) => {
    if (event.key === 'ArrowRight') {
      event.preventDefault();
      stepFrame(1);
    } else if (event.key === 'ArrowLeft') {
      event.preventDefault();
      stepFrame(-1);
    } else if (event.key === 'Home') {
      event.preventDefault();
      velocityRef.current = 0;
      angleRef.current = 0;
      setAngle(0);
    }
  };

  const frameCount = shown.frames.length;
  const stepDegrees =
    shown.degreesPerFrame || (frameCount > 0 ? 360 / frameCount : 0);
  const position = stepDegrees > 0 ? angle / stepDegrees : 0;
  const baseIndex =
    frameCount > 0 ? ((Math.floor(position) % frameCount) + frameCount) % frameCount : 0;
  const nearestIndex =
    frameCount > 0 ? ((Math.round(position) % frameCount) + frameCount) % frameCount : 0;
  const blend = position - Math.floor(position);
  const nextIndex = frameCount > 0 ? (baseIndex + 1) % frameCount : 0;
  const blendEnabled = frameCount > 0 && frameCount < BLEND_FRAME_LIMIT;
  const primarySrc = blendEnabled ? shown.frames[baseIndex] : shown.frames[nearestIndex];
  const primaryLoaded = Boolean(primarySrc && loaded.has(primarySrc));
  const allBroken = frameCount > 0 && shown.frames.every((src) => broken.has(src));

  if (frameCount === 0) {
    return (
      <div className="zipi-card-glow w-full min-w-0 rounded-2xl border border-cyan-400/25 bg-[#08121f]/95 p-5 text-center">
        <p className="font-mono text-[10px] uppercase tracking-wider text-slate-400">
          Spin frames for this colourway are not available yet.
        </p>
      </div>
    );
  }

  const markImageLoaded = (src) => (event) => {
    const image = event.currentTarget;
    const finish = () => markLoaded(src);
    if (typeof image.decode === 'function') {
      image.decode().then(finish).catch(finish);
    } else {
      finish();
    }
  };

  return (
    <div className="zipi-card-glow w-full min-w-0 rounded-2xl border border-cyan-400/25 bg-[#08121f]/95 p-2.5 shadow-[0_12px_36px_rgba(0,0,0,0.45)] sm:p-3">
      <div className="flex min-w-0 items-center justify-between gap-2 px-1 pb-2">
        <span className="min-w-0 truncate font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-cyan-300">
          360° Spin{label ? ` — ${label}` : ''}
        </span>
        <span className="shrink-0 font-mono text-[10px] uppercase tracking-wider text-slate-400">
          Frame {nearestIndex + 1} / {frameCount}
        </span>
      </div>

      <div
        ref={stageRef}
        role="group"
        tabIndex={0}
        aria-label={`${productName} 360 degree spin${label ? ` (${label})` : ''}. Drag left or right, or use the arrow keys, to rotate.`}
        onKeyDown={handleKeyDown}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        className={`zipi-photo-stage relative block aspect-square w-full touch-pan-y select-none overflow-hidden rounded-2xl border border-cyan-400/25 bg-[#040910] outline-none focus-visible:ring-2 focus-visible:ring-cyan-300 ${
          dragging ? 'cursor-grabbing' : 'cursor-grab'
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

        {/* Faint ground ring under the controller */}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute bottom-[9%] left-1/2 z-[5] h-[8%] w-[58%] -translate-x-1/2 rounded-[50%] border border-cyan-400/30 bg-cyan-400/5 shadow-[0_0_28px_rgba(0,200,232,0.15)]"
        />

        {/* Frame stack */}
        <span className="absolute inset-0 z-[10] flex items-center justify-center">
          <span className="relative block h-full w-full">
            {!primaryLoaded && !allBroken && (
              <span
                aria-hidden="true"
                className="zipi-shimmer pointer-events-none absolute inset-0 z-[1] block"
              />
            )}
            {blendEnabled ? (
              <>
                <img
                  key={`base-${shown.frames[baseIndex]}`}
                  src={shown.frames[baseIndex]}
                  alt=""
                  aria-hidden="true"
                  draggable="false"
                  decoding="async"
                  onLoad={markImageLoaded(shown.frames[baseIndex])}
                  onError={() => markBroken(shown.frames[baseIndex])}
                  className={`pointer-events-none absolute inset-0 z-[2] block h-full w-full select-none object-contain transition-opacity duration-150 ${
                    loaded.has(shown.frames[baseIndex]) ? 'opacity-100' : 'opacity-0'
                  }`}
                />
                <img
                  key={`next-${shown.frames[nextIndex]}`}
                  src={shown.frames[nextIndex]}
                  alt=""
                  aria-hidden="true"
                  draggable="false"
                  decoding="async"
                  onLoad={markImageLoaded(shown.frames[nextIndex])}
                  onError={() => markBroken(shown.frames[nextIndex])}
                  style={{ opacity: loaded.has(shown.frames[nextIndex]) ? blend : 0 }}
                  className="pointer-events-none absolute inset-0 z-[3] block h-full w-full select-none object-contain"
                />
              </>
            ) : (
              <img
                key={`near-${shown.frames[nearestIndex]}`}
                src={shown.frames[nearestIndex]}
                alt={`${productName} spin frame ${nearestIndex + 1} of ${frameCount}`}
                draggable="false"
                decoding="async"
                onLoad={markImageLoaded(shown.frames[nearestIndex])}
                onError={() => markBroken(shown.frames[nearestIndex])}
                className={`pointer-events-none absolute inset-0 z-[2] block h-full w-full select-none object-contain transition-opacity duration-150 ${
                  loaded.has(shown.frames[nearestIndex]) ? 'opacity-100' : 'opacity-0'
                }`}
              />
            )}
            {allBroken && (
              <span className="absolute inset-0 z-[4] flex items-center justify-center px-6 text-center font-mono text-[10px] uppercase tracking-wider text-slate-500">
                Spin frames unavailable
              </span>
            )}
          </span>
        </span>

        {/* Live angle label */}
        <span className="pointer-events-none absolute bottom-3 left-3 z-[15] rounded-full border border-white/10 bg-[#040910]/80 px-2.5 py-1 font-mono text-[10px] font-bold uppercase tracking-wider text-cyan-200 backdrop-blur">
          {String(Math.round(angle) % 360).padStart(3, '0')}°
        </span>
        <span className="pointer-events-none absolute bottom-3 right-3 z-[15] rounded-full border border-white/10 bg-[#040910]/80 px-2.5 py-1 font-mono text-[10px] uppercase tracking-wider text-slate-400 backdrop-blur">
          Drag to rotate
        </span>
      </div>

      <div className="mt-2 flex min-w-0 flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => setPlaying((current) => !current)}
          disabled={staticMode}
          aria-pressed={playing}
          title={
            staticMode
              ? 'Auto-rotate is off to reduce motion'
              : playing
                ? 'Pause auto-rotate'
                : 'Play auto-rotate'
          }
          className="zipi-press inline-flex min-h-11 items-center gap-2 rounded-full border border-cyan-400/40 bg-cyan-400/10 px-4 py-2 font-mono text-[11px] font-bold uppercase tracking-wider text-cyan-100 transition hover:border-cyan-300 hover:bg-cyan-400/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300 disabled:cursor-not-allowed disabled:opacity-40"
        >
          {playing ? (
            <Pause className="h-4 w-4" aria-hidden="true" />
          ) : (
            <Play className="h-4 w-4" aria-hidden="true" />
          )}
          <span>{playing ? 'Pause' : 'Play'}</span>
        </button>
        <span className="font-mono text-[10px] uppercase tracking-wider text-slate-400">
          Arrow keys step · one drag = one turn
        </span>
      </div>
    </div>
  );
}
