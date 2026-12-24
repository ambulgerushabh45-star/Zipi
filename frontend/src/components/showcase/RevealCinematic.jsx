import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AnimatePresence,
  motion,
  useDragControls,
  useMotionValue,
  useReducedMotion,
  useSpring,
} from 'framer-motion';
import { Link, useSearchParams } from 'react-router-dom';
import { ChevronLeft, FileText, RotateCcw, RotateCw, Smartphone, X } from 'lucide-react';
import { getProduct } from '@/data/products';
import { formatPrice } from '@/lib/format';
import { shouldRequestSpecSheet } from '@/lib/productMeta';
import useDeviceProfile from '@/hooks/useDeviceProfile';
import useCutout from '@/hooks/useCutout';
import { useFocusTrap } from '@/hooks/useFocusTrap';
import useIdlePreload from '@/hooks/useIdlePreload';
import SpecsCounter from '@/components/showcase/effects/SpecsCounter';
import Drone3DViewer from '@/components/showcase/Drone3DViewer';
import Drone360Viewer from '@/components/showcase/Drone360Viewer';
import { CONTROLLER_TYPES, getControllerType } from '@/components/showcase/controllerTypes';
import AngleDetailsSection from '@/components/product/AngleDetailsSection';
import RequestSpecSheetCard from '@/components/product/RequestSpecSheetCard';

const HUD_BRACKETS = [
  'M 4 14 L 4 4 L 14 4',
  'M 86 4 L 96 4 L 96 14',
  'M 96 86 L 96 96 L 86 96',
  'M 14 96 L 4 96 L 4 86',
];

const DUST_PARTICLES = Array.from({ length: 16 }, (_, index) => {
  const seedA = (index * 73 + 19) % 100;
  const seedB = (index * 37 + 11) % 100;
  const near = index % 3 === 0;
  return {
    id: index,
    left: 6 + seedA * 0.88,
    top: 10 + seedB * 0.8,
    size: near ? 5 : index % 4 === 0 ? 3 : 2,
    duration: near ? 13 + (index % 5) * 2 : 18 + (index % 4) * 3,
    delay: (index % 6) * 0.65,
    driftX: (index % 2 === 0 ? 1 : -1) * (near ? 16 : 9),
    driftY: near ? -24 : -15,
    opacity: near ? 0.3 : 0.42,
    near,
  };
});

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

export default function RevealCinematic({
  productId,
  origin = null,
  onClose,
  onExit = null,
  mode = 'modal',
  initialView = null,
  defaultMode = 'hologram',
  views = null,
}) {
  const product = getProduct(productId);
  if (!product) return null;

  return (
    <RevealExperience
      key={`${product.id}:${mode}:${defaultMode}`}
      product={product}
      views={views}
      origin={origin}
      onClose={onClose}
      onExit={onExit}
      mode={mode}
      initialView={initialView}
      defaultMode={defaultMode}
    />
  );
}

