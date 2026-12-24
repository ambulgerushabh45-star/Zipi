import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useReducedMotion } from 'framer-motion';
import { ChevronLeft, Eye, FileText, Share2 } from 'lucide-react';
import { getProduct } from '@/data/products';
import { formatPrice } from '@/lib/format';
import { shouldFrameStudioPhoto, shouldRequestSpecSheet } from '@/lib/productMeta';
import { ENABLE_PRIMITIVE_3D } from '@/lib/viewerFlags';
import useDeviceProfile from '@/hooks/useDeviceProfile';
import useIdlePreload from '@/hooks/useIdlePreload';
import useImageBackdrop from '@/hooks/useImageBackdrop';
import useCutout from '@/hooks/useCutout';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import AngleDetailsSection from '@/components/product/AngleDetailsSection';
import CutoutThumb from '@/components/product/CutoutThumb';
import RequestSpecSheetCard from '@/components/product/RequestSpecSheetCard';
import QuoteModal from '@/components/common/QuoteModal';
import ColourOptions from '@/components/product/ColourOptions';

const RevealCinematic = lazy(() => import('@/components/showcase/RevealCinematic'));
// Every tab loads its viewer chunk only when the tab opens: Spin and
// Prototype photos first, the real-time 3D viewer in its own chunk last.
const SpinViewer = lazy(() => import('@/components/product/SpinViewer'));
const PrototypeGallery = lazy(() => import('@/components/product/PrototypeGallery'));
const ControllerViewer3D = lazy(() => import('@/components/product/ControllerViewer3D'));

// Canonical order for the Design prototype view buttons: Front, Angle, Left,
// Right, Back, Top. Only the views a colourway actually ships are rendered,
// so a view whose file is missing simply leaves its button out.
const VIEW_ORDER = ['front', 'angle', 'left', 'right', 'back', 'top'];

function getProductViews(product) {
  if (!Array.isArray(product?.views)) return [];
  const valid = product.views.filter(
    (view) =>
      view &&
      view.id &&
      view.label &&
      typeof view.src === 'string' &&
      view.src.trim()
  );
  return [...valid].sort((a, b) => {
    const aIndex = VIEW_ORDER.indexOf(a.id);
    const bIndex = VIEW_ORDER.indexOf(b.id);
    return (aIndex < 0 ? VIEW_ORDER.length : aIndex) - (bIndex < 0 ? VIEW_ORDER.length : bIndex);
  });
}

// Noun used by the inspect hint: drones say "drone", everything else names
// its own hardware type so a controller never reads as a drone.
const INSPECT_NOUNS = {
  drone: 'drone',
  controller: 'controller',
  gcs: 'ground station',
  avionics: 'system',
  accessory: 'product',
};

// Horizontal drag on the stage steps one view when it travels at least this
// far (and further horizontally than vertically, so a vertical page scroll
// on touch is never mistaken for a turn).
const DRAG_STEP_PX = 48;
const DRAG_COMMIT_PX = 8;

