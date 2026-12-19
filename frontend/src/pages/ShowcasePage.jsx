import { useState, useEffect, useMemo, Suspense, lazy } from 'react';
import { useParams, useNavigate, useLocation, Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Shield,
  FileText,
  ShoppingBag,
  Zap,
  Heart,
  ChevronRight,
  Share2,
  CheckCircle2,
  Sparkles,
  Rotate3d,
  Images,
  ArrowRight,
  Check,
  Truck,
  Package,
  Compass,
  Link2,
  Star,
  Cpu,
  Scale,
} from 'lucide-react';
import { PRODUCTS, getProduct, CATEGORY_LABELS } from '@/data/products';
import { formatPrice } from '@/lib/format';
import { getGroupedSpecs } from '@/lib/productMeta';
import { useShop } from '@/hooks/useShop';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { Reveal } from '@/components/motion';
import StarRating from '@/components/product/StarRating';
import Interactive3DViewer from '@/components/product/Interactive3DViewer';
import ProductGallery from '@/components/product/ProductGallery';
import ControllerInspector from '@/components/product/ControllerInspector';
import QuantityStepper from '@/components/contact/QuantityStepper';
import QuoteModal from '@/components/common/QuoteModal';
// Lazy imports to avoid "dynamic import will not move module" warnings
const CinematicShowcase = lazy(() => import('@/components/showcase/CinematicShowcase'));
const SpecsCounter = lazy(() => import('@/components/showcase/effects/SpecsCounter'));
import ProductCard from '@/components/product/ProductCard';
import Footer from '@/components/layout/Footer';