function RevealExperience({
  product,
  views: viewsOverride = null,
  origin,
  onClose,
  onExit,
  mode,
  initialView,
  defaultMode,
}) {
  const isModal = mode === 'modal';
  const isStage2 = mode === 'stage2';
  const isLayer = isModal || isStage2;
  const rootRef = useRef(null);
  const stageRef = useRef(null);
  const stageInnerRef = useRef(null);
  const onCloseRef = useRef(onClose);
  const onExitRef = useRef(onExit);
  const exitingRef = useRef(false);
  const exitTimerRef = useRef(null);
  const historyGuardRef = useRef(false);
  const beginExitRef = useRef(null);
  const rippleIdRef = useRef(0);
  const rippleTimersRef = useRef(new Set());
  const initialRippleRef = useRef(false);
  const activeIndexRef = useRef(0);
  const zoomRef = useRef(1);
  const pinchRef = useRef(null);
  const touchStartRef = useRef(null);
  const dragScrubRef = useRef(null);
  const panDragRef = useRef(null);
  const panTouchRef = useRef(null);
  const panRef = useRef({ x: 0, y: 0 });
  const lastTapRef = useRef(null);
  const toastTimerRef = useRef(null);

  const prefersReducedMotion = useReducedMotion();
  const { isDesktop, isTouch, saveData, slowConnection } = useDeviceProfile();
  const [searchParams, setSearchParams] = useSearchParams();

  const lowPower = Boolean(
    saveData ||
      slowConnection ||
      (typeof navigator !== 'undefined' &&
        Number(navigator.hardwareConcurrency) > 0 &&
        Number(navigator.hardwareConcurrency) <= 2) ||
      (typeof navigator !== 'undefined' &&
        Number(navigator.deviceMemory) > 0 &&
        Number(navigator.deviceMemory) <= 2)
  );
  const staticMode = Boolean(prefersReducedMotion || lowPower);
  const calibrateEnabled =
    import.meta.env.DEV && searchParams.get('calibrate') === '1';
  const pointerFxEnabled = !staticMode && isDesktop && !isTouch && !calibrateEnabled;
  const pointerTiltEnabled = !staticMode && !isTouch && !calibrateEnabled;
  const deviceTiltCapable = !staticMode && isTouch && !calibrateEnabled;

  const isController = product.id === 'zipi-controller';
  const uses3DViewer = product.id === 'compact-fpv' || isController || Boolean(product.model3d);
  const prototypePhotos = useMemo(
    () =>
      Array.isArray(product.prototypePhotos)
        ? product.prototypePhotos.filter((photo) => photo && photo.src)
        : [],
    [product.prototypePhotos]
  );

  const views = useMemo(() => {
    // For Zipi Controller, map each view button to a single clean controller
    // image (no Design Prototype label, no multi-image gallery strip).
    if (isController && prototypePhotos.length > 0) {
      const frontPhoto = prototypePhotos.find((p) => p.id === 'proto-11') || prototypePhotos[0];
      const anglePhoto = prototypePhotos.find((p) => p.id === 'proto-07') || prototypePhotos[1] || frontPhoto;
      const rearPhoto = prototypePhotos.find((p) => p.id === 'proto-08') || null;
      const overrideViews = Array.isArray(viewsOverride) ? viewsOverride : [];
      const leftView = overrideViews.find((v) => v?.id === 'left');
      const rightView = overrideViews.find((v) => v?.id === 'right');

      const list = [
        { id: 'front', label: 'Front', src: frontPhoto.src },
        { id: 'angle', label: 'Angle', src: anglePhoto.src },
      ];
      if (leftView?.src) list.push({ id: 'left', label: 'Left', src: leftView.src });
      if (rightView?.src) list.push({ id: 'right', label: 'Right', src: rightView.src });
      if (rearPhoto?.src) list.push({ id: 'rear', label: 'Rear', src: rearPhoto.src });
      return list;
    }
    // An explicit views list (e.g. the selected colourway's views) wins over the product's own views.
    const source = Array.isArray(viewsOverride)
      ? viewsOverride
      : Array.isArray(product.views)
        ? product.views
        : [];
    return source.filter(
      (view) => view && view.id && typeof view.src === 'string' && view.src.trim()
    );
  }, [isController, prototypePhotos, viewsOverride, product]);

  const displayViews = useMemo(() => {
    if (views.length > 0) return views;
    return [{ id: 'front', label: 'Front', src: product.image || '' }];
  }, [views, product.image]);

  const hotspots = useMemo(
    () => (Array.isArray(product.hotspots) ? product.hotspots : []),
    [product.hotspots]
  );

  const viewCount = displayViews.length;
  const canDragScrub = viewCount >= 5;

  const [activeViewIndex, setActiveViewIndex] = useState(() => {
    const requested =
      initialView || (!isModal ? searchParams.get('view') : null);
    const index = displayViews.findIndex((view) => view.id === requested);
    return index >= 0 ? index : 0;
  });
  activeIndexRef.current = activeViewIndex;

  const safeIndex = clamp(activeViewIndex, 0, Math.max(0, viewCount - 1));
  const activeView = displayViews[safeIndex] || displayViews[0];
  const activeViewId = activeView?.id;

  // Strip white studio backdrop from controller prototype PNGs so they float
  // cleanly on the dark cyan stage just like the drone.
  const controllerCutout = useCutout(isController ? activeView?.src : null, isController);
  const activeViewShownSrc =
    isController && controllerCutout.url ? controllerCutout.url : activeView?.src;

  const [displayMode, setDisplayMode] = useState(() =>
    defaultMode === 'hologram' ? 'hologram' : 'photo'
  );
  const [view360Active, setView360Active] = useState(() => {
    const modeParam = searchParams.get('mode');
    const viewParam = searchParams.get('view');
    return defaultMode === '3d' || modeParam === '360' || modeParam === '3d' || viewParam === '360';
  });
  const [preset3D, setPreset3D] = useState('iso');
  const [controllerTypeId, setControllerTypeId] = useState(() => {
    const requestedType = searchParams.get('type');
    return CONTROLLER_TYPES.some((t) => t.id === requestedType) ? requestedType : 'original';
  });
  const activeControllerType = useMemo(
    () => getControllerType(controllerTypeId),
    [controllerTypeId]
  );
  const selectControllerType = useCallback(
    (typeId) => {
      if (!CONTROLLER_TYPES.some((t) => t.id === typeId)) return;
      setControllerTypeId(typeId);
      if (!isModal) {
        setSearchParams(
          (prev) => {
            const next = new URLSearchParams(prev);
            if (typeId === 'original') next.delete('type');
            else next.set('type', typeId);
            return next;
          },
          { replace: true }
        );
      }
    },
    [isModal, setSearchParams]
  );
  const [selectedHotspotId, setSelectedHotspotId] = useState(null);
  const [hotspotCardOpen, setHotspotCardOpen] = useState(false);
  const [stage, setStage] = useState('dive');
  const [exiting, setExiting] = useState(false);
  const [ripples, setRipples] = useState([]);
  const [editPoint, setEditPoint] = useState(null);
  const [calibratePoint, setCalibratePoint] = useState(null);
  const editHotspotsEnabled =
    Boolean(import.meta.env.DEV) && searchParams.get('editHotspots') === '1';
  const classNameDotLayer = calibrateEnabled ? 'absolute inset-0 z-30' : 'pointer-events-none absolute inset-0 z-30';
  const [cometVisible, setCometVisible] = useState(false);
  const [pageVisible, setPageVisible] = useState(
    () => (typeof document === 'undefined' ? true : !document.hidden)
  );
  const [inView, setInView] = useState(true);
  const [isPhone, setIsPhone] = useState(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return false;
    }
    return window.matchMedia('(max-width: 640px)').matches;
  });

  const [zoom, setZoom] = useState(1);
  const [scrubbing, setScrubbing] = useState(false);
  const [deviceTiltOn, setDeviceTiltOn] = useState(false);
  const [deviceTiltBlocked, setDeviceTiltBlocked] = useState(false);
  const [tiltToast, setTiltToast] = useState('');
  const [sheetOpen, setSheetOpen] = useState(false);
  const [stageContentSize, setStageContentSize] = useState({ width: 0, height: 0 });
  const [loadedViews, setLoadedViews] = useState(() => new Set());
  const sheetDragControls = useDragControls();

  const markViewLoaded = useCallback((viewId) => {
    if (!viewId) return;
    setLoadedViews((prev) => {
      if (prev.has(viewId)) return prev;
      const next = new Set(prev);
      next.add(viewId);
      return next;
    });
  }, []);
  const activeViewLoaded = Boolean(activeViewId && loadedViews.has(activeViewId));
  useIdlePreload(displayViews, loadedViews.size > 0, markViewLoaded);

  const pointerX = useMotionValue(-120);
  const pointerY = useMotionValue(-120);
  const panX = useMotionValue(0);
  const panY = useMotionValue(0);
  const cometTailX = useSpring(pointerX, { stiffness: 120, damping: 18, mass: 0.5 });
  const cometTailY = useSpring(pointerY, { stiffness: 120, damping: 18, mass: 0.5 });
  const tiltInputX = useMotionValue(0);
  const tiltInputY = useMotionValue(0);
  const tiltX = useSpring(tiltInputX, { stiffness: 150, damping: 20, mass: 0.4 });
  const tiltY = useSpring(tiltInputY, { stiffness: 150, damping: 20, mass: 0.4 });
  const highlightInputX = useMotionValue(0);
  const highlightInputY = useMotionValue(0);
  const highlightX = useSpring(highlightInputX, { stiffness: 90, damping: 20, mass: 0.4 });
  const highlightY = useSpring(highlightInputY, { stiffness: 90, damping: 20, mass: 0.4 });

  const sceneActive = pageVisible && inView;

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    onExitRef.current = onExit;
  }, [onExit]);

  const beginExit = useCallback(
    (viaHistory = false) => {
      if (!isLayer || exitingRef.current) return;
      exitingRef.current = true;
      setExiting(true);
      setCometVisible(false);
      setSheetOpen(false);
      tiltInputX.set(0);
      tiltInputY.set(0);
      highlightInputX.set(0);
      highlightInputY.set(0);

      if (isModal && historyGuardRef.current) {
        historyGuardRef.current = false;
        if (!viaHistory) {
          window.history.back();
        }
      }

      const durationMs = staticMode ? 220 : 520;
      exitTimerRef.current = window.setTimeout(() => {
        const finishExit = onExitRef.current || onCloseRef.current;
        finishExit?.();
      }, durationMs);
    },
    [
      highlightInputX,
      highlightInputY,
      isLayer,
      isModal,
      staticMode,
      tiltInputX,
      tiltInputY,
    ]
  );
  beginExitRef.current = beginExit;

  const trapClose = useCallback(() => {
    beginExit(false);
  }, [beginExit]);
  useFocusTrap(isLayer, rootRef, trapClose, { lockScroll: true });

  // Track the phone breakpoint (<= 640px) for compact stage/hotspot controls.
  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return undefined;
    }
    const query = window.matchMedia('(max-width: 640px)');
    const update = () => setIsPhone(query.matches);
    update();
    if (typeof query.addEventListener === 'function') {
      query.addEventListener('change', update);
    } else {
      query.addListener?.(update);
    }
    return () => {
      if (typeof query.removeEventListener === 'function') {
        query.removeEventListener('change', update);
      } else {
        query.removeListener?.(update);
      }
    };
  }, []);

  // Browser Back reverses a modal reveal instead of leaving the page underneath.
  useEffect(() => {
    if (!isModal || typeof window === 'undefined' || !window.history?.pushState) {
      return undefined;
    }
    if (!historyGuardRef.current) {
      window.history.pushState(
        { ...(window.history.state || {}), __zipiRevealGuard: true },
        ''
      );
      historyGuardRef.current = true;
    }
    const handlePopState = () => {
      if (exitingRef.current) return;
      beginExitRef.current?.(true);
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [isModal]);

  // Cinematic timeline: quick dive -> single scan-line pass -> HUD draw-in -> idle.
  // Stage 2 opens in Photo mode; the Hologram layer only appears on explicit toggle.
  useEffect(() => {
    if (staticMode) {
      const timer = window.setTimeout(() => setStage('idle'), 140);
      return () => window.clearTimeout(timer);
    }
    if (defaultMode !== 'hologram') {
      const scanTimer = window.setTimeout(() => setStage('scan'), 600);
      const hudTimer = window.setTimeout(() => setStage('hud'), 1200);
      const idleTimer = window.setTimeout(() => setStage('idle'), 1900);
      return () => {
        window.clearTimeout(scanTimer);
        window.clearTimeout(hudTimer);
        window.clearTimeout(idleTimer);
      };
    }
    const hologramTimer = window.setTimeout(() => setStage('hologram'), 700);
    const hudTimer = window.setTimeout(() => setStage('hud'), 1900);
    const idleTimer = window.setTimeout(() => setStage('idle'), 2900);
    return () => {
      window.clearTimeout(hologramTimer);
      window.clearTimeout(hudTimer);
      window.clearTimeout(idleTimer);
    };
  }, [defaultMode, staticMode]);

  useEffect(() => {
    const handleVisibilityChange = () => setPageVisible(!document.hidden);
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => document.removeEventListener('visibilitychange', handleVisibilityChange);
  }, []);

  useEffect(() => {
    const node = stageRef.current;
    if (!node || typeof IntersectionObserver === 'undefined') return undefined;
    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        setInView(Boolean(entry?.isIntersecting));
      },
      { threshold: 0.05 }
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (sceneActive) return;
    tiltInputX.set(0);
    tiltInputY.set(0);
    highlightInputX.set(0);
    highlightInputY.set(0);
    setCometVisible(false);
  }, [highlightInputX, highlightInputY, sceneActive, tiltInputX, tiltInputY]);

  const navigateView = useCallback(
    (nextIndex) => {
      const count = displayViews.length;
      if (count === 0) return;
      const wrapped = ((Math.trunc(nextIndex) % count) + count) % count;
      const target = displayViews[wrapped];
      setView360Active(false);
      setActiveViewIndex(wrapped);
      if (!isModal && target) {
        setSearchParams(
          (prev) => {
            const next = new URLSearchParams(prev);
            next.set('view', target.id);
            if (next.get('mode') === '360') next.delete('mode');
            return next;
          },
          { replace: true }
        );
      }
    },
    [displayViews, isModal, setSearchParams]
  );

  const stepView = useCallback(
    (delta) => {
      if (displayViews.length < 2) return;
      navigateView(activeIndexRef.current + delta);
    },
    [displayViews.length, navigateView]
  );

  // Follow external URL changes (e.g. browser history navigation or a shared ?view= link).
  useEffect(() => {
    if (isModal) return;
    const requested = searchParams.get('view');
    if (!requested) return;
    const index = displayViews.findIndex((view) => view.id === requested);
    if (index >= 0) {
      setActiveViewIndex((current) => (current === index ? current : index));
    }
  }, [displayViews, isModal, searchParams]);

  // Keep ?view=front|angle|top present while the reveal is rendered as a page.
  // A valid requested view is left alone so the follow effect above can apply it.
  useEffect(() => {
    if (isModal) return;
    const requested = searchParams.get('view');
    if (requested && displayViews.some((view) => view.id === requested)) return;
    const activeId = activeView?.id;
    if (!activeId) return;
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        next.set('view', activeId);
        return next;
      },
      { replace: true }
    );
  }, [activeView?.id, displayViews, isModal, searchParams, setSearchParams]);

  const viewHotspots = useMemo(
    () =>
      hotspots.filter(
        (spot) =>
          spot &&
          spot.view === activeViewId &&
          Number.isFinite(Number(spot.x)) &&
          Number.isFinite(Number(spot.y))
      ),
    [activeViewId, hotspots]
  );

  // Measure the shared image-sized wrapper so phone dot spacing can be checked in px.
  useLayoutEffect(() => {
    if (!isPhone || view360Active) return undefined;
    const node = stageInnerRef.current;
    if (!node) return undefined;
    const measure = () => {
      const width = Math.max(0, node.clientWidth);
      const height = Math.max(0, node.clientHeight);
      setStageContentSize((prev) =>
        prev.width === width && prev.height === height ? prev : { width, height }
      );
    };
    measure();
    let observer;
    if (typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(measure);
      observer.observe(node);
    }
    window.addEventListener('resize', measure);
    window.addEventListener('orientationchange', measure);
    return () => {
      observer?.disconnect();
      window.removeEventListener('resize', measure);
      window.removeEventListener('orientationchange', measure);
    };
  }, [activeViewId, isPhone, view360Active]);

  // Phone hotspots: max 5, priority lower first, drop dots closer than 28px.
  // Desktop keeps every hotspot in its original order.
  const visibleHotspots = useMemo(() => {
    const entries = viewHotspots.map((spot, index) => ({
      spot,
      number: index + 1,
      index,
      priority: Number.isFinite(Number(spot.priority)) && spot.priority !== null && spot.priority !== ''
        ? Number(spot.priority)
        : Number.POSITIVE_INFINITY,
    }));
    if (!isPhone) return entries;
    const ordered = [...entries].sort((a, b) => {
      if (a.priority !== b.priority) return a.priority - b.priority;
      return a.index - b.index;
    });
    const accepted = [];
    const { width, height } = stageContentSize;
    for (const entry of ordered) {
      if (accepted.length >= 5) break;
      if (width > 0 && height > 0) {
        const cx = (Number(entry.spot.x) / 100) * width;
        const cy = (Number(entry.spot.y) / 100) * height;
        const tooClose = accepted.some(({ spot }) => {
          const ox = (Number(spot.x) / 100) * width;
          const oy = (Number(spot.y) / 100) * height;
          return Math.hypot(cx - ox, cy - oy) < 28;
        });
        if (tooClose) continue;
      }
      accepted.push(entry);
    }
    return accepted;
  }, [isPhone, stageContentSize, viewHotspots]);

  useEffect(() => {
    setSelectedHotspotId(null);
    setHotspotCardOpen(false);
    setSheetOpen(false);
  }, [viewHotspots]);

  useEffect(() => {
    setEditPoint(null);
    setCalibratePoint(null);
  }, [activeViewId]);

  const activeSpot =
    viewHotspots.find((spot) => spot.id === selectedHotspotId) || null;
  const activeSpotNumber = activeSpot
    ? viewHotspots.findIndex((spot) => spot.id === activeSpot.id) + 1
    : 0;
  const hotspotDetailOpen = Boolean(
    activeSpot && (isPhone ? sheetOpen : hotspotCardOpen)
  );

  const closeHotspotDetail = useCallback(() => {
    setSelectedHotspotId(null);
    setHotspotCardOpen(false);
    setSheetOpen(false);
  }, []);

  const handleSelectHotspot = useCallback(
    (spotId, openSheet = false) => {
      const isSame = selectedHotspotId === spotId;
      if (openSheet) {
        if (isSame && sheetOpen) {
          closeHotspotDetail();
          return;
        }
        setSelectedHotspotId(spotId);
        setHotspotCardOpen(false);
        setSheetOpen(true);
        return;
      }
      if (isSame && hotspotCardOpen) {
        closeHotspotDetail();
        return;
      }
      setSelectedHotspotId(spotId);
      setSheetOpen(false);
      setHotspotCardOpen(true);
    },
    [closeHotspotDetail, hotspotCardOpen, selectedHotspotId, sheetOpen]
  );

  // Escape closes only the open hotspot detail, not the reveal layer behind it.
  // Enter/Space opens the hotspot detail; Escape closes it.
  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        event.stopImmediatePropagation();
        closeHotspotDetail();
      } else if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        if (activeSpot && !hotspotDetailOpen) {
          handleSelectHotspot(activeSpot.id, isPhone);
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown, true);
    return () => window.removeEventListener('keydown', handleKeyDown, true);
  }, [closeHotspotDetail, hotspotDetailOpen, activeSpot, isPhone, handleSelectHotspot]);

  const getPanLimits = useCallback((zoomValue) => {
    const node = stageInnerRef.current;
    const width = node?.clientWidth || 0;
    const height = node?.clientHeight || 0;
    const factor = Math.max(0, zoomValue - 1);
    return { x: (width * factor) / 2, y: (height * factor) / 2 };
  }, []);

  const setPan = useCallback(
    (x, y) => {
      const limits = getPanLimits(zoomRef.current);
      const nextX = clamp(x, -limits.x, limits.x);
      const nextY = clamp(y, -limits.y, limits.y);
      panRef.current = { x: nextX, y: nextY };
      panX.set(nextX);
      panY.set(nextY);
    },
    [getPanLimits, panX, panY]
  );

  const updateZoom = useCallback(
    (value) => {
      const next = clamp(value, 1, 3);
      zoomRef.current = next;
      setZoom(next);
      if (next <= 1.02) {
        panRef.current = { x: 0, y: 0 };
        panX.set(0);
        panY.set(0);
      } else {
        const limits = getPanLimits(next);
        const nextX = clamp(panRef.current.x, -limits.x, limits.x);
        const nextY = clamp(panRef.current.y, -limits.y, limits.y);
        panRef.current = { x: nextX, y: nextY };
        panX.set(nextX);
        panY.set(nextY);
      }
    },
    [getPanLimits, panX, panY]
  );

  const resetView = useCallback(() => {
    zoomRef.current = 1;
    setZoom(1);
    panRef.current = { x: 0, y: 0 };
    panX.set(0);
    panY.set(0);
  }, [panX, panY]);

  // Keyboard arrows change views whenever this reveal is on screen (except inside 360° orbit mode).
  useEffect(() => {
    const handleKeyDown = (event) => {
      if (view360Active) return;
      if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) {
        return;
      }
      if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
      const target = event.target;
      if (target instanceof HTMLElement) {
        if (target.isContentEditable) return;
        const tag = target.tagName;
        if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      }
      if (displayViews.length < 2) return;
      event.preventDefault();
      stepView(event.key === 'ArrowRight' ? 1 : -1);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [displayViews.length, stepView, view360Active]);

  // Wheel zoom, pinch zoom, pan while zoomed and touch swipe / scrub on the stage.
  useEffect(() => {
    const node = stageRef.current;
    if (!node) return undefined;

    const isInteractiveTarget = (target) =>
      target instanceof Element &&
      Boolean(target.closest?.('button, a, input, select, textarea'));

    const handleWheel = (event) => {
      if (calibrateEnabled) return;
      const current = zoomRef.current;
      const next = clamp(current - event.deltaY * 0.0018, 1, 3);
      if (next !== current) {
        event.preventDefault();
        updateZoom(next);
      } else if (current > 1 || event.deltaY < 0) {
        event.preventDefault();
      }
    };

    const handleTouchStart = (event) => {
      if (calibrateEnabled) return;
      if (event.touches.length === 2) {
        const [a, b] = event.touches;
        pinchRef.current = {
          startDist: Math.max(
            1,
            Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY)
          ),
          startZoom: zoomRef.current,
        };
        touchStartRef.current = null;
        panTouchRef.current = null;
        return;
      }
      pinchRef.current = null;
      if (event.touches.length === 1) {
        const touch = event.touches[0];
        const interactive = isInteractiveTarget(event.target);
        const zoomed = zoomRef.current > 1.02;
        const mode = interactive ? 'control' : zoomed ? 'pan' : 'pending';
        touchStartRef.current = {
          x: touch.clientX,
          y: touch.clientY,
          startIndex: activeIndexRef.current,
          lastStep: 0,
          mode,
          moved: false,
          startedAt: Date.now(),
          interactive,
        };
        if (mode === 'pan') {
          panTouchRef.current = {
            startX: touch.clientX,
            startY: touch.clientY,
            originX: panRef.current.x,
            originY: panRef.current.y,
          };
        } else {
          panTouchRef.current = null;
        }
      } else {
        touchStartRef.current = null;
        panTouchRef.current = null;
      }
    };

    const handleTouchMove = (event) => {
      if (calibrateEnabled) return;
      if (event.touches.length === 2 && pinchRef.current) {
        const [a, b] = event.touches;
        const distance = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
        const nextZoom =
          pinchRef.current.startZoom * (distance / pinchRef.current.startDist);
        if (event.cancelable) event.preventDefault();
        updateZoom(nextZoom);
        return;
      }

      const start = touchStartRef.current;
      if (!start || event.touches.length !== 1 || pinchRef.current) return;
      const touch = event.touches[0];
      const dx = touch.clientX - start.x;
      const dy = touch.clientY - start.y;

      if (start.mode === 'control') return;

      if (start.mode === 'pan') {
        if (Math.hypot(dx, dy) > 3) start.moved = true;
        if (event.cancelable) event.preventDefault();
        const panTouch = panTouchRef.current;
        if (panTouch) {
          setPan(panTouch.originX + dx, panTouch.originY + dy);
        }
        return;
      }

      if (zoomRef.current > 1.05) return;

      if (start.mode === 'pending') {
        if (Math.abs(dx) < 10 || Math.abs(dx) < Math.abs(dy) * 1.15) return;
        start.moved = true;
        start.mode = canDragScrub ? 'scrub' : 'swipe';
      }

      if (start.mode === 'scrub') {
        if (event.cancelable) event.preventDefault();
        const step = Math.trunc(-dx / 38);
        if (step !== start.lastStep) {
          start.lastStep = step;
          const count = displayViews.length;
          const next = ((start.startIndex + step) % count + count) % count;
          if (next !== activeIndexRef.current) {
            setScrubbing(true);
            navigateView(next);
          }
        }
      } else if (event.cancelable) {
        event.preventDefault();
      }
    };

    const handleTouchEnd = (event) => {
      if (calibrateEnabled) return;
      if (event.touches.length < 2) pinchRef.current = null;
      if (event.touches.length > 0) return;
      const start = touchStartRef.current;
      touchStartRef.current = null;
      panTouchRef.current = null;
      if (!start) {
        setScrubbing(false);
        return;
      }
      const touch = event.changedTouches?.[0];
      const elapsed = Date.now() - start.startedAt;
      const movedDistance = touch
        ? Math.hypot(touch.clientX - start.x, touch.clientY - start.y)
        : 0;

      if (start.mode === 'swipe' && touch) {
        const dx = touch.clientX - start.x;
        const dy = touch.clientY - start.y;
        if (Math.abs(dx) > 42 && Math.abs(dx) > Math.abs(dy) * 1.15) {
          navigateView(start.startIndex + (dx < 0 ? 1 : -1));
        }
      }
      if (start.mode === 'scrub') setScrubbing(false);

      const isTap =
        !start.interactive &&
        start.mode !== 'swipe' &&
        start.mode !== 'scrub' &&
        !start.moved &&
        elapsed < 300 &&
        movedDistance < 12;
      if (isTap && touch) {
        const now = Date.now();
        const last = lastTapRef.current;
        if (
          last &&
          now - last.time < 320 &&
          Math.hypot(touch.clientX - last.x, touch.clientY - last.y) < 32
        ) {
          lastTapRef.current = null;
          resetView();
        } else {
          lastTapRef.current = { time: now, x: touch.clientX, y: touch.clientY };
        }
      }
    };

    node.addEventListener('wheel', handleWheel, { passive: false });
    node.addEventListener('touchstart', handleTouchStart, { passive: true });
    node.addEventListener('touchmove', handleTouchMove, { passive: false });
    node.addEventListener('touchend', handleTouchEnd, { passive: true });
    node.addEventListener('touchcancel', handleTouchEnd, { passive: true });

    return () => {
      node.removeEventListener('wheel', handleWheel);
      node.removeEventListener('touchstart', handleTouchStart);
      node.removeEventListener('touchmove', handleTouchMove);
      node.removeEventListener('touchend', handleTouchEnd);
      node.removeEventListener('touchcancel', handleTouchEnd);
    };
  }, [
    calibrateEnabled,
    canDragScrub,
    displayViews.length,
    navigateView,
    resetView,
    setPan,
    updateZoom,
    view360Active,
  ]);

  // Phone device tilt stays off until the user explicitly taps the toggle.
  useEffect(() => {
    if (!deviceTiltOn || staticMode || calibrateEnabled) return undefined;
    const handleOrientation = (event) => {
      if (typeof event.gamma !== 'number' || typeof event.beta !== 'number') return;
      const gamma = clamp(event.gamma, -30, 30) / 30;
      const beta = clamp(event.beta - 45, -30, 30) / 30;
      tiltInputY.set(gamma * 12);
      tiltInputX.set(-beta * 10);
    };
    window.addEventListener('deviceorientation', handleOrientation);
    return () => window.removeEventListener('deviceorientation', handleOrientation);
  }, [calibrateEnabled, deviceTiltOn, staticMode, tiltInputX, tiltInputY]);

  const showTiltToast = useCallback((message) => {
    setTiltToast(message);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setTiltToast(''), 1600);
  }, []);

  const handleToggleDeviceTilt = async () => {
    if (staticMode || calibrateEnabled) return;
    if (deviceTiltOn) {
      setDeviceTiltOn(false);
      tiltInputX.set(0);
      tiltInputY.set(0);
      showTiltToast('Tilt off');
      return;
    }
    try {
      const DeviceOrientation = typeof window !== 'undefined'
        ? window.DeviceOrientationEvent
        : undefined;
      if (!DeviceOrientation) {
        setDeviceTiltBlocked(true);
        showTiltToast('Tilt unavailable');
        return;
      }
      if (typeof DeviceOrientation.requestPermission === 'function') {
        const permission = await DeviceOrientation.requestPermission();
        if (permission !== 'granted') {
          setDeviceTiltBlocked(true);
          showTiltToast('Tilt unavailable');
          return;
        }
      }
      setDeviceTiltBlocked(false);
      setDeviceTiltOn(true);
      showTiltToast('Tilt on');
    } catch {
      setDeviceTiltBlocked(true);
      showTiltToast('Tilt unavailable');
    }
  };

  const spawnRipple = useCallback((x, y) => {
    const id = rippleIdRef.current++;
    setRipples((current) => [...current.slice(-4), { id, x, y }]);
    const timer = window.setTimeout(() => {
      setRipples((current) => current.filter((ripple) => ripple.id !== id));
      rippleTimersRef.current.delete(timer);
    }, 800);
    rippleTimersRef.current.add(timer);
  }, []);

  const originX = origin?.x;
  const originY = origin?.y;
  useEffect(() => {
    if (initialRippleRef.current || staticMode) return;
    if (typeof originX !== 'number' || typeof originY !== 'number') return;
    initialRippleRef.current = true;
    spawnRipple(originX, originY);
  }, [originX, originY, spawnRipple, staticMode]);

  useEffect(
    () => () => {
      if (exitTimerRef.current) window.clearTimeout(exitTimerRef.current);
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
      rippleTimersRef.current.forEach((timer) => window.clearTimeout(timer));
      rippleTimersRef.current.clear();
    },
    []
  );

  const resetTiltAndHighlight = () => {
    tiltInputX.set(0);
    tiltInputY.set(0);
    highlightInputX.set(0);
    highlightInputY.set(0);
  };

  const handleRootPointerMove = (event) => {
    if (!sceneActive || exitingRef.current || !pointerFxEnabled) return;
    pointerX.set(event.clientX);
    pointerY.set(event.clientY);
    if (!cometVisible) setCometVisible(true);
  };

  const handleRootPointerLeave = () => {
    if (!pointerFxEnabled) return;
    setCometVisible(false);
  };

  const handleRootPointerDown = (event) => {
    if (!pointerFxEnabled || exitingRef.current) return;
    if (event.pointerType === 'touch') return;
    spawnRipple(event.clientX, event.clientY);
  };

  const handleStagePointerMove = (event) => {
    if (!sceneActive || exitingRef.current || calibrateEnabled) return;
    const panDrag = panDragRef.current;
    if (panDrag && panDrag.pointerId === event.pointerId) {
      setPan(
        panDrag.originX + event.clientX - panDrag.startX,
        panDrag.originY + event.clientY - panDrag.startY
      );
      return;
    }
    if (event.pointerType === 'touch') return;

    const drag = dragScrubRef.current;
    if (drag && drag.pointerId === event.pointerId) {
      const dx = event.clientX - drag.startX;
      if (Math.abs(dx) > 4) {
        setScrubbing(true);
        if (!staticMode) {
          tiltInputY.set(clamp(dx * 0.04, -7, 7));
        }
        if (canDragScrub && zoomRef.current <= 1.02) {
          const step = Math.trunc(-dx / 44);
          if (step !== drag.lastStep) {
            drag.lastStep = step;
            const count = displayViews.length;
            const next = ((drag.startIndex + step) % count + count) % count;
            if (next !== activeIndexRef.current) navigateView(next);
          }
        }
      }
      return;
    }

    if (!pointerTiltEnabled) return;
    const rect = stageRef.current?.getBoundingClientRect();
    if (!rect || rect.width === 0 || rect.height === 0) return;
    const nx = clamp((event.clientX - rect.left) / rect.width - 0.5, -0.5, 0.5);
    const ny = clamp((event.clientY - rect.top) / rect.height - 0.5, -0.5, 0.5);
    tiltInputY.set(nx * 16);
    tiltInputX.set(-ny * 12);
    highlightInputX.set(nx * 8);
    highlightInputY.set(ny * 6);
  };

  const handleStagePointerDown = (event) => {
    if (calibrateEnabled) return;
    if (event.pointerType === 'touch' || event.button !== 0) return;
    if (event.target.closest?.('button, a, input, select, textarea')) return;
    if (zoomRef.current > 1.02) {
      panDragRef.current = {
        pointerId: event.pointerId,
        startX: event.clientX,
        startY: event.clientY,
        originX: panRef.current.x,
        originY: panRef.current.y,
      };
      event.currentTarget.setPointerCapture?.(event.pointerId);
      return;
    }
    if (!canDragScrub) return;
    dragScrubRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startIndex: activeIndexRef.current,
      lastStep: 0,
    };
    event.currentTarget.setPointerCapture?.(event.pointerId);
  };

  const endDragScrub = (event) => {
    const panDrag = panDragRef.current;
    if (panDrag && (!event || panDrag.pointerId === event.pointerId)) {
      panDragRef.current = null;
      if (event?.currentTarget?.hasPointerCapture?.(panDrag.pointerId)) {
        event.currentTarget.releasePointerCapture(panDrag.pointerId);
      }
    }
    const drag = dragScrubRef.current;
    if (!drag) return;
    if (event && drag.pointerId !== event.pointerId) return;
    dragScrubRef.current = null;
    setScrubbing(false);
    if (event?.currentTarget?.hasPointerCapture?.(drag.pointerId)) {
      event.currentTarget.releasePointerCapture(drag.pointerId);
    }
    resetTiltAndHighlight();
  };

  const handleStagePointerLeave = () => {
    if (dragScrubRef.current || panDragRef.current) return;
    resetTiltAndHighlight();
  };

  const handleStageDoubleClick = (event) => {
    if (calibrateEnabled) return;
    if (event.target.closest?.('button, a, input, select, textarea')) return;
    event.preventDefault();
    resetView();
  };

  const handleCalibrateClick = (event) => {
    if (!calibrateEnabled) return;
    if (
      typeof Element !== 'undefined' &&
      event.target instanceof Element &&
      event.target.closest('button, a, input, select, textarea')
    ) {
      return;
    }
    event.stopPropagation();
    const rect = stageInnerRef.current?.getBoundingClientRect();
    if (!rect || rect.width <= 0 || rect.height <= 0) return;
    const round1 = (value) => Math.round(clamp(value, 0, 100) * 10) / 10;
    const x = round1(((event.clientX - rect.left) / rect.width) * 100);
    const y = round1(((event.clientY - rect.top) / rect.height) * 100);
    setCalibratePoint({ x, y });
    const text = `${x.toFixed(1)}, ${y.toFixed(1)}`;
    try {
      const pending = navigator.clipboard?.writeText?.(text);
      if (pending && typeof pending.catch === 'function') {
        pending.catch(() => {});
      }
    } catch {
      // Clipboard access can fail; calibration readout still updates.
    }
  };

  const handleStageClick = (event) => {
    if (!editHotspotsEnabled) return;
    if (event.target instanceof Element && event.target.closest('button, a, input, select, textarea')) {
      return;
    }
    const rect = stageRef.current?.getBoundingClientRect();
    if (!rect || rect.width === 0 || rect.height === 0) return;
    const x = Math.round((((event.clientX - rect.left) / rect.width) * 100) * 10) / 10;
    const y = Math.round((((event.clientY - rect.top) / rect.height) * 100) * 10) / 10;
    const nextPoint = {
      view: activeViewId,
      x: Math.round(clamp(x, 0, 100) * 10) / 10,
      y: Math.round(clamp(y, 0, 100) * 10) / 10,
    };
    setEditPoint(nextPoint);
    console.info('[ZIPI editHotspots] click', JSON.stringify(nextPoint));
  };

  const handleNavigateAway = () => {
    if (exitingRef.current) return;
    if (isModal) {
      exitingRef.current = true;
      historyGuardRef.current = false;
      onCloseRef.current?.();
    }
  };

  const showHud = calibrateEnabled || stage === 'hud' || stage === 'idle';
  const hologramVisible = displayMode === 'hologram' && stage !== 'dive';
  const hologramTransition = staticMode
    ? { duration: 0 }
    : stage === 'hologram' && displayMode === 'hologram'
      ? { duration: 1.2, ease: 'easeInOut' }
      : { duration: 0.25, ease: 'easeInOut' };
  const photoOpacity = staticMode
    ? 1
    : displayMode === 'hologram' && stage !== 'dive'
      ? 0.22
      : 1;
  const photoTransition = staticMode
    ? { duration: 0 }
    : stage === 'hologram' && displayMode === 'hologram'
      ? { duration: 1.2, ease: 'easeInOut' }
      : { duration: 0.25, ease: 'easeInOut' };

  const specs = product.specs || {};
  const specRows = Object.entries(specs).map(([key, value]) => ({
    key,
    label: key
      .replace(/([A-Z])/g, ' $1')
      .replace(/^./, (char) => char.toUpperCase()),
    value,
  }));
  const partTitles = (Array.isArray(product.features) ? product.features : [])
    .map((feature) => (typeof feature === 'string' ? feature : feature.title))
    .filter(Boolean);

  const leaderPath = (() => {
    if (!activeSpot) return '';
    const x = Number(activeSpot.x);
    const y = Number(activeSpot.y);
    const goRight = x <= 50;
    const elbowX = goRight ? Math.min(96, x + 10) : Math.max(4, x - 10);
    const edgeX = goRight ? 96 : 4;
    const edgeY = Math.min(92, Math.max(8, y - 6));
    return `M ${x} ${y} L ${elbowX} ${y} L ${edgeX} ${edgeY}`;
  })();

  const lensGlintSpot = viewHotspots.find((spot) => spot.id === 'front-camera');
  const showLensGlint =
    !staticMode &&
    sceneActive &&
    displayMode === 'photo' &&
    stage !== 'dive' &&
    Boolean(lensGlintSpot);

  const activeSpotDetail =
    activeSpot?.text ||
    activeSpot?.detail ||
    `Visible in this view of the ${product.hardwareType || 'drone'}.`;

  const rootClassName = isLayer
    ? 'fixed inset-0 z-[200] flex h-[100dvh] min-h-0 w-full flex-col overflow-hidden bg-[#050b14] text-[#F5F8FC] outline-none'
    : 'relative flex min-h-screen w-full flex-col overflow-x-hidden bg-[#050b14] pt-20 text-[#F5F8FC] sm:pt-24';

  const contentClassName = isLayer
    ? 'relative z-30 min-h-0 flex-1 overflow-y-auto overflow-x-hidden'
    : 'relative z-30 w-full min-w-0 flex-1 overflow-x-hidden';

  const layerStyle = isLayer
    ? {
        height: '100dvh',
        paddingTop: 'env(safe-area-inset-top, 0px)',
        paddingRight: 'env(safe-area-inset-right, 0px)',
        paddingBottom: 'env(safe-area-inset-bottom, 0px)',
        paddingLeft: 'env(safe-area-inset-left, 0px)',
      }
    : undefined;

  const holoFilterId = `zipi-reveal-holo-filter-${product.id}`;

  const revealContent = (
    <motion.div
      ref={rootRef}
      role={isLayer ? 'dialog' : undefined}
      aria-modal={isLayer ? 'true' : undefined}
      aria-label={`${product.name} reveal`}
      tabIndex={isLayer ? -1 : undefined}
      data-static={staticMode ? 'true' : undefined}
      style={layerStyle}
      onPointerMove={handleRootPointerMove}
      onPointerLeave={handleRootPointerLeave}
      onPointerDown={handleRootPointerDown}
      className={rootClassName}
      initial={isLayer ? { opacity: 0 } : false}
      animate={{ opacity: exiting ? 0 : 1 }}
      transition={
        exiting
          ? { duration: staticMode ? 0.22 : 0.5, ease: 'easeInOut' }
          : { duration: staticMode ? 0.22 : 0.3, ease: 'easeOut' }
      }
    >
      {/* ONE shared SVG filter for the hologram layer (skipped on low-power / reduced motion) */}
      {!staticMode && (
        <svg
          aria-hidden="true"
          focusable="false"
          width="0"
          height="0"
          className="pointer-events-none absolute h-0 w-0"
        >
          <defs>
            <filter
              id={holoFilterId}
              x="-10%"
              y="-10%"
              width="120%"
              height="120%"
              colorInterpolationFilters="sRGB"
            >
              <feColorMatrix
                in="SourceGraphic"
                type="matrix"
                values="0.18 0.55 0.15 0 0  0.35 0.85 0.25 0 0  0.55 0.7 0.65 0 0  0 0 0 1 0"
                result="cyanTint"
              />
              <feConvolveMatrix
                in="cyanTint"
                order="3 3"
                kernelMatrix="-1 -1 -1 -1 8 -1 -1 -1 -1"
                divisor="1"
                bias="0"
                preserveAlpha="true"
                result="edgeMap"
              />
              <feMorphology
                in="edgeMap"
                operator="dilate"
                radius="0.65"
                result="thickEdges"
              />
              <feGaussianBlur in="cyanTint" stdDeviation="2" result="softGlow" />
              <feGaussianBlur in="thickEdges" stdDeviation="0.6" result="edgeGlow" />
              <feMerge>
                <feMergeNode in="softGlow" />
                <feMergeNode in="edgeGlow" />
                <feMergeNode in="cyanTint" />
              </feMerge>
            </filter>
          </defs>
        </svg>
      )}

      {/* Atmospheric glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-40 left-1/2 h-[420px] w-[720px] max-w-[180vw] -translate-x-1/2 rounded-full bg-cyan-500/10 blur-[140px]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-48 right-0 h-[420px] w-[620px] max-w-[170vw] rounded-full bg-sky-500/10 blur-[150px]"
      />

      {/* Letterbox bars during dive / reverse (modal only) */}
      {isModal && !staticMode && (
        <>
          <motion.div
            aria-hidden="true"
            className="pointer-events-none fixed inset-x-0 top-0 z-[85] bg-black"
            initial={{ height: '5vh' }}
            animate={{
              height: exiting ? '5vh' : stage === 'dive' ? '5vh' : '0vh',
            }}
            transition={{
              duration: exiting ? 0.5 : 0.55,
              ease: [0.22, 1, 0.36, 1],
            }}
          />
          <motion.div
            aria-hidden="true"
            className="pointer-events-none fixed inset-x-0 bottom-0 z-[85] bg-black"
            initial={{ height: '5vh' }}
            animate={{
              height: exiting ? '5vh' : stage === 'dive' ? '5vh' : '0vh',
            }}
            transition={{
              duration: exiting ? 0.5 : 0.55,
              ease: [0.22, 1, 0.36, 1],
            }}
          />
        </>
      )}

      {/* Header */}
      <header className="relative z-40 flex w-full shrink-0 flex-nowrap items-center justify-between gap-1.5 border-b border-white/10 bg-[#050b14]/85 px-2.5 py-2 backdrop-blur-md min-[641px]:flex-wrap min-[641px]:gap-2 min-[641px]:px-6 min-[641px]:py-3 lg:px-8">
        <div className="flex min-w-0 flex-1 items-center gap-1.5 min-[641px]:gap-3">
          {isLayer ? (
            <button
              type="button"
              onClick={() => beginExit(false)}
              data-autofocus="true"
              className="zipi-press inline-flex h-11 w-11 shrink-0 items-center justify-center gap-1 rounded-full border border-white/15 bg-white/5 p-0 font-mono text-[11px] font-semibold uppercase tracking-widest text-slate-200 transition hover:border-cyan-400/60 hover:text-cyan-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300 min-[641px]:w-auto min-[641px]:px-3 min-[641px]:py-2"
              aria-label={isModal ? 'Close reveal and go back' : 'Back to product photo'}
            >
              <ChevronLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span className="hidden min-[641px]:inline">Back</span>
            </button>
          ) : (
            <Link
              to="/products"
              className="zipi-press inline-flex h-11 w-11 shrink-0 items-center justify-center gap-1 rounded-full border border-white/15 bg-white/5 p-0 font-mono text-[11px] font-semibold uppercase tracking-widest text-slate-200 transition hover:border-cyan-400/60 hover:text-cyan-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300 min-[641px]:w-auto min-[641px]:px-3 min-[641px]:py-2"
              aria-label="Back to catalog"
            >
              <ChevronLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span className="hidden min-[641px]:inline">Back to catalog</span>
            </Link>
          )}
          <div className="min-w-0 flex-1 min-[641px]:flex-none">
            <p className="hidden truncate font-mono text-[9px] uppercase tracking-[0.2em] text-cyan-300 min-[641px]:block min-[641px]:text-[10px]">
              {product.subCategory || product.category} // Reveal
            </p>
            <h1 className="truncate font-display text-sm font-bold text-white min-[641px]:text-base">
              {product.name}
            </h1>
          </div>
        </div>

        <div className="flex min-w-0 shrink-0 flex-nowrap items-center justify-end gap-1.5 min-[641px]:flex-wrap min-[641px]:gap-2">
          <div
            role="group"
            aria-label="Reveal display mode"
            className="inline-flex shrink-0 items-center rounded-full border border-cyan-400/30 bg-[#08121f] p-0.5"
          >
            <button
              type="button"
              aria-pressed={!view360Active && displayMode === 'photo'}
              onClick={() => {
                setView360Active(false);
                setDisplayMode('photo');
              }}
              className={`zipi-press min-h-11 whitespace-nowrap rounded-full px-2.5 py-1.5 font-mono text-[10px] font-bold uppercase tracking-wider transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300 min-[641px]:min-h-9 min-[641px]:px-3 ${
                !view360Active && displayMode === 'photo'
                  ? 'bg-cyan-300 text-[#031018]'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              Photo
            </button>
            <button
              type="button"
              aria-pressed={!view360Active && displayMode === 'hologram'}
              onClick={() => {
                setView360Active(false);
                setDisplayMode('hologram');
              }}
              className={`zipi-press min-h-11 whitespace-nowrap rounded-full px-2.5 py-1.5 font-mono text-[10px] font-bold uppercase tracking-wider transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300 min-[641px]:min-h-9 min-[641px]:px-3 ${
                !view360Active && displayMode === 'hologram'
                  ? 'bg-cyan-300 text-[#031018]'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              Hologram
            </button>
            <button
              type="button"
              aria-pressed={view360Active}
              onClick={() => {
                setPreset3D('iso');
                setView360Active(true);
              }}
              className={`zipi-press inline-flex min-h-11 items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-1.5 font-mono text-[10px] font-bold uppercase tracking-wider transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300 min-[641px]:min-h-9 min-[641px]:px-3 ${
                view360Active
                  ? 'bg-cyan-300 text-[#031018]'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <RotateCw className="h-3 w-3 shrink-0" aria-hidden="true" />
              <span>3D</span>
            </button>
          </div>
          <span className="hidden whitespace-nowrap font-display text-base font-bold text-white min-[641px]:inline min-[641px]:text-lg">
            {formatPrice(product.price, product.currency)}
          </span>
          {isLayer && (
            <button
              type="button"
              onClick={() => beginExit(false)}
              aria-label="Close reveal"
              className="zipi-press inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-white/15 bg-white/5 text-slate-200 transition hover:border-cyan-400/60 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
        </div>
      </header>

      {/* Content */}
      <div className={contentClassName}>
        <div className="mx-auto grid w-full max-w-7xl grid-cols-1 gap-5 px-4 py-5 sm:px-6 sm:py-6 lg:grid-cols-12 lg:gap-8 lg:px-8">
          {/* Left: product stage + data-driven view selector */}
          <div className="min-w-0 lg:col-span-7 xl:col-span-8">
            <div className="relative mx-auto w-full min-w-0 max-w-[min(100%,560px)] lg:mx-0 lg:max-w-[640px]">
              <motion.div
                initial={
                  staticMode
                    ? false
                    : {
                        opacity: 0,
                        scale: isStage2 ? 1.12 : 1.08,
                        filter: isStage2 ? 'blur(8px)' : 'blur(6px)',
                      }
                }
                animate={
                  exiting
                    ? staticMode
                      ? { opacity: 0 }
                      : { opacity: 0, scale: 1.06, filter: 'blur(6px)' }
                    : staticMode
                      ? { opacity: 1 }
                      : { opacity: 1, scale: 1, filter: 'blur(0px)' }
                }
                transition={
                  exiting
                    ? { duration: staticMode ? 0.22 : 0.5, ease: 'easeIn' }
                    : staticMode
                      ? { duration: 0.22, ease: 'easeOut' }
                      : {
                          duration: isStage2 ? 0.58 : 0.7,
                          ease: [0.22, 1, 0.36, 1],
                        }
                }
                className="relative w-full min-w-0"
              >
                {view360Active ? (
                  uses3DViewer ? (
                    <Drone3DViewer
                      product={product}
                      isPhone={isPhone}
                      initialPreset={preset3D}
                      variant={isController ? controllerTypeId : 'original'}
                    />
                  ) : (
                    <Drone360Viewer
                      product={product}
                      views={displayViews}
                      isPhone={isPhone}
                    />
                  )
                ) : (
                <div
                  ref={stageRef}
                  role="group"
                  aria-label={`${product.name} interactive ${activeView?.label || ''} view stage`}
                  aria-busy={!activeViewLoaded}
                  onPointerMove={handleStagePointerMove}
                  onPointerLeave={handleStagePointerLeave}
                  onPointerDown={handleStagePointerDown}
                  onPointerUp={endDragScrub}
                  onPointerCancel={endDragScrub}
                  onClick={handleStageClick}
                  onDoubleClick={handleStageDoubleClick}
                  style={{ touchAction: zoom > 1.02 ? 'none' : 'pan-y' }}
                  className={`zipi-photo-stage relative w-full touch-pan-y select-none overflow-hidden rounded-3xl border border-cyan-400/25 bg-[#040910] shadow-[0_0_60px_rgba(0,200,232,0.12)] ${
                    isPhone ? 'h-[52dvh] min-h-[300px]' : 'aspect-square'
                  }`}
                >
                  {/* Backdrop glow + grid */}
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0"
                    style={{
                      background:
                        'radial-gradient(circle at 50% 38%, rgba(0,200,232,0.16) 0%, transparent 58%), linear-gradient(180deg, #07111f 0%, #040910 100%)',
                    }}
                  />
                  {isController && (
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute left-3 top-3 z-[35] rounded-full border border-amber-300/40 bg-[#040910]/85 px-2.5 py-1 font-mono text-[9px] font-bold uppercase tracking-[0.18em] text-amber-200 backdrop-blur"
                    >
                      Prototype unit
                    </span>
                  )}
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 opacity-30"
                    style={{
                      backgroundImage:
                        'linear-gradient(rgba(0,200,232,0.08) 1px, transparent 1px), linear-gradient(90deg, rgba(0,200,232,0.08) 1px, transparent 1px)',
                      backgroundSize: '32px 32px',
                    }}
                  />

                  {/* Shared image-sized wrapper: photo + dots use the same exact box */}
                  <div
                    className="absolute inset-0 z-[10] flex items-center justify-center"
                    style={{ perspective: '1100px' }}
                  >
                    <motion.div
                      ref={stageInnerRef}
                      className="zipi-photo-frame"
                      onClick={calibrateEnabled ? handleCalibrateClick : undefined}
                      style={{
                        x: panX,
                        y: panY,
                        scale: zoom,
                        ...(staticMode
                          ? {}
                          : {
                              rotateX: tiltX,
                              rotateY: tiltY,
                              transformPerspective: 1100,
                            }),
                      }}
                    >
                      {/* Faint floor reflection: flipped copy with fading mask (realism, non-static) */}
                      {!staticMode && (
                        <div
                          aria-hidden="true"
                          className="pointer-events-none absolute inset-0 z-[2]"
                        >
                          <div
                            className="relative h-full w-full overflow-hidden opacity-25 blur-[1.5px]"
                            style={{
                              WebkitMaskImage:
                                'linear-gradient(to bottom, transparent 0%, transparent 80%, rgba(0,0,0,0.85) 85%, transparent 100%)',
                              maskImage:
                                'linear-gradient(to bottom, transparent 0%, transparent 80%, rgba(0,0,0,0.85) 85%, transparent 100%)',
                            }}
                          >
                            <img
                              src={activeViewShownSrc}
                              alt=""
                              aria-hidden="true"
                              draggable="false"
                              className="absolute inset-0 block h-full w-full -scale-y-100 select-none"
                            />
                          </div>
                        </div>
                      )}

                      {/* Soft contact shadow reacting inversely to the idle float */}
                      {!staticMode && (
                        <motion.div
                          aria-hidden="true"
                          className="pointer-events-none absolute bottom-[9%] left-1/2 z-[3] h-[6.5%] w-[58%] -translate-x-1/2 rounded-[50%] bg-black/75 blur-xl"
                          animate={
                            sceneActive
                              ? { scaleX: [1, 0.9, 1], opacity: [0.62, 0.42, 0.62] }
                              : { scaleX: 1, opacity: 0.55 }
                          }
                          transition={
                            sceneActive
                              ? { duration: 6, repeat: Infinity, ease: 'easeInOut' }
                              : { duration: 0.2 }
                          }
                        />
                      )}
                      {staticMode && (
                        <div
                          aria-hidden="true"
                          className="pointer-events-none absolute bottom-[9%] left-1/2 z-[3] h-[6.5%] w-[58%] -translate-x-1/2 rounded-[50%] bg-black/75 opacity-50 blur-xl"
                        />
                      )}

                      {/* Dark shimmer placeholder below the product layer until decode */}
                      {!activeViewLoaded && (
                        <span
                          aria-hidden="true"
                          className="zipi-shimmer pointer-events-none absolute inset-0 z-[9] block"
                        />
                      )}

                      {/* Idle float + view layers + HUD, all in image coordinates */}
                      <motion.div
                        className="absolute inset-0 z-10"
                        animate={
                          !staticMode && sceneActive && !calibrateEnabled
                            ? { y: [0, -6, 0] }
                            : { y: 0 }
                        }
                        transition={
                          !staticMode && sceneActive && !calibrateEnabled
                            ? { duration: 6, repeat: Infinity, ease: 'easeInOut' }
                            : { duration: 0.2 }
                        }
                      >
                        <AnimatePresence initial={false} mode="sync">
                          <motion.div
                            key={activeView?.id}
                            initial={
                              staticMode
                                ? { opacity: 0 }
                                : { opacity: 0, rotateY: 10, scale: 0.96 }
                            }
                            animate={{ opacity: 1, rotateY: 0, scale: 1 }}
                            exit={
                              staticMode
                                ? { opacity: 0 }
                                : { opacity: 0, rotateY: -10, scale: 0.96 }
                            }
                            transition={
                              staticMode
                                ? { duration: 0.12, ease: 'easeOut' }
                                : scrubbing
                                  ? { duration: 0.16, ease: 'easeOut' }
                                  : { duration: 0.42, ease: [0.22, 1, 0.36, 1] }
                            }
                            className="pointer-events-none absolute inset-0"
                          >
                            {/* Blurred scaled copy behind the product as bloom */}
                            {!staticMode && (
                              <img
                                src={activeViewShownSrc}
                                alt=""
                                aria-hidden="true"
                                draggable="false"
                                className="pointer-events-none absolute inset-0 block h-full w-full scale-110 select-none opacity-25 blur-2xl saturate-150"
                              />
                            )}

                            {/* Base photo */}
                            <motion.img
                              src={activeViewShownSrc}
                              alt={`${product.name} — ${activeView?.label || ''} view`}
                              className="pointer-events-none absolute left-0 top-0 block aspect-square h-auto w-full select-none"
                              style={
                                isController && displayMode === 'photo' && activeControllerType.photoTint
                                  ? { filter: activeControllerType.photoTint }
                                  : undefined
                              }
                              draggable="false"
                              initial={false}
                              onLoad={(event) => {
                                const image = event.currentTarget;
                                const finish = () => markViewLoaded(activeView?.id);
                                if (typeof image.decode === 'function') {
                                  image.decode().then(finish).catch(finish);
                                } else {
                                  finish();
                                }
                              }}
                              onError={() => markViewLoaded(activeView?.id)}
                              animate={{ opacity: photoOpacity }}
                              transition={photoTransition}
                            />

                            {/* Static cyan tint for reduced-motion / low-power mode */}
                            {staticMode && (
                              <motion.div
                                aria-hidden="true"
                                className="pointer-events-none absolute inset-0 z-[6]"
                                initial={false}
                                animate={{
                                  opacity: displayMode === 'hologram' ? 1 : 0,
                                }}
                                transition={{ duration: 0.12, ease: 'easeOut' }}
                              >
                                <div className="absolute inset-0 bg-[#00C8E8]/25 mix-blend-color" />
                                <div
                                  className="absolute inset-0"
                                  style={{
                                    background:
                                      'radial-gradient(circle at 50% 45%, rgba(0,200,232,0.24) 0%, transparent 65%)',
                                  }}
                                />
                              </motion.div>
                            )}

                            {/* Hologram layer with shared SVG filter */}
                            {!staticMode && (
                              <>
                                <motion.img
                                  src={activeViewShownSrc}
                                  alt=""
                                  aria-hidden="true"
                                  className="pointer-events-none absolute inset-0 block h-full w-full select-none"
                                  style={{ filter: `url(#${holoFilterId})` }}
                                  draggable="false"
                                  initial={false}
                                  animate={{ opacity: hologramVisible ? 1 : 0 }}
                                  transition={hologramTransition}
                                />
                                <motion.div
                                  aria-hidden="true"
                                  className="pointer-events-none absolute inset-0 z-[5]"
                                  style={{
                                    backgroundImage:
                                      'repeating-linear-gradient(to bottom, rgba(0,200,232,0.16) 0px, rgba(0,200,232,0.16) 1px, transparent 1px, transparent 6px)',
                                  }}
                                  initial={false}
                                  animate={{ opacity: hologramVisible ? 0.65 : 0 }}
                                  transition={hologramTransition}
                                />
                              </>
                            )}
                          </motion.div>
                        </AnimatePresence>

                        {/* Specular highlight clipped to product silhouette via mask-image */}
                        {!staticMode && sceneActive && (
                          <div
                            aria-hidden="true"
                            className="pointer-events-none absolute inset-0 z-[8]"
                          >
                            <motion.div
                              className="absolute inset-0"
                              style={{
                                WebkitMaskImage: `url(${activeViewShownSrc})`,
                                maskImage: `url(${activeViewShownSrc})`,
                                WebkitMaskSize: '100% 100%',
                                maskSize: '100% 100%',
                                WebkitMaskRepeat: 'no-repeat',
                                maskRepeat: 'no-repeat',
                                WebkitMaskPosition: 'center',
                                maskPosition: 'center',
                                x: highlightX,
                                y: highlightY,
                              }}
                            >
                              <motion.div
                                className="absolute -inset-y-1/4 left-0 w-[36%] skew-x-[-22deg]"
                                style={{
                                  background:
                                    'linear-gradient(100deg, transparent 0%, rgba(255,255,255,0.08) 26%, rgba(255,255,255,0.55) 50%, rgba(255,255,255,0.08) 74%, transparent 100%)',
                                  filter: 'blur(2px)',
                                }}
                                animate={{ x: ['-180%', '440%'] }}
                                transition={{
                                  duration: 6,
                                  repeat: Infinity,
                                  ease: 'linear',
                                }}
                              />
                            </motion.div>
                          </div>
                        )}

                        {/* HUD SVG overlay: stroke-dashoffset draw-in + leader line */}
                        <svg
                          aria-hidden="true"
                          className="pointer-events-none absolute inset-0 z-20 h-full w-full"
                          viewBox="0 0 100 100"
                          preserveAspectRatio="none"
                        >
                          <motion.circle
                            cx="50"
                            cy="52"
                            r="33"
                            fill="none"
                            stroke="rgba(0,200,232,0.5)"
                            strokeWidth="1.25"
                            vectorEffect="non-scaling-stroke"
                            pathLength="100"
                            strokeDasharray="100"
                            initial={false}
                            animate={{
                              opacity: showHud ? 1 : 0,
                              strokeDashoffset: showHud ? 0 : 100,
                            }}
                            transition={
                              staticMode
                                ? { duration: 0.12, ease: 'easeOut' }
                                : { duration: 1, ease: [0.22, 1, 0.36, 1] }
                            }
                          />
                          {HUD_BRACKETS.map((d, index) => (
                            <motion.path
                              key={d}
                              d={d}
                              fill="none"
                              stroke="#00C8E8"
                              strokeWidth="1.5"
                              vectorEffect="non-scaling-stroke"
                              pathLength="100"
                              strokeDasharray="100"
                              initial={false}
                              animate={{
                                opacity: showHud ? 1 : 0,
                                strokeDashoffset: showHud ? 0 : 100,
                              }}
                              transition={
                                staticMode
                                  ? { duration: 0.12, ease: 'easeOut' }
                                  : {
                                      duration: 1,
                                      ease: [0.22, 1, 0.36, 1],
                                      delay: index * 0.04,
                                    }
                              }
                            />
                          ))}
                          {showHud && activeSpot && (
                            <motion.path
                              key={`${activeView?.id}-${activeSpot.id}-leader`}
                              d={leaderPath}
                              fill="none"
                              stroke="rgba(0,200,232,0.9)"
                              strokeWidth="1.25"
                              strokeLinecap="round"
                              vectorEffect="non-scaling-stroke"
                              pathLength="100"
                              strokeDasharray="100"
                              initial={
                                staticMode
                                  ? { opacity: 0.9, strokeDashoffset: 0 }
                                  : { opacity: 0, strokeDashoffset: 100 }
                              }
                              animate={{ opacity: 0.9, strokeDashoffset: 0 }}
                              transition={
                                staticMode
                                  ? { duration: 0.12, ease: 'easeOut' }
                                  : { duration: 0.55, delay: 0.2, ease: 'easeOut' }
                              }
                            />
                          )}
                        </svg>

                        {/* Soft lens glint at the front-camera hotspot while Hologram is off */}
                        {showLensGlint && (
                          <motion.span
                            aria-hidden="true"
                            className="pointer-events-none absolute z-[22] h-14 w-14 -translate-x-1/2 -translate-y-1/2 rounded-full"
                            style={{
                              left: `${Number(lensGlintSpot.x)}%`,
                              top: `${Number(lensGlintSpot.y)}%`,
                              background:
                                'radial-gradient(circle, rgba(255,255,255,0.95) 0%, rgba(125,211,252,0.45) 30%, transparent 70%)',
                              filter: 'blur(3px)',
                            }}
                            initial={{ opacity: 0, scale: 0.6 }}
                            animate={{
                              opacity: [0, 0.85, 0.15, 0.7, 0],
                              scale: [0.6, 1.1, 0.9, 1.15, 0.6],
                            }}
                            transition={{
                              duration: 4.5,
                              repeat: Infinity,
                              ease: 'easeInOut',
                            }}
                          />
                        )}

                        {/* Dot layer: absolute inset-0, no padding/margin; dots are % of shared wrapper */}
                        {showHud && visibleHotspots.length > 0 && (
                          <div className={classNameDotLayer}>
                            {visibleHotspots.map(({ spot, number }, index) => {
                              const isSelected =
                                activeSpot?.id === spot.id &&
                                (isPhone ? sheetOpen : hotspotCardOpen);
                              const spotKey = `${activeView?.id}-${spot.id}-${index}`;
                              const ping = !staticMode && sceneActive && (
                                <span
                                  aria-hidden="true"
                                  className="zipi-dot-ping pointer-events-none absolute inset-0 rounded-full border border-[#00C8E8]/60"
                                  style={{
                                    animationDuration: `${2.4 + (index % 3) * 0.4}s`,
                                  }}
                                />
                              );
                              const interactive = 'pointer-events-auto';
                              return (
                                <motion.button
                                  key={spotKey}
                                  type="button"
                                  onClick={(event) => {
                                    event.stopPropagation();
                                    handleSelectHotspot(spot.id, isPhone);
                                  }}
                                  style={{
                                    left: `${Number(spot.x)}%`,
                                    top: `${Number(spot.y)}%`,
                                  }}
                                  className={
                                    isPhone
                                      ? `absolute z-30 flex h-11 w-11 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full outline-none focus-visible:ring-2 focus-visible:ring-white ${interactive}`
                                      : `absolute z-30 flex h-8 w-8 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 font-mono text-[10px] font-bold leading-none outline-none transition-colors focus-visible:ring-2 focus-visible:ring-white ${interactive} ${
                                          isSelected
                                            ? 'border-[#00C8E8] bg-[#00C8E8] text-[#031018] shadow-[0_0_18px_rgba(0,200,232,0.8)]'
                                            : 'border-[#00C8E8]/75 bg-[#060f1c]/90 text-[#00C8E8] hover:bg-[#00C8E8] hover:text-[#031018]'
                                        }`
                                  }
                                  initial={
                                    staticMode
                                      ? false
                                      : { opacity: 0, scale: 0.6 }
                                  }
                                  animate={{ opacity: 1, scale: 1 }}
                                  transition={
                                    staticMode
                                      ? { duration: 0 }
                                      : {
                                          duration: 0.32,
                                          delay: index * 0.05,
                                          ease: [0.22, 1, 0.36, 1],
                                        }
                                  }
                                  aria-label={`${number}. ${spot.label}`}
                                  aria-pressed={isSelected}
                                  title={`${number}. ${spot.label}`}
                                >
                                  {isPhone ? (
                                    <span
                                      aria-hidden="true"
                                      className={`relative flex h-[22px] w-[22px] items-center justify-center rounded-full border-2 font-mono text-[10px] font-bold leading-none ${
                                        isSelected
                                          ? 'border-[#00C8E8] bg-[#00C8E8] text-[#031018] shadow-[0_0_18px_rgba(0,200,232,0.8)]'
                                          : 'border-[#00C8E8]/75 bg-[#060f1c]/90 text-[#00C8E8]'
                                      }`}
                                    >
                                      {ping}
                                      <span className="relative z-[1]">{number}</span>
                                    </span>
                                  ) : (
                                    <>
                                      {ping}
                                      {number}
                                    </>
                                  )}
                                </motion.button>
                              );
                            })}
                          </div>
                        )}
                      </motion.div>

                      {/* Dev-only hotspot calibration (?calibrate=1, stripped from production) */}
                      {calibrateEnabled && calibratePoint && (
                        <>
                          <span
                            aria-hidden="true"
                            className="pointer-events-none absolute z-[59] h-6 w-6 -translate-x-1/2 -translate-y-1/2"
                            style={{
                              left: `${calibratePoint.x}%`,
                              top: `${calibratePoint.y}%`,
                            }}
                          >
                            <span className="absolute left-1/2 top-0 h-full w-px -translate-x-1/2 bg-amber-300 shadow-[0_0_6px_rgba(251,191,36,0.8)]" />
                            <span className="absolute left-0 top-1/2 h-px w-full -translate-y-1/2 bg-amber-300 shadow-[0_0_6px_rgba(251,191,36,0.8)]" />
                            <span className="absolute left-1/2 top-1/2 h-1.5 w-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white" />
                          </span>
                          <span className="pointer-events-none absolute left-2 top-2 z-[60] whitespace-pre rounded-md border border-amber-300/60 bg-[#040910]/95 px-2.5 py-1.5 font-mono text-[11px] font-bold leading-none text-amber-100 shadow-lg">
                            {`x: ${calibratePoint.x.toFixed(1)}  y: ${calibratePoint.y.toFixed(1)}`}
                          </span>
                        </>
                      )}
                      {calibrateEnabled && !calibratePoint && (
                        <span className="pointer-events-none absolute left-2 top-2 z-[60] rounded-md border border-amber-300/50 bg-[#040910]/95 px-2.5 py-1.5 font-mono text-[10px] font-bold uppercase tracking-wider text-amber-200 shadow-lg">
                          Click empty image area to measure
                        </span>
                      )}
                    </motion.div>
                  </div>

                  {/* Dive light sweep (0.7s) */}
                  {!staticMode && stage === 'dive' && !exiting && (
                    <motion.div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-y-0 left-0 z-[15] w-1/2 skew-x-[-18deg]"
                      style={{
                        background:
                          'linear-gradient(90deg, transparent 0%, rgba(255,255,255,0.32) 50%, transparent 100%)',
                      }}
                      initial={{ x: '-140%' }}
                      animate={{ x: '260%' }}
                      transition={{ duration: isStage2 ? 0.58 : 0.7, ease: 'easeInOut' }}
                    />
                  )}

                  {/* Stage 2 click reveal: single scan-line pass before idle */}
                  {!staticMode && stage === 'scan' && !exiting && (
                    <motion.div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-x-0 z-[18] h-0.5"
                      style={{
                        background:
                          'linear-gradient(90deg, transparent, rgba(0,200,232,0.95), transparent)',
                        boxShadow: '0 0 18px rgba(0,200,232,0.8)',
                      }}
                      initial={{ top: '-2%', opacity: 0 }}
                      animate={{ top: '102%', opacity: [0, 1, 1, 0] }}
                      transition={{ duration: 0.6, ease: 'easeInOut' }}
                    />
                  )}

                  {/* Hologram conversion sweep (1.2s) */}
                  {!staticMode && stage === 'hologram' && !exiting && (
                    <motion.div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-x-0 z-[15] h-0.5"
                      style={{
                        background:
                          'linear-gradient(90deg, transparent, rgba(0,200,232,0.95), transparent)',
                        boxShadow: '0 0 18px rgba(0,200,232,0.8)',
                      }}
                      initial={{ top: '-2%' }}
                      animate={{ top: '102%' }}
                      transition={{ duration: 1.2, ease: 'easeInOut' }}
                    />
                  )}

                  {/* 8s idle scan line (paused/removed when hidden or offscreen) */}
                  {!staticMode && sceneActive && stage === 'idle' && !exiting && (
                    <motion.div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-x-0 top-0 z-[15] h-1/4"
                      style={{
                        background:
                          'linear-gradient(to bottom, transparent 0%, rgba(0,200,232,0.16) 50%, transparent 100%)',
                      }}
                      animate={{ y: ['-100%', '500%'] }}
                      transition={{ duration: 8, repeat: Infinity, ease: 'linear' }}
                    />
                  )}

                  {/* Dust particles at two depths (paused/removed offscreen or hidden) */}
                  {!staticMode && sceneActive && (
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 z-[19] overflow-hidden"
                    >
                      {DUST_PARTICLES.map((particle) => (
                        <motion.span
                          key={particle.id}
                          className={`absolute rounded-full bg-cyan-50 ${
                            particle.near
                              ? 'blur-[2.5px] shadow-[0_0_10px_rgba(0,200,232,0.4)]'
                              : 'opacity-80'
                          }`}
                          style={{
                            left: `${particle.left}%`,
                            top: `${particle.top}%`,
                            width: particle.size,
                            height: particle.size,
                          }}
                          animate={{
                            y: [0, particle.driftY, 0],
                            x: [0, particle.driftX, -particle.driftX * 0.6, 0],
                            opacity: [
                              0,
                              particle.opacity,
                              particle.opacity * 0.4,
                              0,
                            ],
                          }}
                          transition={{
                            duration: particle.duration,
                            repeat: Infinity,
                            ease: 'easeInOut',
                            delay: particle.delay,
                          }}
                        />
                      ))}
                    </div>
                  )}

                  {/* Subtle vignette + very light film grain (CSS) */}
                  {!staticMode && (
                    <>
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-0 z-[26]"
                        style={{
                          background:
                            'radial-gradient(ellipse at center, transparent 52%, rgba(2,6,12,0.55) 100%)',
                        }}
                      />
                      <div
                        aria-hidden="true"
                        className="zipi-film-grain pointer-events-none absolute inset-0 z-[27] opacity-[0.08] mix-blend-overlay"
                      />
                    </>
                  )}

                  {/* Reset view control */}
                  {zoom > 1.02 && (
                    <button
                      type="button"
                      onClick={(event) => {
                        event.stopPropagation();
                        resetView();
                      }}
                      className="zipi-press absolute left-3 top-3 z-40 inline-flex min-h-11 items-center gap-1.5 rounded-full border border-cyan-400/50 bg-[#08121f]/90 px-3 py-1.5 font-mono text-[10px] font-bold uppercase tracking-wider text-cyan-200 shadow-[0_0_18px_rgba(0,200,232,0.25)] backdrop-blur transition hover:border-cyan-300 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300 sm:min-h-9"
                      aria-label="Reset view"
                    >
                      <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{zoom.toFixed(1)}x · Reset view</span>
                    </button>
                  )}

                  {/* Phone device tilt toggle in the stage corner */}
                  {deviceTiltCapable && (
                    <>
                      <button
                        type="button"
                        onClick={(event) => {
                          event.stopPropagation();
                          handleToggleDeviceTilt();
                        }}
                        onPointerDown={(event) => event.stopPropagation()}
                        aria-label={`Device tilt ${deviceTiltOn ? 'on' : 'off'}`}
                        aria-pressed={deviceTiltOn}
                        title={
                          deviceTiltBlocked
                            ? 'Device tilt unavailable — tap to retry'
                            : 'Device tilt'
                        }
                        className={`zipi-press absolute bottom-3 right-3 z-40 inline-flex h-11 w-11 items-center justify-center rounded-full border backdrop-blur transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300 ${
                          deviceTiltOn
                            ? 'border-cyan-300 bg-cyan-300 text-[#031018]'
                            : 'border-white/15 bg-[#060f1c]/85 text-slate-200 hover:border-cyan-400/60 hover:text-white'
                        }`}
                      >
                        <Smartphone className="h-4 w-4" aria-hidden="true" />
                      </button>
                      {tiltToast && (
                        <span
                          role="status"
                          aria-live="polite"
                          className="pointer-events-none absolute bottom-[3.75rem] right-3 z-40 rounded-full border border-cyan-400/40 bg-[#08121f]/95 px-2.5 py-1 font-mono text-[10px] font-bold uppercase tracking-wider text-cyan-100 shadow-[0_0_18px_rgba(0,200,232,0.25)]"
                        >
                          {tiltToast}
                        </span>
                      )}
                    </>
                  )}

                  {/* Dev-only hotspot coordinate logger (?editHotspots=1) */}
                  {editHotspotsEnabled && (
                    <>
                      {editPoint && editPoint.view === activeViewId && (
                        <span
                          aria-hidden="true"
                          className="pointer-events-none absolute z-[46] flex h-6 w-6 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 border-amber-300 bg-amber-300/20 font-mono text-[11px] font-bold leading-none text-amber-100"
                          style={{ left: `${editPoint.x}%`, top: `${editPoint.y}%` }}
                        >
                          +
                        </span>
                      )}
                      <div className="pointer-events-none absolute inset-x-3 bottom-3 z-[47] rounded-xl border border-amber-300/50 bg-[#040910]/95 px-3 py-2 font-mono text-[10px] leading-relaxed text-amber-100 shadow-lg">
                        <span className="block font-bold uppercase tracking-wider text-amber-300">
                          DEV hotspot editor
                        </span>
                        <span className="block">
                          Click the stage to log view + x/y (%) for {activeViewId}.
                        </span>
                        {editPoint && editPoint.view === activeViewId && (
                          <span className="mt-1 block break-all text-cyan-200">
                            {`{ view: '${editPoint.view}', x: ${editPoint.x}, y: ${editPoint.y} }`}
                          </span>
                        )}
                      </div>
                    </>
                  )}
                </div>
                )}
              </motion.div>

              {/* Phone: price moved out of the compact top bar, under the stage */}
              {isPhone && (
                <div className="zipi-card-glow mt-3 flex w-full min-w-0 items-center justify-between gap-2 rounded-2xl border border-cyan-400/25 bg-[#08121f]/95 px-3 py-2">
                  <span className="font-mono text-[10px] uppercase tracking-wider text-slate-400">
                    Price
                  </span>
                  <span className="min-w-0 truncate font-display text-lg font-black text-white">
                    {formatPrice(product.price, product.currency)}
                  </span>
                </div>
              )}

              {/* Phone: horizontal part-chip scroller for every hotspot in this view */}
              {isPhone && !view360Active && viewHotspots.length > 0 && (
                <div className="mt-2.5 w-full min-w-0 max-w-full">
                  <div
                    role="group"
                    aria-label="Visible parts in this view"
                    className="no-scrollbar flex w-full max-w-full min-w-0 snap-x gap-1.5 overflow-x-auto px-0.5 py-0.5"
                  >
                    {viewHotspots.map((spot, index) => {
                      const isSelected =
                        activeSpot?.id === spot.id && sheetOpen;
                      return (
                        <button
                          key={`${spot.id}-${index}`}
                          type="button"
                          onClick={(event) => {
                            event.stopPropagation();
                            handleSelectHotspot(spot.id, true);
                          }}
                          aria-pressed={isSelected}
                          className={`zipi-press inline-flex min-h-11 shrink-0 snap-start items-center gap-1.5 whitespace-nowrap rounded-full border px-3 py-2 font-mono text-[10px] font-bold uppercase tracking-wider transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300 ${
                            isSelected
                              ? 'border-cyan-300 bg-cyan-300 text-[#031018] shadow-[0_0_18px_rgba(0,200,232,0.35)]'
                              : 'border-cyan-400/30 bg-[#08121f]/90 text-cyan-100 hover:border-cyan-300 hover:text-white'
                          }`}
                        >
                          <span aria-hidden="true" className="opacity-70">
                            {index + 1}
                          </span>
                          <span>{spot.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Controller Type selector (Original / Surveillance / Agriculture / Military) */}
              {isController && (
                <div className="zipi-card-glow mt-3 w-full min-w-0 rounded-2xl border border-cyan-400/30 bg-[#08121f]/95 p-2.5 shadow-[0_12px_36px_rgba(0,0,0,0.45)] sm:p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 px-1">
                    <span className="font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-cyan-300">
                      Controller Type
                    </span>
                    <span className="font-mono text-[10px] uppercase tracking-wider text-slate-300">
                      {activeControllerType.label}
                    </span>
                  </div>
                  <div
                    role="tablist"
                    aria-label="Controller type"
                    className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4"
                  >
                    {CONTROLLER_TYPES.map((type) => {
                      const isActive = type.id === controllerTypeId;
                      return (
                        <button
                          key={type.id}
                          type="button"
                          role="tab"
                          aria-selected={isActive}
                          onClick={() => selectControllerType(type.id)}
                          className={`zipi-press flex min-h-11 items-center justify-center gap-2 rounded-xl border px-2.5 py-2 text-[11px] font-bold uppercase tracking-wider transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300 ${
                            isActive
                              ? 'border-cyan-300 bg-cyan-300/15 text-white shadow-[0_0_18px_rgba(0,200,232,0.28)]'
                              : 'border-white/10 bg-white/[0.04] text-slate-200 hover:border-cyan-400/50 hover:text-white'
                          }`}
                        >
                          <span
                            aria-hidden="true"
                            className="h-3.5 w-3.5 shrink-0 rounded-full border border-white/30"
                            style={{ backgroundColor: type.swatch }}
                          />
                          <span className="truncate">{type.label}</span>
                        </button>
                      );
                    })}
                  </div>
                  <p className="mt-2 px-1 font-mono text-[10px] tracking-wide text-slate-400">
                    {activeControllerType.description}
                  </p>
                </div>
              )}

              {/* Clearly visible, data-driven view selector bar under the stage */}
              <div className="zipi-card-glow mt-3 w-full min-w-0 rounded-2xl border border-cyan-400/30 bg-[#08121f]/95 p-2.5 shadow-[0_12px_36px_rgba(0,0,0,0.45)] sm:p-3">
                <div className="flex flex-wrap items-center justify-between gap-2 px-1">
                  <span className="font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-cyan-300">
                    View Selector
                  </span>
                  <span
                    aria-live="polite"
                    className="inline-flex items-center gap-1.5 rounded-full border border-cyan-400/30 bg-cyan-400/10 px-2.5 py-1 font-mono text-[10px] font-bold text-cyan-200"
                  >
                    {view360Active ? (
                      <>
                        <RotateCw className="h-3 w-3" aria-hidden="true" />
                        <span>{uses3DViewer ? '3D Model' : '360° Orbit'}</span>
                      </>
                    ) : (
                      <>
                        <span>{activeView?.label}</span>
                        <span aria-hidden="true">·</span>
                        <span>{safeIndex + 1}/{viewCount}</span>
                      </>
                    )}
                  </span>
                </div>

                <div
                  role="tablist"
                  aria-label={`${product.name} views`}
                  className="mt-2 flex min-w-0 flex-wrap gap-2"
                >
                  {displayViews.map((view, index) => {
                    const isActive = !view360Active && index === safeIndex;
                    return (
                      <button
                        key={view.id}
                        type="button"
                        role="tab"
                        aria-selected={isActive}
                        onClick={() => navigateView(index)}
                        className={`zipi-press min-h-11 min-w-[5.5rem] flex-1 basis-[calc(25%-0.5rem)] rounded-xl border px-3 py-2 text-xs font-bold uppercase tracking-wider transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300 ${
                          isActive
                            ? 'border-cyan-300 bg-cyan-300 text-[#031018] shadow-[0_0_20px_rgba(0,200,232,0.35)]'
                            : 'border-white/10 bg-white/[0.04] text-slate-200 hover:border-cyan-400/50 hover:text-white'
                        }`}
                      >
                        <span className="block break-words leading-tight">
                          {view.label}
                        </span>
                      </button>
                    );
                  })}
                  {isController && !displayViews.some((v) => v.id === 'top') && (
                    <button
                      type="button"
                      role="tab"
                      aria-selected={view360Active && preset3D === 'top'}
                      onClick={() => {
                        setPreset3D('top');
                        setView360Active(true);
                      }}
                      className={`zipi-press min-h-11 min-w-[5.5rem] flex-1 basis-[calc(25%-0.5rem)] rounded-xl border px-3 py-2 text-xs font-bold uppercase tracking-wider transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300 ${
                        view360Active && preset3D === 'top'
                          ? 'border-cyan-300 bg-cyan-300 text-[#031018] shadow-[0_0_20px_rgba(0,200,232,0.35)]'
                          : 'border-white/10 bg-white/[0.04] text-slate-200 hover:border-cyan-400/50 hover:text-white'
                      }`}
                    >
                      <span className="block break-words leading-tight">Top</span>
                    </button>
                  )}
                  <button
                    type="button"
                    role="tab"
                    aria-selected={view360Active && (!isController || preset3D !== 'top')}
                    onClick={() => {
                      setPreset3D('iso');
                      setView360Active(true);
                    }}
                    className={`zipi-press inline-flex min-h-11 min-w-[6rem] flex-1 basis-[calc(25%-0.5rem)] items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold uppercase tracking-wider transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300 ${
                      view360Active && (!isController || preset3D !== 'top')
                        ? 'border-cyan-300 bg-cyan-300 text-[#031018] shadow-[0_0_20px_rgba(0,200,232,0.35)]'
                        : 'border-cyan-400/35 bg-cyan-400/10 text-cyan-200 hover:border-cyan-300 hover:text-white'
                    }`}
                  >
                    <RotateCw className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span className="block break-words leading-tight">
                      {uses3DViewer ? '3D / 360°' : '360° View'}
                    </span>
                  </button>
                </div>

                <div className="mt-2 flex flex-wrap items-center justify-between gap-2 px-1 font-mono text-[10px] uppercase tracking-wider text-slate-500">
                  <span className="min-w-0 break-words">
                    {view360Active
                      ? 'Drag with hand/mouse to orbit 360° in full 3D · Tilt above & below · Scroll/pinch zoom'
                      : canDragScrub
                        ? 'Drag to rotate · Swipe · ←/→ keys · Pinch/scroll zoom'
                        : 'Swipe · ←/→ keys · Pinch/scroll zoom'}
                  </span>
                </div>
              </div>

              {isStage2 && (
                <AngleDetailsSection
                  idPrefix="stage2"
                  product={product}
                  activeViewId={activeViewId}
                  onSelectView={(viewId) => {
                    const index = displayViews.findIndex((view) => view.id === viewId);
                    if (index >= 0) navigateView(index);
                  }}
                  className="mt-4 w-full min-w-0 rounded-2xl border border-white/10 bg-[#08121f]/70 p-3 sm:p-4"
                />
              )}
            </div>
          </div>

          {/* Right: HUD cards (detail card moves into the phone bottom sheet) */}
          <div className="flex min-w-0 flex-col gap-4 lg:col-span-5 xl:col-span-4">
            {!isPhone && hotspotDetailOpen && activeSpot && (
              <motion.div
                key={`${activeViewId}-${activeSpot.id}`}
                initial={staticMode ? false : { opacity: 0, x: 24, y: 12 }}
                animate={{ opacity: 1, x: 0, y: 0 }}
                transition={
                  staticMode
                    ? { duration: 0.12, ease: 'easeOut' }
                    : { duration: 0.35, ease: [0.22, 1, 0.36, 1] }
                }
                className="zipi-card-glow w-full min-w-0 rounded-2xl border border-cyan-400/35 bg-[#08121f]/95 p-4 shadow-[0_12px_36px_rgba(0,0,0,0.45)] sm:p-5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-cyan-300">
                    HUD // Visible Detail
                  </span>
                  <div className="flex items-center gap-2">
                    <span className="rounded-full border border-white/10 bg-white/5 px-2 py-0.5 font-mono text-[9px] uppercase tracking-wider text-slate-400">
                      Photo-based
                    </span>
                    <button
                      type="button"
                      onClick={closeHotspotDetail}
                      aria-label="Close part details"
                      className="zipi-press inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-white/15 bg-white/5 text-slate-200 transition hover:border-cyan-400/60 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300"
                    >
                      <X className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>
                <h2 className="mt-2 flex items-start gap-2 break-words font-display text-lg font-bold text-white sm:text-xl">
                  <span
                    aria-hidden="true"
                    className="mt-0.5 inline-flex h-6 min-w-6 shrink-0 items-center justify-center rounded-full border border-[#00C8E8] bg-[#00C8E8] px-1.5 font-mono text-[11px] font-bold leading-none text-[#031018]"
                  >
                    {activeSpotNumber}
                  </span>
                  <span className="min-w-0 break-words">
                    <span className="sr-only">Part {activeSpotNumber}: </span>
                    {activeSpot.label}
                  </span>
                </h2>
                <p className="mt-1 break-words text-sm leading-relaxed text-slate-300">
                  {activeSpotDetail}
                </p>
                <p className="mt-2 break-words font-mono text-[10px] uppercase tracking-wider text-slate-500">
                  Tap the marker again or close this card to dismiss
                </p>
              </motion.div>
            )}

            <motion.div
              initial={staticMode ? false : { opacity: 0, x: 24, y: 12 }}
              animate={
                showHud
                  ? { opacity: 1, x: 0, y: 0 }
                  : { opacity: 0, x: staticMode ? 0 : 24, y: staticMode ? 0 : 12 }
              }
              transition={
                staticMode
                  ? { duration: 0.12, ease: 'easeOut' }
                  : { duration: 0.45, delay: 0.2, ease: [0.22, 1, 0.36, 1] }
              }
              className="zipi-card-glow w-full min-w-0 rounded-2xl border border-white/10 bg-[#08121f]/85 p-4 sm:p-5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-cyan-300">
                  Visible Parts
                </span>
                <span className="font-mono text-[10px] text-slate-500">
                  From product photos
                </span>
              </div>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {partTitles.map((title, index) => (
                  <span
                    key={`${title}-${index}`}
                    className="max-w-full break-words rounded-full border border-cyan-400/35 bg-[#050b14]/80 px-2.5 py-1 font-mono text-[10px] uppercase tracking-wider text-cyan-200"
                  >
                    {title}
                  </span>
                ))}
              </div>

              <div className="mt-4 border-t border-white/10 pt-3">
                <span className="font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-cyan-300">
                  Specifications
                </span>
                {shouldRequestSpecSheet(product.specs) ? (
                  <RequestSpecSheetCard product={product} className="mt-3" />
                ) : (
                  <>
                    {/* SpecsCounter only renders parseable numeric specs; returns null when none exist */}
                    <SpecsCounter specs={product.specs} className="mt-3" />
                    <dl className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
                      {specRows.map((row) => (
                        <div
                          key={row.key}
                          className="flex min-w-0 flex-wrap items-center justify-between gap-2 rounded-xl border border-white/5 bg-white/[0.03] px-3 py-2"
                        >
                          <dt className="min-w-0 break-words font-mono text-[10px] uppercase tracking-wider text-slate-400">
                            {row.label}
                          </dt>
                          <dd className="min-w-0 break-words font-mono text-[11px] font-bold text-slate-200">
                            {String(row.value)}
                          </dd>
                        </div>
                      ))}
                    </dl>
                  </>
                )}
              </div>
            </motion.div>

            <motion.div
              initial={staticMode ? false : { opacity: 0, x: 24, y: 12 }}
              animate={
                showHud
                  ? { opacity: 1, x: 0, y: 0 }
                  : { opacity: 0, x: staticMode ? 0 : 24, y: staticMode ? 0 : 12 }
              }
              transition={
                staticMode
                  ? { duration: 0.12, ease: 'easeOut' }
                  : { duration: 0.45, delay: 0.3, ease: [0.22, 1, 0.36, 1] }
              }
              className="zipi-card-glow w-full min-w-0 rounded-2xl border border-white/10 bg-[#08121f]/85 p-4 sm:p-5"
            >
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div className="min-w-0">
                  <span className="block font-mono text-[10px] uppercase tracking-wider text-slate-400">
                    Price
                  </span>
                  <span className="font-display text-2xl font-black text-white">
                    {formatPrice(product.price, product.currency)}
                  </span>
                </div>
                <span className="rounded-full border border-white/10 bg-white/5 px-2.5 py-1 font-mono text-[9px] uppercase tracking-wider text-slate-300">
                  Enquiry only
                </span>
              </div>
              <p className="mt-2 break-words text-xs leading-relaxed text-slate-400">
                {product.tagline}
              </p>
              <Link
                to={`/contact?type=order&product=${product.id}`}
                onClick={handleNavigateAway}
                className="zipi-press mt-4 flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#22d3ee] to-[#0ea5e9] px-4 text-xs font-black uppercase tracking-wider text-[#031018] shadow-[0_0_24px_rgba(34,211,238,0.35)] transition hover:brightness-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-200"
              >
                <FileText className="h-4 w-4" aria-hidden="true" />
                <span>Send Enquiry</span>
              </Link>
            </motion.div>

            {Array.isArray(product.applications) && product.applications.length > 0 && (
              <motion.div
                initial={staticMode ? false : { opacity: 0, x: 24, y: 12 }}
                animate={
                  showHud
                    ? { opacity: 1, x: 0, y: 0 }
                    : { opacity: 0, x: staticMode ? 0 : 24, y: staticMode ? 0 : 12 }
                }
                transition={
                  staticMode
                    ? { duration: 0.12, ease: 'easeOut' }
                    : { duration: 0.45, delay: 0.36, ease: [0.22, 1, 0.36, 1] }
                }
                className="zipi-card-glow w-full min-w-0 rounded-2xl border border-white/10 bg-[#08121f]/85 p-4 sm:p-5"
              >
                <span className="font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-cyan-300">
                  Used across
                </span>
                <ul className="mt-3 flex flex-wrap gap-1.5">
                  {product.applications.map((application, index) => (
                    <li
                      key={`${application}-${index}`}
                      className="max-w-full break-words rounded-full border border-cyan-400/35 bg-[#050b14]/80 px-2.5 py-1 font-mono text-[10px] uppercase tracking-wider text-cyan-200"
                    >
                      {application}
                    </li>
                  ))}
                </ul>
              </motion.div>
            )}
          </div>
        </div>
      </div>

      {/* Phone hotspot detail bottom sheet: flex sibling, never covers the view selector */}
      <AnimatePresence>
        {isPhone && sheetOpen && activeSpot && (
          <motion.section
            key="zipi-hotspot-sheet"
            aria-label={`${activeSpot.label} details`}
            initial={staticMode ? { opacity: 0 } : { y: '100%', opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={staticMode ? { opacity: 0 } : { y: '100%', opacity: 0 }}
            transition={
              staticMode
                ? { duration: 0.12, ease: 'easeOut' }
                : { type: 'spring', stiffness: 320, damping: 32, mass: 0.7 }
            }
            drag="y"
            dragControls={sheetDragControls}
            dragListener={false}
            dragConstraints={{ top: 0, bottom: 0 }}
            dragElastic={{ top: 0, bottom: 0.35 }}
            onDragEnd={(event, info) => {
              if (info.offset.y > 64 || info.velocity.y > 520) closeHotspotDetail();
            }}
            style={{ maxHeight: '40dvh' }}
            className="zipi-card-glow relative z-40 flex w-full shrink-0 flex-col overflow-hidden rounded-t-2xl border-t border-cyan-400/35 bg-[#08121f] shadow-[0_-12px_36px_rgba(0,0,0,0.5)]"
          >
            <div className="flex shrink-0 items-center justify-between gap-2 border-b border-white/10 px-4 py-1.5">
              <div
                role="presentation"
                onPointerDown={(event) => {
                  event.stopPropagation();
                  sheetDragControls.start(event);
                }}
                className="flex min-h-11 flex-1 cursor-grab touch-none items-center justify-center"
              >
                <span
                  aria-hidden="true"
                  className="block h-1 w-10 rounded-full bg-white/25"
                />
              </div>
              <button
                type="button"
                onClick={closeHotspotDetail}
                aria-label="Close part details"
                className="zipi-press inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-white/15 bg-white/5 text-slate-200 transition hover:border-cyan-400/60 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-4 pt-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-cyan-300">
                  Visible Detail
                </span>
                <span className="rounded-full border border-white/10 bg-white/5 px-2 py-0.5 font-mono text-[9px] uppercase tracking-wider text-slate-400">
                  Photo-based
                </span>
              </div>
              <h2 className="mt-1 flex items-start gap-2 break-words font-display text-base font-bold text-white">
                <span
                  aria-hidden="true"
                  className="mt-0.5 inline-flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full border border-[#00C8E8] bg-[#00C8E8] px-1 font-mono text-[10px] font-bold leading-none text-[#031018]"
                >
                  {activeSpotNumber}
                </span>
                <span className="min-w-0 break-words">
                  <span className="sr-only">Part {activeSpotNumber}: </span>
                  {activeSpot.label}
                </span>
              </h2>
              <p className="mt-1 break-words text-xs leading-relaxed text-slate-300">
                {activeSpotDetail}
              </p>
            </div>
          </motion.section>
        )}
      </AnimatePresence>

      {/* Pointer / click-reveal ripple layer (off for reduced motion + low power) */}
      {!staticMode &&
        ripples.map((ripple) => (
          <motion.span
            key={ripple.id}
            aria-hidden="true"
            className="pointer-events-none fixed z-[95] -ml-12 -mt-12 h-24 w-24 rounded-full border-2 border-cyan-300/80 shadow-[0_0_28px_rgba(0,200,232,0.55)]"
            style={{ left: ripple.x, top: ripple.y }}
            initial={{ opacity: 0.6, scale: 0.2 }}
            animate={{ opacity: 0, scale: 3.2 }}
            transition={{ duration: 0.75, ease: 'easeOut' }}
          />
        ))}

      {/* Desktop neon comet (none on phones / touch) */}
      {pointerFxEnabled && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-[90] overflow-hidden"
        >
          <motion.div
            className="absolute left-0 top-0 -ml-6 -mt-6 h-12 w-12 rounded-full"
            style={{
              x: cometTailX,
              y: cometTailY,
              background:
                'radial-gradient(circle, rgba(0,200,232,0.5) 0%, rgba(168,85,247,0.24) 38%, transparent 72%)',
              filter: 'blur(4px)',
            }}
            animate={{ opacity: cometVisible && sceneActive ? 1 : 0 }}
            transition={{ duration: 0.18 }}
          />
          <motion.div
            className="absolute left-0 top-0 -ml-1.5 -mt-1.5 h-3 w-3 rounded-full bg-cyan-200 shadow-[0_0_14px_rgba(0,200,232,0.95)]"
            style={{ x: pointerX, y: pointerY }}
            animate={{ opacity: cometVisible && sceneActive ? 1 : 0 }}
            transition={{ duration: 0.12 }}
          />
        </div>
      )}
    </motion.div>
  );

  if (isLayer && typeof document !== 'undefined' && document.body) {
    return createPortal(revealContent, document.body);
  }
  return revealContent;
}
