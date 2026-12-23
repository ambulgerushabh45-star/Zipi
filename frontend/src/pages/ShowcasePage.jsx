import { useState, useEffect, useMemo, Suspense, lazy } from 'react';
import { useParams, useLocation, Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  FileText,
  ChevronRight,
  Share2,
  CheckCircle2,
  Package,
  Compass,
  Link2,
  Check,
} from 'lucide-react';
import { PRODUCTS, getProduct, hasProductViews, CATEGORY_LABELS } from '@/data/products';
import { formatPrice } from '@/lib/format';
import { getCardBadge, getGroupedSpecs, shouldRequestSpecSheet } from '@/lib/productMeta';
import { ENABLE_PRIMITIVE_3D } from '@/lib/viewerFlags';
import RequestSpecSheetCard from '@/components/product/RequestSpecSheetCard';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { Reveal } from '@/components/motion';
import ProductGallery from '@/components/product/ProductGallery';
import ControllerInspector from '@/components/product/ControllerInspector';
import ProductCard from '@/components/product/ProductCard';
import Footer from '@/components/layout/Footer';

const ProductPhotoPage = lazy(() => import('@/pages/ProductPhotoPage'));
// 3D viewer loads in its own chunk, and only ever renders on the ZIPI
// Controller product page (see supports3DViewer below).
const ControllerViewer3D = lazy(() => import('@/components/product/ControllerViewer3D'));

// The primitive 3D viewer is enabled: the shared gate lives in
// lib/viewerFlags so the product-page "3D view" tab and the showcase toggle
// below can never disagree (ENABLE_PRIMITIVE_3D = true).

const DETAIL_TABS = [
  { id: 'overview', label: 'Overview' },
  { id: 'specs', label: 'Specifications' },
  { id: 'features', label: 'Features' },
  { id: 'useCases', label: 'Use Cases' },
  { id: 'applications', label: 'Applications' },
  { id: 'inTheBox', label: "What's in the Box" },
  { id: 'compatibility', label: 'Compatibility' },
];

function getApplicationRoute(app) {
  const routes = {
    'Agriculture drones': '/agriculture',
    'Surveillance drones': '/defence',
    'FPV drones': '/products?category=fpv',
    'Defence and military drones': '/defence',
    'Underwater drones': '/products?category=commercial',
    'Robotics': '/products?category=commercial',
    'Training institutes and government projects': '/about',
  };
  return routes[app] || '/products';
}

function getApplicationIcon(app) {
  const icons = {
    'Agriculture drones': '🚜',
    'Surveillance drones': '🛰️',
    'FPV drones': '🏁',
    'Defence and military drones': '🛡️',
    'Underwater drones': '🌊',
    'Robotics': '🤖',
    'Training institutes and government projects': '🎓',
  };
  return icons[app] || '🔧';
}