const DETAIL_TABS = [
  { id: 'overview', label: 'Overview' },
  { id: 'specs', label: 'Specifications' },
  { id: 'features', label: 'Features' },
  { id: 'useCases', label: 'Use Cases' },
  { id: 'applications', label: 'Applications' },
  { id: 'inTheBox', label: "What's in the Box" },
  { id: 'compatibility', label: 'Compatibility' },
  { id: 'reviews', label: 'Reviews' },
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
  const navigate = useNavigate();
  const location = useLocation();
  const { addToCart, wishlist, toggleWishlist, compare, toggleCompare, notify } = useShop();

  const product = getProduct(id || 'recon-raven') || PRODUCTS[0];
  useDocumentTitle(product.name);

  const isDrone = !product.hardwareType || product.hardwareType === 'drone';
  const [activeTab, setActiveTab] = useState(isDrone ? '3d' : 'gallery'); // '3d' | 'gallery'
  const [specTab, setSpecTab] = useState('specs');
  const [selectedColor, setSelectedColor] = useState(product?.colors?.[0]?.name || 'Standard');
  const [quantity, setQuantity] = useState(1);
  const [quoteModalOpen, setQuoteModalOpen] = useState(false);
  const [cinematicModalOpen, setCinematicModalOpen] = useState(false);

  // Sync color and default viewer tab when product changes
  useEffect(() => {
    if (product?.colors && product.colors.length > 0) {
      setSelectedColor(product.colors[0].name);
    }
    setActiveTab(!product.hardwareType || product.hardwareType === 'drone' ? '3d' : 'gallery');
    setQuantity(1);
    window.scrollTo(0, 0);
  }, [product?.id, product?.colors, product?.hardwareType]);

  const isSaved = wishlist.includes(product.id);
  const isCompared = compare?.includes(product.id);
  const activeColorObj = product?.colors?.find((c) => c.name === selectedColor) || product?.colors?.[0];
  const sharedLayoutId = location.state?.sharedLayoutId || `product-media-${product.id}`;

  const groupedSpecs = useMemo(() => getGroupedSpecs(product.specs), [product.specs]);
  const compatibleProducts = useMemo(
    () => (product.compatibleWith || []).map(getProduct).filter(Boolean),
    [product.compatibleWith]
  );

  const handleAddToCart = () => {
    addToCart(product.id, selectedColor, quantity);
    notify(`Added ${quantity}x ${product.name} to cart.`, 'success');
  };

  const handleBuyNow = () => {
    addToCart(product.id, selectedColor, quantity);
    navigate('/checkout');
  };

  const handleShare = () => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(window.location.href);
      notify('Link copied to clipboard.', 'info');
    }
  };

  const hardwareType = product.hardwareType || 'drone';
  const categoryLabel = CATEGORY_LABELS[product.category] || 'Autonomous Hardware';

  const relatedProducts = PRODUCTS.filter(
    (p) => p.id !== product.id && (p.hardwareType === hardwareType || p.category === product.category)
  ).slice(0, 4);

  return (
    <main className="min-h-screen bg-[#050b14] text-[#f1f5f9] pt-24 pb-24 md:pb-16">
      <div className="mx-auto max-w-7xl px-4 sm:px-8">
        {/* 1. BREADCRUMBS */}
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
            to={`/products?category=${product.hardwareType === 'drone' ? 'uav-drones' : product.hardwareType}`}
            className="hover:text-[#00C8FF] transition uppercase"
          >
            {categoryLabel}
          </Link>
          <ChevronRight className="h-3 w-3 text-white/30" />
          <span className="text-[#00C8FF] font-bold truncate max-w-[220px]">{product.name}</span>
        </nav>

        {/* 2. PRODUCT HERO GRID: 3D VIEWER / GALLERY + PROCUREMENT PANEL */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
          {/* LEFT COLUMN (7 cols) */}
          <div className="lg:col-span-7 flex flex-col gap-4">
            <div className="flex items-center justify-between border-b border-[#101B2A] pb-3">
              <div className="inline-flex rounded-xl bg-[#101B2A] p-1 border border-white/5">
                {isDrone && (
                  <button
                    type="button"
                    onClick={() => setActiveTab('3d')}
                    className={`flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-bold tracking-wide transition-all ${
                      activeTab === '3d'
                        ? 'bg-[#00C8E8] text-[#080F1B] shadow-[0_0_18px_rgba(0,200,232,0.6)] font-bold'
                        : 'text-[#AAB7C6] hover:text-[#F5F8FC]'
                    }`}
                  >
                    <Rotate3d className="h-4 w-4" />
                    <span>360° VIEW</span>
                    <span className="rounded bg-black/25 px-1.5 py-0.5 text-[9px] uppercase font-mono tracking-wider">
                      Interactive
                    </span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setActiveTab('gallery')}
                  className={`flex items-center gap-2 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
                    activeTab === 'gallery'
                      ? 'bg-[#00C8FF] text-[#07111F] shadow-[0_0_15px_rgba(0,200,255,0.5)] font-bold'
                      : 'text-[#AAB7C7] hover:text-[#F5F8FC]'
                  }`}
                >
                  <Images className="h-4 w-4" />
                  <span>Gallery, Zoom &amp; Hotspots</span>
                </button>
              </div>

              <button
                type="button"
                onClick={() => setCinematicModalOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#00C8FF]/30 bg-[#101B2A]/60 px-3 py-1.5 text-xs font-mono text-[#00C8FF] hover:bg-[#101B2A] hover:border-[#00C8FF] transition"
                title="Launch Full Cinematic Experience"
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Cinematic Mode</span>
              </button>
            </div>

            {/* Shared-element target for smooth product card -> detail transition */}
            <motion.div layoutId={sharedLayoutId} className="relative">
              {activeTab === '3d' && isDrone ? (
                <Interactive3DViewer product={product} className="shadow-2xl" />
              ) : (
                <ProductGallery
                  product={product}
                  activeColorHex={activeColorObj?.hex}
                  className="shadow-2xl"
                />
              )}
            </motion.div>

            {/* Quick Assurance Bar */}
            <div className="grid grid-cols-3 gap-3 rounded-2xl border border-[#101B2A] bg-[#101B2A]/40 p-4 text-center mt-2">
              <div className="flex flex-col items-center gap-1">
                <Truck className="h-4 w-4 text-[#00C8FF]" />
                <span className="text-[11px] font-bold text-[#F5F8FC]">Global Dispatch</span>
                <span className="text-[9px] text-[#AAB7C7]">Insured Freight Logistics</span>
              </div>
              <div className="flex flex-col items-center gap-1 border-x border-white/5">
                <Shield className="h-4 w-4 text-[#55A8FF]" />
                <span className="text-[11px] font-bold text-[#F5F8FC]">Non-Weaponized ISR</span>
                <span className="text-[9px] text-[#AAB7C7]">Civil &amp; Observation Spec</span>
              </div>
              <div className="flex flex-col items-center gap-1">
                <Cpu className="h-4 w-4 text-[#34D399]" />
                <span className="text-[11px] font-bold text-[#F5F8FC]">Fleet Telemetry</span>
                <span className="text-[9px] text-[#AAB7C7]">24/7 Operator Support</span>
              </div>
            </div>
          </div>

          {/* RIGHT COLUMN (5 cols): STICKY PROCUREMENT CARD */}
          <div className="lg:col-span-5 lg:sticky lg:top-24 flex flex-col gap-6 rounded-3xl border border-white/10 bg-[#0b1a2c]/85 p-6 sm:p-8 backdrop-blur-xl shadow-2xl">
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                <div className="flex items-center gap-2">
                  {product.badge && (
                    <span className="rounded-full border border-[#00C8FF]/40 bg-[#00C8FF]/10 px-3 py-1 text-[10px] font-mono font-bold uppercase tracking-wider text-[#00C8FF]">
                      {product.badge}
                    </span>
                  )}
                  <span className="rounded-full border border-white/10 bg-white/5 px-2.5 py-1 text-[10px] font-mono uppercase text-[#AAB7C7]">
                    {categoryLabel}
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => toggleCompare(product.id)}
                    aria-pressed={isCompared}
                    className={`rounded-full p-2 border transition ${
                      isCompared
                        ? 'border-cyan-400/60 bg-cyan-400/20 text-cyan-300'
                        : 'border-transparent text-[#AAB7C7] hover:bg-white/10 hover:text-white'
                    }`}
                    title={isCompared ? 'Remove from compare' : 'Add to compare (max 3)'}
                    aria-label={isCompared ? 'Remove from compare' : 'Add to compare'}
                  >
                    <Scale className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={handleShare}
                    className="rounded-full p-2 text-[#AAB7C7] hover:bg-white/10 hover:text-white transition"
                    title="Share system"
                    aria-label="Share system link"
                  >
                    <Share2 className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <h1 className="font-display text-2xl sm:text-4xl font-extrabold tracking-tight text-[#F5F8FC]">
                {product.name}
              </h1>

              <div className="mt-2.5 flex items-center gap-3">
                <StarRating rating={product.rating} count={product.reviewCount} size={14} />
                <span className="text-xs font-mono text-[#AAB7C7]">
                  ({product.reviewCount} Operator Reviews)
                </span>
              </div>

              <p className="mt-4 text-sm sm:text-base text-[#AAB7C7] leading-relaxed">
                {product.tagline || product.description}
              </p>
            </div>

            {/* Price & Stock / Lead-Time Status */}
            <div className="border-y border-[#101B2A] py-5">
              <div className="flex items-baseline justify-between gap-3">
                <div>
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
                </div>

                <div className="text-right">
                  <div className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/40 bg-emerald-500/10 px-3 py-1 font-mono text-[10px] font-bold text-emerald-300">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
                    {product.stockStatus || 'IN STOCK'}
                  </div>
                  <span className="block font-mono text-[9px] text-[#AAB7C7] mt-1">
                    {product.isQuoteRequired ? 'Lead time confirmed on RFP' : 'Standard fulfillment ready'}
                  </span>
                </div>
              </div>
            </div>

            {/* Color / Finish Swatches */}
            {product.colors && product.colors.length > 0 && (
              <div>
                <label className="text-xs font-mono uppercase tracking-wider text-[#AAB7C7] block mb-2">
                  Tactical Finish: <span className="text-[#F5F8FC] font-bold">{selectedColor}</span>
                </label>
                <div className="flex items-center gap-3">
                  {product.colors.map((c) => {
                    const active = selectedColor === c.name;
                    return (
                      <button
                        type="button"
                        key={c.name}
                        onClick={() => setSelectedColor(c.name)}
                        className="relative flex h-9 w-9 items-center justify-center rounded-full border border-white/25 transition hover:border-white/50"
                        style={{ backgroundColor: c.hex }}
                        title={c.name}
                        aria-label={`Select finish ${c.name}`}
                        aria-pressed={active}
                      >
                        {active && (
                          <motion.span
                            layoutId="showcase-color-ring"
                            transition={{ type: 'spring', stiffness: 450, damping: 28 }}
                            className="absolute -inset-1 rounded-full border-2 border-[#22d3ee] shadow-[0_0_12px_rgba(34,211,238,0.55)]"
                          />
                        )}
                        {active && <Check className="relative z-10 h-4 w-4 text-white drop-shadow-md" />}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Quantity Stepper & Actions */}
            <div className="space-y-3 pt-2">
              <div className="flex items-center gap-3">
                <QuantityStepper value={quantity} onChange={setQuantity} min={1} max={99} />

                <motion.button
                  type="button"
                  whileTap={{ scale: 0.96 }}
                  onClick={handleAddToCart}
                  className="flex-1 flex h-12 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#22d3ee] to-[#0ea5e9] px-6 text-xs sm:text-sm font-black uppercase tracking-wider text-[#031018] shadow-[0_0_24px_rgba(34,211,238,0.4)] transition hover:brightness-110"
                >
                  <ShoppingBag className="h-4 w-4 stroke-[2.5]" />
                  <span>Add to Cart</span>
                </motion.button>

                <motion.button
                  type="button"
                  whileTap={{ scale: 0.86 }}
                  onClick={() => toggleWishlist(product.id)}
                  className={`flex h-12 w-12 items-center justify-center rounded-xl border transition-all ${
                    isSaved
                      ? 'border-red-500/50 bg-red-500/20 text-red-400'
                      : 'border-white/15 bg-[#08121f] text-[#94a3b8] hover:text-red-400 hover:border-red-500/40'
                  }`}
                  aria-label="Save to Wishlist"
                  aria-pressed={isSaved}
                >
                  <Heart className={`h-5 w-5 ${isSaved ? 'fill-current' : ''}`} />
                </motion.button>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={handleBuyNow}
                  className="flex min-w-0 flex-1 h-11 items-center justify-center gap-2 rounded-xl bg-[#00C8FF] px-4 text-xs font-bold uppercase tracking-wider text-[#07111F] shadow-[0_0_18px_rgba(0,200,255,0.4)] transition hover:bg-cyan-300"
                >
                  <Zap className="h-3.5 w-3.5 fill-current flex-shrink-0" />
                  <span className="whitespace-nowrap truncate">Buy Now</span>
                </button>

                <button
                  type="button"
                  onClick={() => setQuoteModalOpen(true)}
                  className="flex min-w-0 flex-1 h-11 items-center justify-center gap-2 rounded-xl border border-cyan-400/40 bg-cyan-400/10 px-4 text-xs font-bold uppercase tracking-wider text-cyan-300 hover:bg-cyan-400 hover:text-[#080F1B] transition"
                >
                  <FileText className="h-3.5 w-3.5 flex-shrink-0" />
                  <span className="whitespace-nowrap truncate">Request Quote / RFP</span>
                </button>
              </div>

              <div className="grid grid-cols-2 gap-3 text-center">
                <Link
                  to={`/contact?type=order&product=${product.id}`}
                  className="flex h-10 items-center justify-center rounded-xl border border-cyan-400/35 bg-cyan-400/10 px-3 text-[11px] font-mono font-semibold uppercase tracking-wider text-cyan-300 hover:bg-cyan-400 hover:text-[#07111F] transition"
                >
                  Enquire to Order
                </Link>
                <Link
                  to={`/contact?type=dealer&product=${product.id}`}
                  className="flex h-10 items-center justify-center rounded-xl border border-white/15 bg-white/5 px-3 text-[11px] font-mono font-semibold uppercase tracking-wider text-slate-200 hover:border-cyan-400/50 hover:text-cyan-300 transition"
                >
                  Dealer Inquiry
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
          </div>
        </div>

        {/* 3. RICH 7-TAB TECHNICAL & PRODUCT DETAILS */}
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
            <button
              type="button"
              onClick={() => notify('Downloading product spec summary...', 'info')}
              className="inline-flex items-center gap-2 rounded-xl border border-cyan-400/40 bg-[#0b1a2c] px-4 py-2 text-xs font-mono text-cyan-300 hover:bg-[#22d3ee] hover:text-[#031018] transition"
            >
              <FileText className="h-4 w-4" />
              <span>Export Spec Summary</span>
            </button>
          </div>

          {/* 7 Animated Tabs */}
          <div
            role="tablist"
            aria-label="Product details tabs"
            className="no-scrollbar flex min-w-0 w-full max-w-full snap-x snap-mandatory items-center gap-5 overflow-x-auto border-b border-white/10 mb-8 scroll-px-4"
          >
            {DETAIL_TABS.map((t) => {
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

          {/* TAB 1: OVERVIEW */}
          {specTab === 'overview' && (
            <Reveal className="grid gap-6 md:grid-cols-12 rounded-3xl border border-white/10 bg-[#0b1a2c]/70 p-6 sm:p-8">
              <div className="md:col-span-7 space-y-4">
                <p className="text-xs font-mono uppercase tracking-widest text-cyan-400">SYSTEM BRIEF</p>
                <p className="text-base text-[#f1f5f9] leading-relaxed">{product.description}</p>
                <p className="text-xs text-[#94a3b8] leading-relaxed">
                  Configured by ZIPI Drones &amp; Controls for non-weaponized ISR observation, precision agriculture, and industrial workflows.
                </p>
              </div>
              <div className="md:col-span-5 grid grid-cols-2 gap-3">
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
            </Reveal>
          )}

          {/* TAB 2: SPECIFICATIONS (GROUPED & LABELED WITH UNITS) */}
          {specTab === 'specs' && (
            <div className="space-y-6">
              {/* Animated Numeric Specs Counter - only values that parse as numbers */}
              <Suspense fallback={null}>
                <SpecsCounter specs={product.specs} className="mb-4" />
              </Suspense>
              {groupedSpecs.map((section) => (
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
                            <td className="py-3.5 px-5 font-medium text-[#F5F8FC] w-2/5">
                              {row.label}
                            </td>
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
              ))}
            </div>
          )}

          {/* TAB 3: FEATURES (ICON LIST) */}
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

          {/* TAB 4: USE CASES */}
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

          {/* TAB 5: APPLICATIONS */}
          {specTab === 'applications' && (
            <div className="space-y-4">
              <p className="text-sm text-[#AAB7C6]">
                The Zipi Controller is designed for precise command and telemetry across these mission domains:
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

          {/* TAB 5: WHAT'S IN THE BOX */}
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

          {/* TAB 6: COMPATIBILITY */}
          {specTab === 'compatibility' && (
            <div className="space-y-4">
              <div className="flex items-center gap-2 font-mono text-xs uppercase tracking-widest text-[#AAB7C6]">
                <Link2 className="h-4 w-4 text-[#00C8E8]" />
                <span>Paired Controllers, Ground Stations &amp; Avionics</span>
              </div>
              {compatibleProducts.length === 0 ? (
                <p className="text-sm text-[#AAB7C6]">
                  No paired accessories listed yet for this SKU.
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

          {/* TAB 7: REVIEWS */}
          {specTab === 'reviews' && (
            <div className="rounded-3xl border border-white/10 bg-[#0b1a2c]/70 p-6 sm:p-8">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6">
                <div>
                  <span className="font-mono text-[10px] uppercase tracking-widest text-[#00C8E8]">
                    OPERATOR FEEDBACK SUMMARY
                  </span>
                  <div className="mt-2 flex items-baseline gap-3">
                    <span className="font-display text-4xl sm:text-5xl font-black text-[#F5F8FC]">
                      {product.rating.toFixed(2)}
                    </span>
                    <span className="font-mono text-sm text-[#AAB7C6]">/ 5.00</span>
                  </div>
                  <div className="mt-2 flex items-center gap-2">
                    <StarRating rating={product.rating} count={product.reviewCount} size={15} />
                  </div>
                  <p className="mt-2 text-xs font-mono text-[#AAB7C6]">
                    Based on {product.reviewCount} recorded reviews in catalog data.
                  </p>
                </div>

                <div className="flex items-center gap-3 rounded-2xl border border-white/10 bg-[#08121f] px-5 py-4">
                  <Star className="h-6 w-6 text-[#FBBF24] fill-current shrink-0" />
                  <div className="text-xs text-[#AAB7C6] max-w-xs">
                    Individual operator review entries are pending live backend synchronization. Aggregate rating and review count reflect catalog totals.
                  </div>
                </div>
              </div>
            </div>
          )}
        </section>

        {/* 3B. CONTROLLER HOTSPOT INSPECTOR */}
        {hardwareType === 'controller' && (
          <section id="controller-inspector" className="mt-20 border-t border-white/10 pt-12">
            <ControllerInspector controller={product} />
          </section>
        )}

        {/* 4. RELATED FLEET SYSTEMS */}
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
                <ArrowRight className="h-3.5 w-3.5" />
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

      {/* Mobile Sticky Enquire & Add Bar */}
      <div className="md:hidden fixed inset-x-0 bottom-0 z-40 border-t border-white/15 bg-[#050b14]/95 px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur-xl">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-[10px] font-mono uppercase text-[#94a3b8] truncate max-w-[140px]">
              {product.name}
            </p>
            <p className="font-display text-base font-bold text-[#f1f5f9]">
              {formatPrice(product.price, product.currency)}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setQuoteModalOpen(true)}
              className="rounded-full border border-cyan-400/50 bg-cyan-400/10 px-3.5 py-2 text-xs font-bold uppercase tracking-wider text-cyan-300"
            >
              RFP
            </button>
            <button
              type="button"
              onClick={handleAddToCart}
              className="rounded-full bg-gradient-to-r from-[#22d3ee] to-[#0ea5e9] px-4 py-2 text-xs font-bold uppercase tracking-wider text-[#031018]"
            >
              Add to Cart
            </button>
          </div>
        </div>
      </div>

      <QuoteModal
        product={product}
        open={quoteModalOpen}
        onClose={() => setQuoteModalOpen(false)}
      />

      {cinematicModalOpen && (
        <div className="fixed inset-0 z-[130] bg-black">
          <CinematicShowcase
            productId={product.id}
            onClose={() => setCinematicModalOpen(false)}
          />
        </div>
      )}

      <div className="mt-24">
        <Footer />
      </div>
    </main>
  );
}