export default function ProductPhotoPage() {
  const { id } = useParams();
  const product = getProduct(id);

  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const location = useLocation();

  const productViews = useMemo(() => getProductViews(product), [product]);
  const colourways = useMemo(
    () =>
      Array.isArray(product?.colourways)
        ? product.colourways.filter(
            (colourway) =>
              colourway && colourway.id && Array.isArray(colourway.views) && colourway.views.length > 0
          )
        : [],
    [product]
  );
  const prototypePhotos = useMemo(
    () => (Array.isArray(product?.prototypePhotos) ? product.prototypePhotos.filter((photo) => photo && photo.src) : []),
    [product]
  );

  // Selected colourway kept in ?colour= so the choice is shareable.
  const [colourId, setColourId] = useState(() => {
    const requested = searchParams.get('colour');
    return requested && colourways.some((colourway) => colourway.id === requested)
      ? requested
      : colourways[0]?.id || null;
  });
  const activeColourway =
    colourways.find((colourway) => colourway.id === colourId) || colourways[0] || null;
  // Views shown on stage: the selected colourway's manifest views, or the
  // product's own views when it has no colourways (e.g. the Nano Drone).
  const views = useMemo(
    () => (colourways.length > 0 ? getProductViews(activeColourway) : productViews),
    [colourways, activeColourway, productViews]
  );

  const prefersReducedMotion = useReducedMotion();
  const { isDesktop, isTouch, saveData, slowConnection } = useDeviceProfile();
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
  const pointerTiltEnabled = !staticMode && isDesktop && !isTouch;

  const productDescription = product
    ? product.description || product.tagline || `${product.name} product details`
    : '';
  useDocumentTitle(product ? product.name : 'Product Not Found', productDescription || undefined);

  // Media tabs above the stage, always in this order: Actual photos (the
  // manifest's prototype shots) is the default, then Design prototype (render
  // views + colour options), then the lazy 3D view. Spin only appears when
  // the manifest ships spin frames — this pack ships none, so it stays hidden.
  const spinAvailable = useMemo(
    () =>
      colourways.some(
        (colourway) => Array.isArray(colourway.spin?.frames) && colourway.spin.frames.length > 0
      ),
    [colourways]
  );
  const supports3DTab = Boolean(ENABLE_PRIMITIVE_3D && product?.id === 'zipi-controller');
  const mediaTabs = useMemo(() => {
    const tabs = [];
    if (prototypePhotos.length > 0) tabs.push({ id: 'actual', label: 'Actual photos' });
    if (views.length > 0) tabs.push({ id: 'design', label: 'Design prototype' });
    if (supports3DTab) tabs.push({ id: '3d', label: '3D · Drag to rotate' });
    if (spinAvailable) tabs.push({ id: 'spin', label: 'Spin' });
    return tabs;
  }, [prototypePhotos.length, views, supports3DTab, spinAvailable]);

  // ?tab=actual|design|3d is the single source of truth, so a tab is
  // shareable and browser Back walks it. An absent or unknown value falls
  // back to the first tab — Actual photos.
  const requestedTab = searchParams.get('tab');
  const activeMediaTab = useMemo(() => {
    if (requestedTab && mediaTabs.some((tab) => tab.id === requestedTab)) return requestedTab;
    return mediaTabs[0]?.id || '';
  }, [requestedTab, mediaTabs]);

  const selectTab = useCallback(
    (tabId) => {
      if (!tabId || tabId === activeMediaTab) return;
      const next = new URLSearchParams(searchParams);
      next.set('tab', tabId);
      const nextSearch = next.toString();
      navigate(
        { pathname: location.pathname, search: nextSearch ? `?${nextSearch}` : '' },
        { replace: true }
      );
    },
    [activeMediaTab, location.pathname, navigate, searchParams]
  );

  const [activeViewIndex, setActiveViewIndex] = useState(() => {
    const requested = searchParams.get('view');
    const index = views.findIndex((view) => view.id === requested);
    return index >= 0 ? index : 0;
  });

  const activeView =
    views[Math.min(Math.max(activeViewIndex, 0), Math.max(views.length - 1, 0))] || null;
  const activeViewId = activeView?.id || '';
  const isController = product?.id === 'zipi-controller';
  const isHologramDirect = searchParams.get('mode') === 'hologram';
  const is3DDirect = searchParams.get('mode') === '3d' || searchParams.get('view') === '360';
  const isPhotoViewDirect = ['front', 'angle', 'left', 'right', 'rear'].includes(
    searchParams.get('view') || ''
  );
  const isReveal = isController || searchParams.get('reveal') === '1' || isHologramDirect;
  const revealDefaultMode = isHologramDirect
    ? 'hologram'
    : is3DDirect
      ? '3d'
      : isController && !isPhotoViewDirect && searchParams.get('mode') !== 'photo'
        ? '3d'
        : 'photo';

  // What the stage currently displays. It lags `activeView` only during a
  // colourway cross-fade so the outgoing photo stays visible until the
  // incoming one has decoded (no blank flash).
  const [stageView, setStageView] = useState(activeView);
  const [crossfadeFrom, setCrossfadeFrom] = useState(null);
  const colourSwitchRef = useRef(false);
  const crossfadeTimerRef = useRef(null);

  const [tilt, setTilt] = useState({ x: 0, y: 0 });
  const [revealOrigin, setRevealOrigin] = useState(null);
  const [enquiryOpen, setEnquiryOpen] = useState(false);
  const [shareStatus, setShareStatus] = useState('');
  // The "Drag to see other angles" hint on the Design prototype stage fades
  // out after the first horizontal drag (never returns for this visit).
  const [designHintHidden, setDesignHintHidden] = useState(false);
  // Decoded sources (keyed by src, so the same view id in two colourways
  // never collides).
  const [loadedSrcs, setLoadedSrcs] = useState(() => new Set());
  const stagePhotoRef = useRef(null);
  // Drag-to-turn state on the Design prototype stage: a horizontal drag steps
  // between views; a plain click still opens the reveal.
  const stageDragRef = useRef(null);
  const suppressClickRef = useRef(false);
  const openedFromStage1Ref = useRef(false);
  const normalizedHistoryRef = useRef(false);
  const normalizingHistoryRef = useRef(false);
  const historyNormalizeTimerRef = useRef(null);
  // Set when a catalog card pushed ?view=…&reveal=1 directly: skip the shared-link
  // history normalization and step back to the listing when the reveal exits.
  const fromCatalogRef = useRef(Boolean(location.state?.fromCatalog));
  const wasRevealRef = useRef(isReveal);
  const shareTimerRef = useRef(null);

  const markSrcLoaded = useCallback((src) => {
    if (!src) return;
    setLoadedSrcs((prev) => {
      if (prev.has(src)) return prev;
      const next = new Set(prev);
      next.add(src);
      return next;
    });
  }, []);

  // useIdlePreload reports view ids; resolve them against the current views.
  const markViewLoaded = useCallback(
    (viewId) => {
      const view = views.find((item) => item.id === viewId);
      if (view) markSrcLoaded(view.src);
    },
    [views, markSrcLoaded]
  );

  const stageViewLoaded = Boolean(stageView && loadedSrcs.has(stageView.src));
  const activeViewLoaded = Boolean(activeView && loadedSrcs.has(activeView.src));
  useIdlePreload(views, loadedSrcs.size > 0, markViewLoaded);

  // One-time per-photo backdrop analysis (white studio pack vs transparent
  // file) that decides whether the stage photo gets the framed studio card.
  const stageBackdrop = useImageBackdrop(stageView?.src);

  // The stage always wears the Nano Drone look — dark cyan spotlight, glow,
  // floor shadow and rounded border. White-background photos show at once in
  // the framed studio card, then swap for their runtime cutout (same cached
  // cutout as every other surface) so they sit directly on the spotlight with
  // the floor shadow and glow the drone photos get; a cutout that fails its
  // quality check keeps the card. Transparent files — and every other
  // product, the ZIPI Nano Drone included — are untouched by all of this.
  const stageCard = shouldFrameStudioPhoto(stageView?.src, stageView?.background, stageBackdrop);
  const stageCutout = useCutout(stageView?.src, stageCard);
  const stageShowingCutout = stageCard && stageViewLoaded && Boolean(stageCutout.url);
  const stageShownSrc = stageShowingCutout ? stageCutout.url : stageView?.src;

  useEffect(
    () => () => {
      if (shareTimerRef.current) window.clearTimeout(shareTimerRef.current);
      if (historyNormalizeTimerRef.current) {
        window.clearTimeout(historyNormalizeTimerRef.current);
      }
      if (crossfadeTimerRef.current) window.clearTimeout(crossfadeTimerRef.current);
    },
    []
  );

  // Follow external ?view= changes (direct links, browser history, Stage 2 sync).
  useEffect(() => {
    const requested = searchParams.get('view');
    if (!requested) return;
    const index = views.findIndex((view) => view.id === requested);
    if (index >= 0) {
      setActiveViewIndex((current) => (current === index ? current : index));
    }
  }, [searchParams, views]);

  // Follow external ?colour= changes (direct links, browser history).
  useEffect(() => {
    const requested = searchParams.get('colour');
    if (!requested || requested === colourId) return;
    const nextColourway = colourways.find((colourway) => colourway.id === requested);
    if (!nextColourway) return;
    colourSwitchRef.current = true;
    setColourId(requested);
    const nextViews = getProductViews(nextColourway);
    setActiveViewIndex((current) => {
      const currentId = views[current]?.id;
      const match = nextViews.findIndex((view) => view.id === currentId);
      return match >= 0 ? match : 0;
    });
  }, [searchParams, colourId, colourways, views]);

  // Colourway cross-fade: keep the outgoing photo on stage until the incoming
  // one has decoded, then dissolve over 250ms (no blank flash).
  useEffect(() => {
    if (!activeView) return;
    if (!stageView) {
      setStageView(activeView);
      return;
    }
    if (stageView.src === activeView.src) return;
    if (!colourSwitchRef.current || staticMode) {
      colourSwitchRef.current = false;
      setStageView(activeView);
      setCrossfadeFrom(null);
      return;
    }
    colourSwitchRef.current = false;
    let cancelled = false;
    let revealed = false;
    const outgoing = stageView;
    const reveal = () => {
      if (revealed || cancelled) return;
      revealed = true;
      setCrossfadeFrom(outgoing);
      setStageView(activeView);
      markSrcLoaded(activeView.src);
      if (crossfadeTimerRef.current) window.clearTimeout(crossfadeTimerRef.current);
      crossfadeTimerRef.current = window.setTimeout(() => setCrossfadeFrom(null), 320);
    };
    const incoming = new Image();
    incoming.decoding = 'async';
    incoming.onload = () => {
      if (typeof incoming.decode === 'function') {
        incoming.decode().then(reveal).catch(reveal);
      } else {
        reveal();
      }
    };
    incoming.onerror = reveal;
    incoming.src = activeView.src;
    if (incoming.complete) reveal();
    return () => {
      cancelled = true;
    };
  }, [activeView, stageView, staticMode, markSrcLoaded]);

  // Direct links to ?reveal=1 normalize history once so browser Back returns
  // to the Stage 1 photo URL instead of leaving the product page.
  useEffect(() => {
    if (!isReveal || fromCatalogRef.current || openedFromStage1Ref.current || normalizedHistoryRef.current) {
      return;
    }
    if (!activeViewId) return;
    normalizedHistoryRef.current = true;
    normalizingHistoryRef.current = true;
    const modeParam = searchParams.get('mode') === 'hologram' ? 'hologram' : null;
    const baseParams = new URLSearchParams(searchParams);
    baseParams.delete('reveal');
    baseParams.delete('mode');
    baseParams.set('view', activeViewId);
    const baseSearch = baseParams.toString();
    const revealParams = new URLSearchParams(baseParams);
    revealParams.set('reveal', '1');
    if (modeParam) revealParams.set('mode', 'hologram');
    const revealSearch = revealParams.toString();
    navigate(
      { pathname: location.pathname, search: baseSearch ? `?${baseSearch}` : '' },
      { replace: true }
    );
    navigate({ pathname: location.pathname, search: `?${revealSearch}` });
    if (historyNormalizeTimerRef.current) {
      window.clearTimeout(historyNormalizeTimerRef.current);
    }
    historyNormalizeTimerRef.current = window.setTimeout(() => {
      normalizingHistoryRef.current = false;
    }, 160);
  }, [activeViewId, isReveal, location.pathname, navigate, searchParams]);

  // Opening Stage 2 scrolls to the top; closing returns focus to the photo.
  useEffect(() => {
    const wasReveal = wasRevealRef.current;
    wasRevealRef.current = isReveal;
    if (isReveal) {
      window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
      return undefined;
    }
    if (normalizingHistoryRef.current) return undefined;
    openedFromStage1Ref.current = false;
    normalizedHistoryRef.current = false;
    if (wasReveal) {
      const frame = window.requestAnimationFrame(() => {
        const photo = stagePhotoRef.current;
        if (!photo) return;
        photo.focus({ preventScroll: true });
        if (typeof photo.scrollIntoView === 'function') {
          photo.scrollIntoView({
            behavior: staticMode ? 'auto' : 'smooth',
            block: 'center',
            inline: 'nearest',
          });
        }
      });
      return () => window.cancelAnimationFrame(frame);
    }
    return undefined;
  }, [isReveal, staticMode]);

  const selectView = useCallback(
    (viewId) => {
      const index = views.findIndex((view) => view.id === viewId);
      if (index < 0) return;
      setActiveViewIndex(index);
      const next = new URLSearchParams(searchParams);
      next.set('view', views[index].id);
      const nextSearch = next.toString();
      navigate(
        { pathname: location.pathname, search: nextSearch ? `?${nextSearch}` : '' },
        { replace: true }
      );
    },
    [location.pathname, navigate, searchParams, views]
  );

  // Step one view in the canonical order (front, angle, left, right, back,
  // top — only the views that exist) with the stage cross-fade enabled.
  // Driven by drag-to-turn and the arrow keys; the thumbnail buttons keep
  // calling selectView directly for an instant switch.
  const stepView = useCallback(
    (step) => {
      if (views.length < 2 || !activeView) return;
      const currentIndex = views.findIndex((view) => view.id === activeView.id);
      if (currentIndex < 0) return;
      const nextIndex = (((currentIndex + step) % views.length) + views.length) % views.length;
      if (nextIndex === currentIndex) return;
      colourSwitchRef.current = true; // stage cross-fade for this switch
      selectView(views[nextIndex].id);
    },
    [views, activeView, selectView]
  );

  // Pick a concept colourway: stage cross-fades to that colourway's views and
  // the choice is written to ?colour= (replace, so history stays clean).
  const selectColour = useCallback(
    (nextColourId) => {
      if (!nextColourId || nextColourId === colourId) return;
      const nextColourway = colourways.find((colourway) => colourway.id === nextColourId);
      if (!nextColourway) return;
      colourSwitchRef.current = true;
      setColourId(nextColourId);
      const nextViews = getProductViews(nextColourway);
      const matchIndex = nextViews.findIndex((view) => view.id === activeViewId);
      const resolvedIndex = matchIndex >= 0 ? matchIndex : 0;
      setActiveViewIndex(resolvedIndex);
      const next = new URLSearchParams(searchParams);
      next.set('colour', nextColourId);
      if (nextViews[resolvedIndex]) next.set('view', nextViews[resolvedIndex].id);
      const nextSearch = next.toString();
      navigate(
        { pathname: location.pathname, search: nextSearch ? `?${nextSearch}` : '' },
        { replace: true }
      );
    },
    [activeViewId, colourId, colourways, location.pathname, navigate, searchParams]
  );

  const openReveal = (event) => {
    if (!activeView) return;
    const target = event?.currentTarget;
    const rect =
      target && typeof target.getBoundingClientRect === 'function'
        ? target.getBoundingClientRect()
        : null;
    const isKeyboard = !event || event.detail === 0;
    const origin =
      !isKeyboard && typeof event.clientX === 'number' && typeof event.clientY === 'number'
        ? { x: event.clientX, y: event.clientY }
        : rect
          ? { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 }
          : null;

    setRevealOrigin(origin);
    setEnquiryOpen(false);
    openedFromStage1Ref.current = true;
    normalizedHistoryRef.current = false;
    const next = new URLSearchParams(searchParams);
    next.delete('mode');
    next.set('view', activeView.id);
    next.set('reveal', '1');
    navigate({ pathname: location.pathname, search: `?${next.toString()}` });
  };

  const handleExitReveal = useCallback(() => {
    setRevealOrigin(null);
    if (isController) {
      navigate('/controllers');
      return;
    }
    if (fromCatalogRef.current) {
      // The catalog card pushed this reveal entry; one step back is the listing.
      navigate(-1);
      return;
    }
    if (openedFromStage1Ref.current || normalizedHistoryRef.current) {
      openedFromStage1Ref.current = false;
      normalizedHistoryRef.current = false;
      navigate(-1);
      return;
    }
    const next = new URLSearchParams(searchParams);
    next.delete('reveal');
    next.delete('mode');
    if (activeViewId) next.set('view', activeViewId);
    const nextSearch = next.toString();
    navigate(
      { pathname: location.pathname, search: nextSearch ? `?${nextSearch}` : '' },
      { replace: true }
    );
  }, [activeViewId, location.pathname, navigate, searchParams]);

  const handleStagePointerDown = (event) => {
    if (event.button !== undefined && event.button !== 0) return;
    suppressClickRef.current = false;
    stageDragRef.current = {
      id: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      dx: 0,
      dy: 0,
    };
    if (typeof event.currentTarget.setPointerCapture === 'function') {
      try {
        event.currentTarget.setPointerCapture(event.pointerId);
      } catch {
        /* pointer capture is best-effort */
      }
    }
  };

  const handleStagePointerMove = (event) => {
    const drag = stageDragRef.current;
    if (drag && drag.id === event.pointerId) {
      drag.dx = event.clientX - drag.startX;
      drag.dy = event.clientY - drag.startY;
      return;
    }
    if (!pointerTiltEnabled || event.pointerType === 'touch') return;
    if (!activeViewLoaded) return;
    const rect = event.currentTarget.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const nx = Math.min(0.5, Math.max(-0.5, (event.clientX - rect.left) / rect.width - 0.5));
    const ny = Math.min(0.5, Math.max(-0.5, (event.clientY - rect.top) / rect.height - 0.5));
    setTilt({ x: -ny * 10, y: nx * 14 });
  };

  // End of a stage drag: a horizontal swipe steps to the next/previous view
  // with a cross-fade; anything else is left alone so the click still opens
  // the reveal. Vertical movement never switches views (touch scrolling).
  const endStageDrag = (event) => {
    const drag = stageDragRef.current;
    if (!drag || drag.id !== event.pointerId) return;
    stageDragRef.current = null;
    if (typeof event.currentTarget.releasePointerCapture === 'function') {
      try {
        if (event.currentTarget.hasPointerCapture?.(event.pointerId)) {
          event.currentTarget.releasePointerCapture(event.pointerId);
        }
      } catch {
        /* already released */
      }
    }
    const horizontal =
      Math.abs(drag.dx) >= DRAG_COMMIT_PX && Math.abs(drag.dx) > Math.abs(drag.dy);
    if (!horizontal) return;
    suppressClickRef.current = true;
    setDesignHintHidden(true);
    if (views.length > 1 && Math.abs(drag.dx) >= DRAG_STEP_PX) {
      stepView(drag.dx < 0 ? 1 : -1);
    }
  };

  const handleStageClick = (event) => {
    if (suppressClickRef.current) {
      suppressClickRef.current = false;
      return;
    }
    openReveal(event);
  };

  const resetTilt = () => {
    setTilt((current) =>
      current.x === 0 && current.y === 0 ? current : { x: 0, y: 0 }
    );
  };

  const showShareStatus = (text) => {
    setShareStatus(text);
    if (shareTimerRef.current) window.clearTimeout(shareTimerRef.current);
    shareTimerRef.current = window.setTimeout(() => setShareStatus(''), 2200);
  };

  const copyShareLink = async (url) => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(url);
      } else {
        const textarea = document.createElement('textarea');
        textarea.value = url;
        textarea.setAttribute('readonly', '');
        textarea.style.position = 'fixed';
        textarea.style.opacity = '0';
        document.body.appendChild(textarea);
        textarea.select();
        const copied = document.execCommand?.('copy');
        document.body.removeChild(textarea);
        if (!copied) throw new Error('copy unavailable');
      }
      showShareStatus('Link copied');
    } catch {
      showShareStatus('Could not copy link');
    }
  };

  const handleShare = async () => {
    const params = new URLSearchParams(searchParams);
    params.delete('reveal');
    params.delete('mode');
    if (activeViewId) params.set('view', activeViewId);
    const query = params.toString();
    const url = `${window.location.origin}${location.pathname}${query ? `?${query}` : ''}`;
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: product?.name || 'ZIPI Innovation',
          text: `${product?.name || 'ZIPI Innovation'} — ZIPI Innovation`,
          url,
        });
        return;
      } catch (error) {
        if (error?.name === 'AbortError') return;
      }
    }
    await copyShareLink(url);
  };

  if (!product || !activeView) return null;

  if (isController) {
    return (
      <>
        <Suspense
          fallback={
            <div className="fixed inset-0 z-[200] flex h-[100dvh] w-full items-center justify-center bg-[#050b14] px-5 font-mono text-xs uppercase tracking-widest text-cyan-300">
              Loading reveal…
            </div>
          }
        >
          <RevealCinematic
            key={`${product.id}:stage2`}
            productId={product.id}
            views={views}
            mode="stage2"
            defaultMode={revealDefaultMode}
            origin={revealOrigin}
            initialView={activeViewId}
            onExit={handleExitReveal}
          />
        </Suspense>
        <QuoteModal product={product} open={enquiryOpen} onClose={() => setEnquiryOpen(false)} />
      </>
    );
  }

  const headerOffset = 'calc(var(--site-header-h) + 24px)';
  // The inspect hint names the hardware instead of calling every product a drone.
  const inspectNoun = INSPECT_NOUNS[product.hardwareType] || 'product';

  const stage1Page = (
    <div
      aria-hidden={isReveal ? 'true' : undefined}
      data-static={staticMode ? 'true' : undefined}
      style={{ paddingTop: headerOffset, scrollMarginTop: headerOffset }}
      className="zipi-stage1-page relative w-full min-w-0 overflow-x-hidden text-[#F5F8FC]"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2 top-0 h-[520px] w-[min(1000px,180vw)] -translate-x-1/2 rounded-full bg-cyan-500/10 blur-[140px]"
      />

      <div className="relative z-10 mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            to="/products"
            className="zipi-press inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-3.5 py-2 font-mono text-[11px] font-semibold uppercase tracking-widest text-slate-200 transition hover:border-cyan-400/60 hover:text-cyan-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300"
            aria-label="Back to catalog"
          >
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            <span>Back to catalog</span>
          </Link>

          <nav aria-label="Breadcrumb" className="min-w-0">
            <ol className="flex flex-wrap items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider text-slate-400">
              <li>
                <Link to="/" className="transition hover:text-cyan-200">
                  Home
                </Link>
              </li>
              <li aria-hidden="true">/</li>
              <li>
                <Link to="/products" className="transition hover:text-cyan-200">
                  Catalog
                </Link>
              </li>
              <li aria-hidden="true">/</li>
              <li aria-current="page" className="max-w-[12rem] truncate text-slate-200 sm:max-w-none">
                {product.name}
              </li>
            </ol>
          </nav>
        </div>

        <div className="mt-6 grid min-w-0 grid-cols-1 gap-6 lg:grid-cols-12 lg:gap-8">
          {/* Stage 1: photo stage, thumbnails, inspect hint */}
          <div className="min-w-0 lg:col-span-7 xl:col-span-8">
            <div className="relative mx-auto w-full min-w-0 max-w-[min(100%,560px)] lg:mx-0 lg:max-w-[640px]">
              {/* Media tabs: Actual photos first, then Design prototype and
                  the lazy 3D view; Spin only when the manifest lists frames. */}
              {mediaTabs.length > 1 && (
                <div
                  role="tablist"
                  aria-label="Product media views"
                  className="no-scrollbar mb-4 flex min-w-0 items-center gap-2 overflow-x-auto"
                >
                  {mediaTabs.map((tab) => {
                    const isActive = activeMediaTab === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        role="tab"
                        id={`media-tab-${tab.id}`}
                        aria-selected={isActive}
                        aria-controls={`media-panel-${tab.id}`}
                        onClick={() => selectTab(tab.id)}
                        className={`zipi-press inline-flex min-h-11 shrink-0 items-center gap-2 rounded-full border px-4 py-2 font-mono text-[11px] font-bold uppercase tracking-[0.16em] transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300 ${
                          isActive
                            ? 'border-[#00C8E8] bg-[#00C8E8]/15 text-[#00C8E8] shadow-[0_0_18px_rgba(0,200,232,0.25)]'
                            : 'border-white/10 bg-white/[0.04] text-[#AAB7C7] hover:border-cyan-400/50 hover:text-white'
                        }`}
                      >
                        {tab.label}
                      </button>
                    );
                  })}
                </div>
              )}

              <div
                role="tabpanel"
                id={`media-panel-${activeMediaTab}`}
                aria-labelledby={`media-tab-${activeMediaTab}`}
                className="min-w-0"
                onKeyDown={(event) => {
                  // Arrow keys step the Design prototype views (the tablist
                  // and the 3D viewer sit outside this panel).
                  if (activeMediaTab !== 'design' || views.length < 2) return;
                  if (event.key === 'ArrowRight') {
                    event.preventDefault();
                    setDesignHintHidden(true);
                    stepView(1);
                  } else if (event.key === 'ArrowLeft') {
                    event.preventDefault();
                    setDesignHintHidden(true);
                    stepView(-1);
                  }
                }}
              >
              {activeMediaTab === 'design' && (
              <>
              <button
                ref={stagePhotoRef}
                type="button"
                onClick={handleStageClick}
                onPointerDown={handleStagePointerDown}
                onPointerMove={handleStagePointerMove}
                onPointerUp={endStageDrag}
                onPointerLeave={resetTilt}
                onPointerCancel={endStageDrag}
                aria-label={`Click the ${inspectNoun} to inspect — open interactive reveal for ${product.name}`}
                style={{ scrollMarginTop: headerOffset }}
                className="zipi-photo-stage zipi-card-glow group relative block aspect-square w-full min-w-0 touch-pan-y select-none overflow-hidden rounded-3xl border border-cyan-400/25 bg-[#040910] text-left shadow-[0_0_60px_rgba(0,200,232,0.12)] outline-none transition focus-visible:ring-2 focus-visible:ring-cyan-300"
              >
                {/* Nano-style stage: dark cyan spotlight + faint grid */}
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 block"
                  style={{
                    background:
                      'radial-gradient(circle at 50% 38%, rgba(0,200,232,0.16) 0%, transparent 58%), linear-gradient(180deg, #07111f 0%, #040910 100%)',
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

                {/* Provenance tag on the Design prototype stage */}
                {colourways.length > 0 && (
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute left-3 top-3 z-[14] rounded-full border border-cyan-400/40 bg-[#040910]/85 px-2.5 py-1 font-mono text-[9px] font-bold uppercase tracking-[0.18em] text-cyan-300 backdrop-blur"
                  >
                    Design prototype · concept render
                  </span>
                )}

                {/* Drag-to-turn hint: fades out after the first horizontal drag */}
                {views.length > 1 && (
                  <span
                    aria-hidden="true"
                    className={`pointer-events-none absolute bottom-3 left-1/2 z-[14] -translate-x-1/2 whitespace-nowrap rounded-full border border-cyan-400/40 bg-[#040910]/85 px-3 py-1.5 font-mono text-[11px] font-semibold tracking-wide text-cyan-100 backdrop-blur transition-opacity duration-300 motion-reduce:transition-none ${
                      designHintHidden ? 'opacity-0' : 'opacity-100'
                    }`}
                  >
                    Drag to see other angles
                  </span>
                )}

                {/* Shared image-sized wrapper: photo fills the exact square box */}
                <span
                  className="absolute inset-0 z-[10] flex items-center justify-center"
                  style={{ perspective: '1100px' }}
                >
                  <span className="zipi-photo-frame block">
                    {/* Contact shadow reacting to the idle float */}
                    <span
                      aria-hidden="true"
                      className={`pointer-events-none absolute bottom-[9%] left-1/2 z-[3] block h-[6.5%] w-[58%] -translate-x-1/2 rounded-[50%] bg-black/75 blur-xl ${
                        staticMode ? 'opacity-50' : 'zipi-stage-shadow'
                      }`}
                    />

                    {/* Placeholder until the stage view decodes */}
                    {!stageViewLoaded && (
                      <span
                        aria-hidden="true"
                        className="zipi-shimmer pointer-events-none absolute inset-0 z-[12] block"
                      />
                    )}

                    <span
                      className="relative block h-full w-full"
                      style={
                        pointerTiltEnabled && stageViewLoaded
                          ? {
                              transform: `perspective(1100px) rotateX(${tilt.x}deg) rotateY(${tilt.y}deg)`,
                              transition: 'transform 180ms ease-out',
                              transformStyle: 'preserve-3d',
                            }
                          : undefined
                      }
                    >
                      <span
                        className={`relative h-full w-full ${
                          stageCard ? 'flex items-center justify-center' : 'block'
                        } ${staticMode ? '' : 'zipi-stage-float'}`}
                      >
                        <img
                          key={stageView.src}
                          src={stageShownSrc}
                          alt={`${product.name} — ${stageView.label} view`}
                          draggable="false"
                          decoding="async"
                          onLoad={(event) => {
                            const image = event.currentTarget;
                            const finish = () => markSrcLoaded(stageView.src);
                            if (typeof image.decode === 'function') {
                              image.decode().then(finish).catch(finish);
                            } else {
                              finish();
                            }
                          }}
                          onError={() => markSrcLoaded(stageView.src)}
                          className={`pointer-events-none block select-none transition-opacity duration-300 motion-reduce:transition-none ${
                            stageCard
                              /* White backdrop: framed studio card while the
                                 cutout is prepared, then the background-free
                                 cutout on the bare stage (both hug the photo,
                                 so the layout never moves). */
                              ? 'h-auto max-h-full max-w-full w-auto'
                              : 'h-full w-full object-contain'
                          } ${stageCard && !stageShowingCutout ? 'zipi-studio-card' : ''} ${
                            stageShowingCutout ? 'zipi-cutout-in' : ''
                          } ${stageViewLoaded ? 'opacity-100' : 'opacity-0'}`}
                        />
                      </span>
                    </span>

                    {/* Outgoing photo of a stage cross-fade (250ms dissolve) */}
                    {crossfadeFrom && (
                      <img
                        key={`xfade-${crossfadeFrom.src}`}
                        src={crossfadeFrom.src}
                        alt=""
                        aria-hidden="true"
                        draggable="false"
                        decoding="async"
                        className={`zipi-xfade-out pointer-events-none absolute inset-0 z-[13] m-auto block ${
                          stageCard
                            ? 'zipi-studio-card max-h-full max-w-full h-auto w-auto'
                            : 'h-full w-full object-contain'
                        }`}
                      />
                    )}
                  </span>
                </span>
              </button>

              {/* Colour options under the stage (concept renders from the manifest) */}
              <ColourOptions
                colourways={colourways}
                activeId={activeColourway?.id || ''}
                onSelect={selectColour}
              />

              <div className="zipi-card-glow mt-3 w-full min-w-0 rounded-2xl border border-cyan-400/25 bg-[#08121f]/95 p-2.5 shadow-[0_12px_36px_rgba(0,0,0,0.45)] sm:p-3">
                <div className="flex flex-wrap items-center justify-between gap-2 px-1">
                  <span className="font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-cyan-300">
                    Views
                  </span>
                  <span className="font-mono text-[10px] uppercase tracking-wider text-slate-400">
                    {activeView.label}
                  </span>
                </div>
                <div
                  role="group"
                  aria-label={`${product.name} photo views`}
                  className="mt-2 grid min-w-0 grid-cols-3 gap-2"
                >
                  {views.map((view) => {
                    const isActive = view.id === activeView.id;
                    return (
                      <button
                        key={view.id}
                        type="button"
                        onClick={() => {
                          setDesignHintHidden(true);
                          selectView(view.id);
                        }}
                        aria-pressed={isActive}
                        className={`zipi-press flex min-h-12 min-w-0 items-center justify-center gap-1.5 rounded-xl border px-2 py-2 text-xs font-bold uppercase tracking-wider transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300 sm:gap-2 ${
                          isActive
                            ? 'border-cyan-300 bg-cyan-300 text-[#031018] shadow-[0_0_20px_rgba(0,200,232,0.35)]'
                            : 'border-white/10 bg-white/[0.04] text-slate-200 hover:border-cyan-400/50 hover:text-white'
                        }`}
                      >
                        <CutoutThumb
                          src={view.src}
                          background={view.background}
                          alt=""
                          aria-hidden="true"
                          loading="lazy"
                          decoding="async"
                          width="28"
                          height="28"
                          draggable="false"
                          className="h-7 w-7 shrink-0 object-contain"
                        />
                        <span className="min-w-0 truncate">{view.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="zipi-card-glow mt-3 flex w-full min-w-0 flex-wrap items-center justify-between gap-2 rounded-2xl border border-cyan-400/25 bg-[#08121f]/95 p-3">
                <p className="flex min-w-0 items-center gap-2 text-xs font-semibold text-slate-200">
                  <Eye className="h-4 w-4 shrink-0 text-cyan-300" aria-hidden="true" />
                  <span>Click the {inspectNoun} to inspect</span>
                </p>
                <button
                  type="button"
                  onClick={openReveal}
                  aria-label={`Inspect ${product.name}`}
                  className="zipi-press inline-flex min-h-12 shrink-0 items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#22d3ee] to-[#0ea5e9] px-5 py-2 text-xs font-black uppercase tracking-wider text-[#031018] shadow-[0_0_24px_rgba(34,211,238,0.35)] transition hover:brightness-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-200"
                >
                  <Eye className="h-4 w-4" aria-hidden="true" />
                  <span>Inspect</span>
                </button>
              </div>
              </>
              )}

              {activeMediaTab === 'spin' && (
                <>
                  <Suspense
                    fallback={
                      <div
                        aria-hidden="true"
                        className="aspect-square w-full animate-pulse rounded-3xl border border-cyan-400/25 bg-[#040910]"
                      />
                    }
                  >
                    <SpinViewer
                      frames={activeColourway?.spin?.frames || []}
                      degreesPerFrame={activeColourway?.spin?.degreesPerFrame || 0}
                      label={activeColourway?.name || ''}
                      productName={product.name}
                      staticMode={staticMode}
                    />
                  </Suspense>
                </>
              )}

              {activeMediaTab === 'actual' && (
                <>
                  {/* Provenance tag for the shipped prototype photos */}
                  <span className="mb-3 inline-flex rounded-full border border-cyan-400/40 bg-[#040910]/85 px-2.5 py-1 font-mono text-[9px] font-bold uppercase tracking-[0.18em] text-cyan-300 backdrop-blur">
                    Actual prototype photos
                  </span>
                  <Suspense
                    fallback={
                      <div
                        aria-hidden="true"
                        className="aspect-square w-full animate-pulse rounded-3xl border border-cyan-400/25 bg-[#040910]"
                      />
                    }
                  >
                    <PrototypeGallery
                      photos={prototypePhotos}
                      productName={product.name}
                      staticMode={staticMode}
                    />
                  </Suspense>
                </>
              )}

              {activeMediaTab === '3d' && (
                <>
                  <Suspense
                    fallback={
                      <div
                        aria-hidden="true"
                        className="h-[60dvh] max-h-[620px] min-h-[300px] w-full animate-pulse rounded-3xl border border-cyan-400/25 bg-[#040910]"
                      />
                    }
                  >
                    {/* Own chunk: three.js never lands in the page bundle. */}
                    <ControllerViewer3D product={product} />
                  </Suspense>
                  {/* The 3D view shares the same colour selection as Design. */}
                  <ColourOptions
                    colourways={colourways}
                    activeId={activeColourway?.id || ''}
                    onSelect={selectColour}
                  />
                </>
              )}
              </div>
            </div>
          </div>

          {/* Product summary: name, subtitle, price, enquiry-only CTA, parts chips */}
          <div className="flex min-w-0 flex-col gap-4 lg:col-span-5 xl:col-span-4">
            <div className="zipi-card-glow w-full min-w-0 rounded-2xl border border-cyan-400/30 bg-[#08121f]/95 p-4 shadow-[0_12px_36px_rgba(0,0,0,0.45)] sm:p-5">
              <div className="flex flex-wrap items-center gap-2">
                {product.enquiryOnly && (
                  <span className="rounded-full border border-amber-300/50 bg-amber-300/10 px-2.5 py-1 font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-amber-200">
                    ENQUIRY ONLY
                  </span>
                )}
                <span className="rounded-full border border-white/10 bg-white/5 px-2.5 py-1 font-mono text-[10px] uppercase tracking-wider text-slate-300">
                  {product.subCategory || product.category}
                </span>
              </div>

              <h1 className="mt-3 break-words font-display text-3xl font-extrabold text-white sm:text-4xl">
                {product.name}
              </h1>
              <p className="mt-1 text-sm font-medium text-cyan-200">
                {product.subtitle || product.subCategory || product.category}
              </p>
              <p className="mt-3 break-words text-sm leading-relaxed text-slate-300">
                {product.tagline}
              </p>

              <div className="mt-4 border-t border-white/10 pt-4">
                <div className="flex flex-wrap items-end justify-between gap-3">
                  <div className="min-w-0">
                    <span className="block font-mono text-[10px] uppercase tracking-wider text-slate-400">
                      Price
                    </span>
                    <span className="font-display text-2xl font-black text-white">
                      {formatPrice(product.price, product.currency)}
                    </span>
                  </div>
                  <div className="flex min-w-0 flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={handleShare}
                      className="zipi-press inline-flex min-h-12 shrink-0 items-center justify-center gap-2 rounded-full border border-cyan-400/40 bg-cyan-400/10 px-4 py-2.5 text-xs font-bold uppercase tracking-wider text-cyan-100 transition hover:border-cyan-300 hover:bg-cyan-400/20 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300"
                    >
                      <Share2 className="h-4 w-4" aria-hidden="true" />
                      <span>Share</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setEnquiryOpen(true)}
                      className="zipi-press inline-flex min-h-12 shrink-0 items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#22d3ee] to-[#0ea5e9] px-5 py-2.5 text-xs font-black uppercase tracking-wider text-[#031018] shadow-[0_0_24px_rgba(34,211,238,0.35)] transition hover:brightness-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-200"
                    >
                      <FileText className="h-4 w-4" aria-hidden="true" />
                      <span>Send enquiry</span>
                    </button>
                  </div>
                </div>
                <p
                  role="status"
                  aria-live="polite"
                  className={`mt-1.5 min-h-[1rem] text-right font-mono text-[10px] font-bold uppercase tracking-wider text-emerald-300 transition-opacity ${
                    shareStatus ? 'opacity-100' : 'opacity-0'
                  }`}
                >
                  {shareStatus || '\u00A0'}
                </p>
              </div>
            </div>

            <section
              aria-labelledby="stage1-parts-heading"
              className="zipi-card-glow w-full min-w-0 rounded-2xl border border-white/10 bg-[#08121f]/85 p-4 sm:p-5"
            >
              <h2
                id="stage1-parts-heading"
                className="font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-cyan-300"
              >
                Parts visible in the photos
              </h2>
              <ul className="mt-3 flex min-w-0 flex-wrap gap-1.5">
                {(product.features || []).map((feature, index) => {
                  const title = typeof feature === 'string' ? feature : feature?.title;
                  if (!title) return null;
                  return (
                    <li
                      key={`${title}-${index}`}
                      className="max-w-full break-words rounded-full border border-cyan-400/35 bg-[#050b14]/80 px-2.5 py-1 font-mono text-[10px] uppercase tracking-wider text-cyan-200"
                    >
                      {title}
                    </li>
                  );
                })}
              </ul>
              {product.description && (
                <p className="mt-3 break-words text-xs leading-relaxed text-slate-400">
                  {product.description}
                </p>
              )}
            </section>

            {Array.isArray(product.applications) && product.applications.length > 0 && (
              <section
                aria-labelledby="stage1-applications-heading"
                className="zipi-card-glow w-full min-w-0 rounded-2xl border border-white/10 bg-[#08121f]/85 p-4 sm:p-5"
              >
                <h2
                  id="stage1-applications-heading"
                  className="font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-cyan-300"
                >
                  Used across:
                </h2>
                <ul className="mt-3 flex min-w-0 flex-wrap gap-1.5">
                  {product.applications.map((application, index) => (
                    <li
                      key={`${application}-${index}`}
                      className="max-w-full break-words rounded-full border border-cyan-400/35 bg-[#050b14]/80 px-2.5 py-1 font-mono text-[10px] uppercase tracking-wider text-cyan-200"
                    >
                      {application}
                    </li>
                  ))}
                </ul>
              </section>
            )}

            <section
              aria-labelledby="stage1-specs-heading"
              className="zipi-card-glow w-full min-w-0 rounded-2xl border border-white/10 bg-[#08121f]/85 p-4 sm:p-5"
            >
              <h2
                id="stage1-specs-heading"
                className="font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-cyan-300"
              >
                Specifications
              </h2>
              {shouldRequestSpecSheet(product.specs) ? (
                <RequestSpecSheetCard product={product} className="mt-3" />
              ) : (
                <dl className="mt-3 grid min-w-0 grid-cols-1 gap-2 sm:grid-cols-2">
                  {Object.entries(product.specs || {}).map(([key, value]) => (
                    <div
                      key={key}
                      className="flex min-w-0 flex-wrap items-center justify-between gap-2 rounded-xl border border-white/5 bg-white/[0.03] px-3 py-2"
                    >
                      <dt className="min-w-0 break-words font-mono text-[10px] uppercase tracking-wider text-slate-400">
                        {key.replace(/([A-Z])/g, ' $1').replace(/^./, (char) => char.toUpperCase())}
                      </dt>
                      <dd className="min-w-0 break-words font-mono text-[11px] font-bold text-slate-200">
                        {String(value)}
                      </dd>
                    </div>
                  ))}
                </dl>
              )}
            </section>
          </div>
        </div>

        {activeMediaTab === 'design' && (
          <div className="mt-10">
            <AngleDetailsSection
              idPrefix="stage1"
              product={product}
              views={views}
              activeViewId={activeView.id}
              onSelectView={selectView}
              className="rounded-2xl border border-white/10 bg-[#08121f]/70 p-4 sm:p-5"
            />
          </div>
        )}
      </div>

      {!isReveal && !enquiryOpen && (
        <div className="fixed inset-x-0 bottom-0 z-40 border-t border-white/15 bg-[#050b14]/95 px-4 pb-[max(0.625rem,env(safe-area-inset-bottom,0px))] pt-2.5 backdrop-blur-xl min-[769px]:hidden">
          <div className="mx-auto flex w-full max-w-7xl items-center justify-between gap-3">
            <div className="min-w-0">
              <span className="block font-mono text-[9px] uppercase tracking-wider text-slate-400">
                Price
              </span>
              <span className="block truncate font-display text-lg font-black text-white">
                {formatPrice(product.price, product.currency)}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setEnquiryOpen(true)}
              className="zipi-press inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#22d3ee] to-[#0ea5e9] px-5 py-2 text-xs font-black uppercase tracking-wider text-[#031018] shadow-[0_0_20px_rgba(34,211,238,0.3)] transition hover:brightness-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-200"
            >
              <FileText className="h-4 w-4" aria-hidden="true" />
              <span>Send enquiry</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );

  return (
    <>
      {stage1Page}
      {isReveal && (
        <Suspense
          fallback={
            <div className="fixed inset-0 z-[200] flex h-[100dvh] w-full items-center justify-center bg-[#050b14] px-5 font-mono text-xs uppercase tracking-widest text-cyan-300">
              Loading reveal…
            </div>
          }
        >
          <RevealCinematic
            key={`${product.id}:stage2`}
            productId={product.id}
            views={views}
            mode="stage2"
            defaultMode={revealDefaultMode}
            origin={revealOrigin}
            initialView={activeViewId}
            onExit={handleExitReveal}
          />
        </Suspense>
      )}
      <QuoteModal product={product} open={enquiryOpen} onClose={() => setEnquiryOpen(false)} />
    </>
  );
}