export default function ShowcasePage() {
  const { id } = useParams();
  const product = getProduct(id);
  const productDescription = product
    ? product.description || product.tagline || `${product.name} product details`
    : '';
  useDocumentTitle(product ? product.name : 'Product Not Found', productDescription || undefined);

  if (!product) {
    return (
      <main className="min-h-screen bg-[#050b14] px-5 pb-20 pt-28 text-[#f1f5f9]">
        <div className="mx-auto max-w-xl rounded-3xl border border-white/10 bg-[#0b1a2c]/80 p-8 text-center">
          <p className="font-mono text-xs uppercase tracking-[0.2em] text-cyan-400">
            Product unavailable
          </p>
          <h1 className="mt-3 font-display text-2xl font-extrabold text-[#f1f5f9] sm:text-3xl">
            Product Not Found
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-[#AAB7C7]">
            The requested product id is not present in the published catalog.
          </p>
          <Link
            to="/products"
            className="mt-6 inline-flex min-h-11 items-center justify-center rounded-full bg-gradient-to-r from-[#22d3ee] to-[#0ea5e9] px-6 py-2.5 text-xs font-bold uppercase tracking-wider text-[#031018] transition hover:brightness-110"
          >
            Back to catalog
          </Link>
        </div>
      </main>
    );
  }

  if (hasProductViews(product)) {
    return (
      <main className="min-h-screen w-full max-w-full overflow-x-hidden bg-[#050b14] text-[#f1f5f9]">
        <Suspense
          fallback={
            <div className="mx-auto max-w-7xl px-4 pt-28 sm:px-8">
              <div className="mx-auto aspect-square w-full max-w-[640px] animate-pulse rounded-3xl border border-white/10 bg-[#08121f] lg:mx-0" />
            </div>
          }
        >
          <ProductPhotoPage key={product.id} />
        </Suspense>
      </main>
    );
  }

  return <LegacyShowcasePage key={product.id} product={product} />;
}

function LegacyShowcasePage({ product }) {
  const location = useLocation();
  const isEnquiryOnly = Boolean(product.enquiryOnly);
  const hardwareType = product.hardwareType || 'drone';
  const categoryLabel = CATEGORY_LABELS[product.category] || 'Autonomous Hardware';

  const detailTabs = useMemo(
    () =>
      DETAIL_TABS.filter((tab) => {
        if (tab.id === 'useCases') return (product.useCases || []).length > 0;
        if (tab.id === 'applications') return (product.applications || []).length > 0;
        if (tab.id === 'inTheBox') return (product.inTheBox || []).length > 0;
        if (tab.id === 'compatibility') return (product.compatibleWith || []).length > 0;
        return true;
      }),
    [product.useCases, product.applications, product.inTheBox, product.compatibleWith]
  );

  const [specTab, setSpecTab] = useState('specs');
  const [copied, setCopied] = useState(false);
  // Media tab next to the photo gallery: PHOTO stays the default; the real-time
  // 3D viewer exists only on the ZIPI Controller product page.
  const [mediaMode, setMediaMode] = useState('photo');
  const supports3DViewer = ENABLE_PRIMITIVE_3D && product.id === 'zipi-controller';

  useEffect(() => {
    window.scrollTo(0, 0);
    setSpecTab('specs');
    setCopied(false);
  }, [product.id]);

  const sharedLayoutId = location.state?.sharedLayoutId || `product-media-${product.id}`;
  const activeColorObj = product?.colors?.[0];
  const groupedSpecs = useMemo(() => getGroupedSpecs(product.specs), [product.specs]);
  const compatibleProducts = useMemo(
    () => (product.compatibleWith || []).map(getProduct).filter(Boolean),
    [product.compatibleWith]
  );

  const relatedProducts = useMemo(
    () => PRODUCTS.filter((p) => p.id !== product.id).slice(0, 4),
    [product.id]
  );

  const handleShare = () => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    }
  };

  return (
    <main className="min-h-screen bg-[#050b14] text-[#f1f5f9] pt-24 pb-24 md:pb-16">
      <div className="mx-auto max-w-7xl px-4 sm:px-8">
        {/* BREADCRUMBS */}
        <nav className="flex items-center gap-2 text-xs font-mono text-[#AAB7C7] mb-8 overflow-x-auto whitespace-nowrap pb-2">
          <Link to="/" className="hover:text-[#00C8FF] transition">
            HOME
          </Link>
          <ChevronRight className="h-3 w-3 text-white/30" />
          <Link to="/products" className="hover:text-[#00C8FF] transition">
            PRODUCTS
          </Link>
          <ChevronRight className="h-3 w-3 text-white/30" />
          <Link
            to={`/products?category=${hardwareType === 'drone' ? 'uav-drones' : hardwareType === 'controller' ? 'controllers' : hardwareType}`}
            className="hover:text-[#00C8FF] transition uppercase"
          >
            {categoryLabel}
          </Link>
          <ChevronRight className="h-3 w-3 text-white/30" />
          <span className="text-[#00C8FF] font-bold truncate max-w-[220px]">{product.name}</span>
        </nav>

        {/* PRODUCT HERO GRID: GALLERY + ENQUIRY PANEL */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
          <div className="lg:col-span-7 flex flex-col gap-4">
            <div className="flex items-center justify-between gap-3 border-b border-[#101B2A] pb-3">
              <span className="min-w-0 truncate text-xs font-mono uppercase tracking-widest text-[#AAB7C7]">
                {mediaMode === '3d' ? 'REAL-TIME 3D VIEW' : 'GALLERY, ZOOM & HOTSPOTS'}
              </span>
              {supports3DViewer && (
                <div
                  role="tablist"
                  aria-label="Gallery media mode"
                  className="flex shrink-0 items-center gap-2"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={mediaMode === 'photo'}
                    onClick={() => setMediaMode('photo')}
                    className={`zipi-press rounded-full border px-3 py-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.18em] transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300 ${
                      mediaMode === 'photo'
                        ? 'border-[#00C8E8] bg-[#00C8E8]/15 text-[#00C8E8]'
                        : 'border-white/10 bg-white/[0.04] text-[#AAB7C7] hover:border-cyan-400/50 hover:text-white'
                    }`}
                  >
                    Photo
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={mediaMode === '3d'}
                    onClick={() => setMediaMode('3d')}
                    className={`zipi-press rounded-full border px-3 py-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.18em] transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300 ${
                      mediaMode === '3d'
                        ? 'border-[#00C8E8] bg-[#00C8E8]/15 text-[#00C8E8]'
                        : 'border-white/10 bg-white/[0.04] text-[#AAB7C7] hover:border-cyan-400/50 hover:text-white'
                    }`}
                  >
                    3D View
                  </button>
                </div>
              )}
            </div>

            {mediaMode === '3d' && supports3DViewer ? (
              <Suspense
                fallback={
                  <div
                    aria-hidden="true"
                    className="h-[60dvh] max-h-[620px] min-h-[300px] w-full animate-pulse rounded-3xl border border-[#101B2A] bg-[#07111F]"
                  />
                }
              >
                <ControllerViewer3D product={product} />
              </Suspense>
            ) : (
              <motion.div layoutId={sharedLayoutId} className="relative">
                <ProductGallery
                  product={product}
                  activeColorHex={activeColorObj?.hex}
                  className="shadow-2xl"
                />
              </motion.div>
            )}
          </div>

          <div className="lg:col-span-5 lg:sticky lg:top-24 flex flex-col gap-6 rounded-3xl border border-white/10 bg-[#0b1a2c]/85 p-6 sm:p-8 backdrop-blur-xl shadow-2xl">
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                <div className="flex items-center gap-2">
                  {getCardBadge(product) && (
                    <span className="rounded-full border border-[#00C8FF]/40 bg-[#00C8FF]/10 px-3 py-1 text-[10px] font-mono font-bold uppercase tracking-wider text-[#00C8FF]">
                      {getCardBadge(product)}
                    </span>
                  )}
                  <span className="rounded-full border border-white/10 bg-white/5 px-2.5 py-1 text-[10px] font-mono uppercase text-[#AAB7C7]">
                    {categoryLabel}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={handleShare}
                  className="rounded-full p-2 text-[#AAB7C7] hover:bg-white/10 hover:text-white transition"
                  title="Share system"
                  aria-label="Share system link"
                >
                  {copied ? <Check className="h-4 w-4" /> : <Share2 className="h-4 w-4" />}
                </button>
              </div>

              <h1 className="font-display text-2xl sm:text-4xl font-extrabold tracking-tight text-[#F5F8FC]">
                {product.name}
              </h1>

              <p className="mt-4 text-sm sm:text-base text-[#AAB7C7] leading-relaxed">
                {product.tagline || product.description}
              </p>
            </div>

            {/* Price / Procurement */}
            <div className="border-y border-[#101B2A] py-5">
              <span className="text-[10px] font-mono uppercase tracking-widest text-[#AAB7C7] block">
                PRICE // PROCUREMENT
              </span>
              <div className="flex items-baseline gap-3 mt-1">
                <span className="font-display text-3xl sm:text-4xl font-black text-[#F5F8FC]">
                  {formatPrice(product.price, product.currency)}
                </span>
                {product.originalPrice && (
                  <span className="font-mono text-sm text-[#AAB7C7] line-through">
                    {formatPrice(product.originalPrice, product.currency)}
                  </span>
                )}
              </div>
              {isEnquiryOnly && (
                <p className="mt-2 font-mono text-[10px] uppercase tracking-wider text-slate-500">
                  Enquiry only — final pricing and configuration confirmed on request.
                </p>
              )}
            </div>

            {/* Enquiry Actions */}
            <div className="space-y-3 pt-2">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <Link
                  to={`/contact?type=order&product=${encodeURIComponent(product.id)}`}
                  className="flex h-12 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#22d3ee] to-[#0ea5e9] px-5 text-xs font-black uppercase tracking-wider text-[#031018] shadow-[0_0_24px_rgba(34,211,238,0.4)] transition hover:brightness-110 sm:text-sm"
                >
                  <FileText className="h-4 w-4" />
                  <span>Send Enquiry</span>
                </Link>
                <Link
                  to={`/contact?type=order&product=${encodeURIComponent(product.id)}&topic=${encodeURIComponent(`Request quote for ${product.name}`)}`}
                  className="flex h-12 items-center justify-center gap-2 rounded-xl border border-cyan-400/50 bg-cyan-400/10 px-5 text-xs font-bold uppercase tracking-wider text-cyan-300 transition hover:bg-cyan-400 hover:text-[#080F1B] sm:text-sm"
                >
                  <FileText className="h-4 w-4" />
                  <span>Request Quote</span>
                </Link>
              </div>
            </div>

            {product.highlights && product.highlights.length > 0 && (
              <div className="border-t border-[#101B2A] pt-4">
                <span className="text-[10px] font-mono uppercase tracking-widest text-[#00C8FF] block mb-2">
                  KEY CAPABILITIES
                </span>
                <ul className="space-y-1.5">
                  {product.highlights.map((h, i) => (
                    <li key={i} className="flex items-start gap-2 text-xs text-[#AAB7C7]">
                      <CheckCircle2 className="h-3.5 w-3.5 text-[#00C8FF] flex-shrink-0 mt-0.5" />
                      <span>{h}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {isEnquiryOnly && (product.features || []).length > 0 && (
              <div className="border-t border-white/10 pt-4">
                <span className="text-[10px] font-mono uppercase tracking-widest text-[#00C8FF] block mb-3">
                  VISIBLE PARTS
                </span>
                <div className="flex flex-wrap gap-2">
                  {(product.features || []).map((feature, index) => {
                    const title = typeof feature === 'string' ? feature : feature.title;
                    return (
                      <span
                        key={`${title}-${index}`}
                        className="inline-flex items-center gap-1.5 rounded-full border border-[#00C8E8]/40 bg-[#080F1B]/90 px-2.5 py-0.5 text-[9px] font-mono uppercase tracking-wider text-[#00C8E8]"
                      >
                        {title}
                      </span>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* PRODUCT DETAILS TABS */}
        <section className="mt-20 border-t border-white/10 pt-12">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-6">
            <div>
              <div className="flex items-center gap-2 font-mono text-xs font-bold uppercase tracking-widest text-cyan-400">
                <span className="h-1.5 w-1.5 rounded-full bg-cyan-400 animate-pulse" />
                <span>ENGINEERING DATASHEET &amp; FLEET DOSSIER</span>
              </div>
              <h2 className="mt-2 font-display text-2xl sm:text-4xl font-extrabold text-[#f1f5f9]">
                System Intelligence &amp; Parameters
              </h2>
            </div>
          </div>

          <div
            role="tablist"
            aria-label="Product details tabs"
            className="no-scrollbar flex min-w-0 w-full max-w-full snap-x snap-mandatory items-center gap-5 overflow-x-auto border-b border-white/10 mb-8 scroll-px-4"
          >
            {detailTabs.map((t) => {
              const active = specTab === t.id;
              return (
                <button
                  type="button"
                  role="tab"
                  aria-selected={active}
                  key={t.id}
                  onClick={() => setSpecTab(t.id)}
                  className={`relative shrink-0 snap-start pb-3 text-xs sm:text-sm font-semibold whitespace-nowrap transition-colors ${
                    active ? 'text-[#f1f5f9]' : 'text-[#94a3b8] hover:text-[#f1f5f9]'
                  }`}
                >
                  {t.label}
                  {active && (
                    <motion.span
                      layoutId="showcase-spec-tab"
                      transition={{ type: 'spring', stiffness: 420, damping: 30 }}
                      className="absolute inset-x-0 bottom-0 h-0.5 rounded-full bg-gradient-to-r from-[#22d3ee] to-[#0ea5e9]"
                    />
                  )}
                </button>
              );
            })}
          </div>

          {specTab === 'overview' && (
            <Reveal className="grid gap-6 md:grid-cols-12 rounded-3xl border border-white/10 bg-[#0b1a2c]/70 p-6 sm:p-8">
              <div className="md:col-span-7 space-y-4">
                <p className="text-xs font-mono uppercase tracking-widest text-cyan-400">SYSTEM BRIEF</p>
                <p className="text-base text-[#f1f5f9] leading-relaxed">{product.description}</p>
                <p className="text-xs text-[#94a3b8] leading-relaxed">
                  {isEnquiryOnly
                    ? 'Only details visible in the product photos are listed. Remaining specifications are to be confirmed.'
                    : 'Configured by ZIPI Drones & Controls for non-weaponized ISR observation, precision agriculture, and industrial workflows.'}
                </p>
              </div>
              <div className="md:col-span-5">
                {shouldRequestSpecSheet(product.specs) ? (
                  <RequestSpecSheetCard product={product} />
                ) : (
                  <div className="grid grid-cols-2 gap-3">
                    {Object.entries(product.specs || {})
                      .slice(0, 4)
                      .map(([k, v]) => (
                        <div key={k} className="rounded-2xl border border-white/10 bg-[#08121f] p-3.5">
                          <span className="block font-mono text-[10px] uppercase tracking-wider text-[#94a3b8]">
                            {k.replace(/([A-Z])/g, ' $1')}
                          </span>
                          <span className="mt-1 block font-display text-sm font-bold text-[#f1f5f9]">
                            {String(v)}
                          </span>
                        </div>
                      ))}
                  </div>
                )}
              </div>
            </Reveal>
          )}

          {specTab === 'specs' && (
            <div className="space-y-6">
              {shouldRequestSpecSheet(product.specs) ? (
                <RequestSpecSheetCard product={product} className="max-w-xl" />
              ) : (
                groupedSpecs.map((section) => (
                  <div
                    key={section.group}
                    className="overflow-hidden rounded-3xl border border-white/10 bg-[#0b1a2c]/60"
                  >
                    <div className="border-b border-white/10 bg-[#08121f] px-5 py-3 flex items-center justify-between">
                      <h3 className="font-mono text-xs font-bold uppercase tracking-widest text-[#00C8E8]">
                        {section.group}
                      </h3>
                      <span className="font-mono text-[10px] text-[#AAB7C6]">
                        {section.rows.length} {section.rows.length === 1 ? 'parameter' : 'parameters'}
                      </span>
                    </div>
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs sm:text-sm">
                        <tbody className="divide-y divide-white/5">
                          {section.rows.map((row) => (
                            <tr key={row.key} className="hover:bg-white/[0.02]">
                              <td className="py-3.5 px-5 font-medium text-[#F5F8FC] w-2/5">{row.label}</td>
                              <td className="py-3.5 px-4 font-mono text-[11px] text-[#AAB7C6] w-1/5">
                                {row.unit}
                              </td>
                              <td className="py-3.5 px-5 font-mono font-bold text-[#00C8E8] w-2/5">
                                {row.value}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {specTab === 'features' && (
            <div className="grid gap-4 md:grid-cols-2">
              {(product.features || []).map((feat, i) => {
                const title = typeof feat === 'string' ? feat : feat.title;
                const detail = typeof feat === 'string' ? null : feat.detail;
                return (
                  <div
                    key={i}
                    className="flex items-start gap-3.5 rounded-2xl border border-white/10 bg-[#0b1a2c]/70 p-5"
                  >
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#00C8E8]/35 bg-[#00C8E8]/10 text-[#00C8E8]">
                      <CheckCircle2 className="h-4 w-4" />
                    </div>
                    <div>
                      <h3 className="font-display text-sm sm:text-base font-bold text-[#F5F8FC]">
                        {title}
                      </h3>
                      {detail && (
                        <p className="mt-1 text-xs text-[#AAB7C6] leading-relaxed">{detail}</p>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {specTab === 'useCases' && (
            <div className="grid gap-4 md:grid-cols-3">
              {(product.useCases || []).map((uc, i) => (
                <div
                  key={i}
                  className="flex flex-col justify-between rounded-2xl border border-white/10 bg-[#0b1a2c]/70 p-5"
                >
                  <div className="flex items-center gap-2 font-mono text-[10px] font-bold uppercase tracking-widest text-[#55A8FF]">
                    <Compass className="h-4 w-4" />
                    <span>Mission Profile 0{i + 1}</span>
                  </div>
                  <p className="mt-3 text-sm text-[#F5F8FC] leading-relaxed">{uc}</p>
                </div>
              ))}
            </div>
          )}

          {specTab === 'applications' && (
            <div className="space-y-4">
              <p className="text-sm text-[#AAB7C6]">
                {product.name} is designed for precise command and telemetry across these mission domains:
              </p>
              <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
                {(product.applications || []).map((app, i) => (
                  <Link
                    key={i}
                    to={getApplicationRoute(app)}
                    className="group flex flex-col items-center justify-center rounded-2xl border border-white/10 bg-[#0b1a2c]/70 p-5 text-center transition hover:border-[#00C8E8] hover:bg-white/[0.02]"
                  >
                    <div className="w-12 h-12 rounded-xl bg-cyan-500/20 flex items-center justify-center mb-3 group-hover:bg-cyan-500/30 transition-colors">
                      <span className="text-cyan-400 font-mono text-xs">{getApplicationIcon(app)}</span>
                    </div>
                    <span className="font-medium text-sm text-white group-hover:text-cyan-300 transition-colors">
                      {app}
                    </span>
                  </Link>
                ))}
              </div>
            </div>
          )}

          {specTab === 'inTheBox' && (
            <div className="rounded-3xl border border-white/10 bg-[#0b1a2c]/70 p-6 sm:p-8">
              <div className="flex items-center gap-2 font-mono text-xs font-bold uppercase tracking-widest text-[#00C8E8] mb-5">
                <Package className="h-4 w-4" />
                <span>Standard Package Contents</span>
              </div>
              <ul className="grid gap-3 sm:grid-cols-2">
                {(product.inTheBox || []).map((item, i) => (
                  <li
                    key={i}
                    className="flex items-center gap-3 rounded-2xl border border-white/10 bg-[#08121f] px-4 py-3 text-sm text-[#F5F8FC]"
                  >
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#00C8E8]/15 font-mono text-[11px] font-bold text-[#00C8E8]">
                      {i + 1}
                    </span>
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {specTab === 'compatibility' && (
            <div className="space-y-4">
              <div className="flex items-center gap-2 font-mono text-xs uppercase tracking-widest text-[#AAB7C6]">
                <Link2 className="h-4 w-4 text-[#00C8E8]" />
                <span>Paired Controllers, Ground Stations &amp; Avionics</span>
              </div>
              {compatibleProducts.length === 0 ? (
                <p className="text-sm text-[#AAB7C6]">
                  Compatible items are confirmed on enquiry.
                </p>
              ) : (
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {compatibleProducts.map((cp) => (
                    <Link
                      key={cp.id}
                      to={`/product/${cp.id}`}
                      className="group flex items-center gap-4 rounded-2xl border border-white/10 bg-[#0b1a2c]/70 p-4 transition hover:border-[#00C8E8]"
                    >
                      <img
                        src={cp.image}
                        alt={cp.name}
                        loading="lazy"
                        className="h-16 w-16 shrink-0 rounded-xl bg-[#050b14] object-contain p-1.5 border border-white/10"
                      />
                      <div className="min-w-0">
                        <span className="block font-mono text-[10px] uppercase tracking-wider text-[#00C8E8]">
                          {CATEGORY_LABELS[cp.category] || cp.hardwareType}
                        </span>
                        <h3 className="truncate font-display text-sm font-bold text-[#F5F8FC] group-hover:text-[#00C8E8]">
                          {cp.name}
                        </h3>
                        <span className="font-mono text-xs text-[#AAB7C6]">
                          {formatPrice(cp.price, cp.currency)}
                        </span>
                      </div>
                    </Link>
                  ))}
                </div>
              )}
            </div>
          )}
        </section>

        {/* CONTROLLER HOTSPOT INSPECTOR */}
        {hardwareType === 'controller' && (
          <section id="controller-inspector" className="mt-20 border-t border-white/10 pt-12">
            <ControllerInspector controller={product} />
          </section>
        )}

        {/* RELATED VISIBLE PRODUCTS */}
        {relatedProducts.length > 0 && (
          <Reveal as="section" className="mt-20 border-t border-white/10 pt-12">
            <div className="flex items-center justify-between mb-8">
              <div>
                <span className="text-xs font-mono font-bold uppercase tracking-widest text-cyan-400">
                  FREQUENTLY PAIRED
                </span>
                <h3 className="mt-2 font-display text-2xl sm:text-3xl font-extrabold text-[#f1f5f9]">
                  Complementary Autonomous Hardware
                </h3>
              </div>
              <Link
                to="/products"
                className="hidden sm:inline-flex items-center gap-1.5 text-xs font-mono uppercase text-cyan-400 hover:underline"
              >
                <span>View Full Catalogue</span>
              </Link>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {relatedProducts.map((p, idx) => (
                <ProductCard key={p.id} product={p} index={idx} layoutScope="related" />
              ))}
            </div>
          </Reveal>
        )}
      </div>

      {/* Mobile Sticky Enquiry Bar */}
      <div className="md:hidden fixed inset-x-0 bottom-0 z-40 border-t border-white/15 bg-[#050b14]/95 px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur-xl">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[10px] font-mono uppercase text-[#94a3b8] truncate max-w-[140px]">
              {product.name}
            </p>
            <p className="font-display text-base font-bold text-[#f1f5f9]">
              {formatPrice(product.price, product.currency)}
            </p>
          </div>
          <Link
            to={`/contact?type=order&product=${encodeURIComponent(product.id)}`}
            className="shrink-0 rounded-full bg-gradient-to-r from-[#22d3ee] to-[#0ea5e9] px-5 py-2.5 text-xs font-bold uppercase tracking-wider text-[#031018]"
          >
            Send Enquiry
          </Link>
        </div>
      </div>

      <div className="mt-24">
        <Footer />
      </div>
    </main>
  );
}
