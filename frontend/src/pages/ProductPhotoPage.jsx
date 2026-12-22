import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useReducedMotion } from 'framer-motion';
import { ChevronLeft, Eye, FileText, Share2 } from 'lucide-react';
import { getProduct } from '@/data/products';
import { formatPrice } from '@/lib/format';
import { shouldRequestSpecSheet } from '@/lib/productMeta';
import useDeviceProfile from '@/hooks/useDeviceProfile';
import useIdlePreload from '@/hooks/useIdlePreload';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import AngleDetailsSection from '@/components/product/AngleDetailsSection';
import RequestSpecSheetCard from '@/components/product/RequestSpecSheetCard';
import QuoteModal from '@/components/common/QuoteModal';

const RevealCinematic = lazy(() => import('@/components/showcase/RevealCinematic'));

function getProductViews(product) {
  if (!Array.isArray(product?.views)) return [];
  return product.views.filter(
    (view) =>
      view &&
      view.id &&
      view.label &&
      typeof view.src === 'string' &&
      view.src.trim()
  );
}

export default function ProductPhotoPage() {
  const { id } = useParams();
  const product = getProduct(id);
  const views = useMemo(() => getProductViews(product), [product]);

  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const location = useLocation();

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

  const [activeViewIndex, setActiveViewIndex] = useState(() => {
    const requested = searchParams.get('view');
    const index = views.findIndex((view) => view.id === requested);
    return index >= 0 ? index : 0;
  });

  const activeView =
    views[Math.min(Math.max(activeViewIndex, 0), Math.max(views.length - 1, 0))] || null;
  const activeViewId = activeView?.id || '';
  const isHologramDirect = searchParams.get('mode') === 'hologram';
  const isReveal = searchParams.get('reveal') === '1' || isHologramDirect;
  const revealDefaultMode = isHologramDirect ? 'hologram' : 'photo';

  const [tilt, setTilt] = useState({ x: 0, y: 0 });
  const [revealOrigin, setRevealOrigin] = useState(null);
  const [enquiryOpen, setEnquiryOpen] = useState(false);
  const [shareStatus, setShareStatus] = useState('');
  const [loadedViews, setLoadedViews] = useState(() => new Set());
  const stagePhotoRef = useRef(null);
  const openedFromStage1Ref = useRef(false);
  const normalizedHistoryRef = useRef(false);
  const normalizingHistoryRef = useRef(false);
  const historyNormalizeTimerRef = useRef(null);
  // Set when a catalog card pushed ?view=…&reveal=1 directly: skip the shared-link
  // history normalization and step back to the listing when the reveal exits.
  const fromCatalogRef = useRef(Boolean(location.state?.fromCatalog));
  const wasRevealRef = useRef(isReveal);
  const shareTimerRef = useRef(null);

  const markViewLoaded = useCallback((viewId) => {
    if (!viewId) return;
    setLoadedViews((prev) => {
      if (prev.has(viewId)) return prev;
      const next = new Set(prev);
      next.add(viewId);
      return next;
    });
  }, []);

  const activeViewLoaded = Boolean(activeView && loadedViews.has(activeView.id));
  useIdlePreload(views, loadedViews.size > 0, markViewLoaded);

  useEffect(
    () => () => {
      if (shareTimerRef.current) window.clearTimeout(shareTimerRef.current);
      if (historyNormalizeTimerRef.current) {
        window.clearTimeout(historyNormalizeTimerRef.current);
      }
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

  const handleStagePointerMove = (event) => {
    if (!pointerTiltEnabled || event.pointerType === 'touch') return;
    if (!activeViewLoaded) return;
    const rect = event.currentTarget.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const nx = Math.min(0.5, Math.max(-0.5, (event.clientX - rect.left) / rect.width - 0.5));
    const ny = Math.min(0.5, Math.max(-0.5, (event.clientY - rect.top) / rect.height - 0.5));
    setTilt({ x: -ny * 10, y: nx * 14 });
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

  const headerOffset = 'calc(var(--site-header-h) + 24px)';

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
              <button
                ref={stagePhotoRef}
                type="button"
                onClick={openReveal}
                onPointerMove={handleStagePointerMove}
                onPointerLeave={resetTilt}
                onPointerCancel={resetTilt}
                aria-label={`Click the drone to inspect — open interactive reveal for ${product.name}`}
                style={{ scrollMarginTop: headerOffset }}
                className="zipi-photo-stage zipi-card-glow group relative block aspect-square w-full min-w-0 touch-pan-y select-none overflow-hidden rounded-3xl border border-cyan-400/25 bg-[#040910] text-left shadow-[0_0_60px_rgba(0,200,232,0.12)] outline-none transition focus-visible:ring-2 focus-visible:ring-cyan-300"
              >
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

                    {/* Dark shimmer placeholder until the active view decodes */}
                    {!activeViewLoaded && (
                      <span
                        aria-hidden="true"
                        className="zipi-shimmer pointer-events-none absolute inset-0 z-[12] block"
                      />
                    )}

                    <span
                      className="relative block h-full w-full"
                      style={
                        pointerTiltEnabled && activeViewLoaded
                          ? {
                              transform: `perspective(1100px) rotateX(${tilt.x}deg) rotateY(${tilt.y}deg)`,
                              transition: 'transform 180ms ease-out',
                              transformStyle: 'preserve-3d',
                            }
                          : undefined
                      }
                    >
                      <span
                        className={`relative block h-full w-full ${
                          staticMode ? '' : 'zipi-stage-float'
                        }`}
                      >
                        <img
                          key={activeView.id}
                          src={activeView.src}
                          alt={`${product.name} — ${activeView.label} view`}
                          draggable="false"
                          decoding="async"
                          onLoad={(event) => {
                            const image = event.currentTarget;
                            const finish = () => markViewLoaded(activeView.id);
                            if (typeof image.decode === 'function') {
                              image.decode().then(finish).catch(finish);
                            } else {
                              finish();
                            }
                          }}
                          onError={() => markViewLoaded(activeView.id)}
                          className={`pointer-events-none block h-auto w-full aspect-square select-none transition-opacity duration-300 ${
                            activeViewLoaded ? 'opacity-100' : 'opacity-0'
                          }`}
                        />
                      </span>
                    </span>
                  </span>
                </span>
              </button>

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
                        onClick={() => selectView(view.id)}
                        aria-pressed={isActive}
                        className={`zipi-press flex min-h-12 min-w-0 items-center justify-center gap-1.5 rounded-xl border px-2 py-2 text-xs font-bold uppercase tracking-wider transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300 sm:gap-2 ${
                          isActive
                            ? 'border-cyan-300 bg-cyan-300 text-[#031018] shadow-[0_0_20px_rgba(0,200,232,0.35)]'
                            : 'border-white/10 bg-white/[0.04] text-slate-200 hover:border-cyan-400/50 hover:text-white'
                        }`}
                      >
                        <img
                          src={view.src}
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
                  <span>Click the drone to inspect</span>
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
                {product.subCategory || product.category}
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

        <div className="mt-10">
          <AngleDetailsSection
            idPrefix="stage1"
            product={product}
            activeViewId={activeView.id}
            onSelectView={selectView}
            className="rounded-2xl border border-white/10 bg-[#08121f]/70 p-4 sm:p-5"
          />
        </div>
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
