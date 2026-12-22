import { motion } from 'framer-motion';
import {
  ArrowRight,
  Check,
  CheckCircle2,
  FileText,
  Heart,
  Minus,
  Package,
  Plus,
  Rotate3d,
  ShoppingBag,
  X,
} from 'lucide-react';
import { useRef, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { useShop } from '@/hooks/useShop';
import { useFocusTrap } from '@/hooks/useFocusTrap';
import { CATEGORY_LABELS, hasProductViews } from '@/data/products';
import { formatPrice } from '@/lib/format';
import { getCardBadge, getGroupedSpecs, shouldRequestSpecSheet } from '@/lib/productMeta';
import RequestSpecSheetCard from '@/components/product/RequestSpecSheetCard';
import StarRating from './StarRating';
import ProductGallery from './ProductGallery';
import Interactive3DViewer from './Interactive3DViewer';
import QuoteModal from '@/components/common/QuoteModal';

const QUICK_TABS = [
  { id: 'specs', label: 'Specs' },
  { id: 'features', label: 'Features' },
  { id: 'box', label: 'In Box' },
];

export default function QuickViewModal(props) {
  const { product } = props;

  // Products with views open the full-screen reveal (Photo mode first), never an
  // overlay. Pushing keeps the entry behind it, so Back/Close returns there.
  if (hasProductViews(product)) {
    return <Navigate to={`/product/${product.id}?view=front&reveal=1`} state={{ fromCatalog: true }} />;
  }

  return <QuickViewModalLegacy {...props} />;
}

function QuickViewModalLegacy({ product, onClose, onRequestQuote }) {
  const { addToCart, toggleWishlist, wishlist } = useShop();
  const [color, setColor] = useState(product.colors?.[0]?.name || 'Standard');
  const [quantity, setQuantity] = useState(1);
  const [added, setAdded] = useState(false);
  const [viewMode, setViewMode] = useState('gallery'); // 'gallery' | '3d'
  const [activeTab, setActiveTab] = useState('specs');
  const [internalQuoteOpen, setInternalQuoteOpen] = useState(false);

  const modalRef = useRef(null);
  useFocusTrap(true, modalRef, onClose);

  const saved = wishlist.includes(product.id);
  const activeColorObj = product.colors?.find((c) => c.name === color) || product.colors?.[0];
  const isDrone = !product.hardwareType || product.hardwareType === 'drone';
  const isEnquiryOnly = Boolean(product.enquiryOnly);
  const hasRating = typeof product.rating === 'number' && Number.isFinite(product.rating);
  const hasBoxItems = (product.inTheBox || []).length > 0;
  const quickTabs = QUICK_TABS.filter((tab) => tab.id !== 'box' || hasBoxItems);
  const groupedSpecs = getGroupedSpecs(product.specs);

  const handleAdd = () => {
    addToCart(product.id, color, quantity);
    setAdded(true);
    window.setTimeout(() => setAdded(false), 2000);
  };

  const handleRequestQuote = () => {
    if (onRequestQuote) {
      onClose();
      onRequestQuote(product);
    } else {
      setInternalQuoteOpen(true);
    }
  };

  return (
    <div className="fixed inset-0 z-[75] flex items-center justify-center px-[max(1rem,env(safe-area-inset-left))] pr-[max(1rem,env(safe-area-inset-right))] pt-[max(1rem,env(safe-area-inset-top))] pb-[max(1rem,env(safe-area-inset-bottom))]">
      <motion.div
        className="absolute inset-0 bg-black/80 backdrop-blur-md"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={onClose}
      />
      <motion.div
        ref={modalRef}
        role="dialog"
        aria-modal="true"
        aria-label={`Quick view: ${product.name}`}
        initial={{ opacity: 0, y: 24, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 16, scale: 0.97 }}
        transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
        className="relative grid max-h-[92vh] w-full max-w-5xl overflow-y-auto rounded-3xl border border-white/15 bg-[#08121f] text-[#F5F8FC] shadow-[0_0_50px_rgba(0,0,0,0.9)] md:grid-cols-12 outline-none"
      >
        <button
          type="button"
          onClick={onClose}
          className="absolute right-4 top-4 z-40 rounded-full bg-[#101B2B]/90 p-2.5 text-[#AAB7C6] border border-white/10 hover:text-white hover:border-[#00C8E8] transition focus-visible:ring-2 focus-visible:ring-[#00C8E8] outline-none"
          aria-label="Close quick view"
        >
          <X className="h-5 w-5" />
        </button>

        {/* Left Column: Gallery with Hover Zoom + Hotspots / 3D Switcher */}
        <div className="relative flex min-w-0 flex-col justify-between bg-[#050b14]/70 p-5 sm:p-6 md:col-span-6 border-b md:border-b-0 md:border-r border-white/10">
          {isDrone && (
            <div className="mb-3 flex max-w-full flex-wrap items-center justify-between gap-2">
              <div className="inline-flex max-w-full rounded-xl border border-white/10 bg-[#101B2B] p-1">
                <button
                  type="button"
                  onClick={() => setViewMode('gallery')}
                  className={`shrink-0 whitespace-nowrap rounded-lg px-3 py-1 font-mono text-[10px] font-bold uppercase tracking-wider transition ${
                    viewMode === 'gallery'
                      ? 'bg-[#00C8E8] text-[#080F1B]'
                      : 'text-[#AAB7C6] hover:text-white'
                  }`}
                >
                  Gallery &amp; Hotspots
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('3d')}
                  className={`inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-lg px-3 py-1 font-mono text-[10px] font-bold uppercase tracking-wider transition ${
                    viewMode === '3d'
                      ? 'bg-[#00C8E8] text-[#080F1B]'
                      : 'text-[#AAB7C6] hover:text-white'
                  }`}
                >
                  <Rotate3d className="h-3 w-3" />
                  360° 3D
                </button>
              </div>
              <span className="shrink-0 font-mono text-[10px] uppercase tracking-widest text-cyan-400/70">
                SKU: {product.id.toUpperCase()}
              </span>
            </div>
          )}

          {viewMode === '3d' && isDrone ? (
            <Interactive3DViewer product={product} className="min-h-[340px]" />
          ) : (
            <ProductGallery product={product} activeColorHex={activeColorObj?.hex} />
          )}
        </div>

        {/* Right Column: Info, Tabs, Swatches & Procurement Actions */}
        <div className="flex min-w-0 flex-col justify-between p-6 sm:p-7 md:col-span-6">
          <div>
            <div className="flex flex-wrap items-center gap-2 pr-10">
              <span className="rounded-full border border-cyan-500/40 bg-cyan-950/60 px-3 py-0.5 font-mono text-[10px] uppercase tracking-widest text-cyan-300">
                {CATEGORY_LABELS[product.category] || product.category}
              </span>
              {getCardBadge(product) && (
                <span className="rounded-full bg-white/10 px-2.5 py-0.5 text-[10px] font-mono uppercase text-zinc-200">
                  {getCardBadge(product)}
                </span>
              )}
              {!isEnquiryOnly && (
                <span className="rounded-full border border-emerald-500/35 bg-emerald-500/10 px-2.5 py-0.5 font-mono text-[10px] text-emerald-300">
                  {product.stockStatus || (product.isQuoteRequired ? 'RFP / Made to Order' : 'In Stock')}
                </span>
              )}
            </div>

            <h2 className="mt-3 font-display text-2xl sm:text-3xl font-extrabold text-white">
              {product.name}
            </h2>

            {hasRating && !isEnquiryOnly && (
              <div className="mt-2 flex items-center gap-3">
                <StarRating rating={product.rating} count={product.reviewCount} size={13} />
                <span className="text-xs font-mono text-[#AAB7C6]">
                  ({product.reviewCount} verified reviews)
                </span>
              </div>
            )}

            <p className="mt-3 text-sm leading-relaxed text-[#AAB7C6]">{product.description}</p>

            {/* Quick Tabs: Specs | Features | In Box */}
            <div className="mt-5">
              <div className="no-scrollbar flex min-w-0 max-w-full snap-x snap-mandatory items-center gap-4 overflow-x-auto border-b border-white/10 mb-3">
                {quickTabs.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setActiveTab(t.id)}
                    className={`shrink-0 snap-start whitespace-nowrap pb-2 font-mono text-[11px] font-bold uppercase tracking-wider border-b-2 transition ${
                      activeTab === t.id
                        ? 'border-[#00C8E8] text-[#00C8E8]'
                        : 'border-transparent text-[#AAB7C6] hover:text-white'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>

              {activeTab === 'specs' && (
                shouldRequestSpecSheet(product.specs) ? (
                  <RequestSpecSheetCard product={product} />
                ) : (
                  <div className="max-h-48 overflow-y-auto rounded-2xl border border-white/10 bg-white/[0.03] p-3.5 font-mono text-xs space-y-2">
                    {groupedSpecs.flatMap((g) => g.rows).map((row) => (
                      <div
                        key={row.key}
                        className="flex items-start justify-between gap-4 border-b border-white/5 pb-1.5 last:border-b-0 last:pb-0"
                      >
                        <span className="text-[#AAB7C6]">
                          {row.label} <span className="text-[10px] text-slate-500">({row.unit})</span>
                        </span>
                        <strong className="text-right text-white">{row.value}</strong>
                      </div>
                    ))}
                  </div>
                )
              )}

              {activeTab === 'features' && (
                <ul className="max-h-48 overflow-y-auto space-y-2 rounded-2xl border border-white/10 bg-white/[0.03] p-3.5 text-xs text-[#F5F8FC]">
                  {(product.features || []).map((feat, i) => (
                    <li key={i} className="flex items-start gap-2">
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-[#00C8E8] mt-0.5" />
                      <span>{typeof feat === 'string' ? feat : feat.title}</span>
                    </li>
                  ))}
                </ul>
              )}

              {activeTab === 'box' && (
                <ul className="max-h-48 overflow-y-auto space-y-2 rounded-2xl border border-white/10 bg-white/[0.03] p-3.5 text-xs text-[#AAB7C6]">
                  {(product.inTheBox || []).map((item, i) => (
                    <li key={i} className="flex items-start gap-2">
                      <Package className="h-4 w-4 shrink-0 text-[#55A8FF] mt-0.5" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {/* Color Swatches */}
            {!isEnquiryOnly && product.colors?.length > 0 && (
              <div className="mt-4">
                <p className="text-[11px] font-mono uppercase tracking-wider text-[#AAB7C6] mb-2">
                  Finish Variant: <span className="text-white font-bold">{color}</span>
                </p>
                <div className="flex gap-2.5">
                  {product.colors.map((c) => (
                    <button
                      type="button"
                      key={c.name}
                      onClick={() => setColor(c.name)}
                      aria-label={`Select finish ${c.name}`}
                      aria-pressed={color === c.name}
                      className={`h-7 w-7 rounded-full border-2 transition-transform ${
                        color === c.name
                          ? 'border-[#00C8E8] scale-120 shadow-[0_0_12px_rgba(0,200,232,0.55)]'
                          : 'border-white/30 hover:scale-110'
                      }`}
                      style={{ backgroundColor: c.hex }}
                      title={c.name}
                    />
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Pricing & Procurement Actions */}
          <div className="mt-6 pt-5 border-t border-white/10">
            <div className="flex items-baseline justify-between mb-4">
              <div>
                <span className="text-[10px] font-mono uppercase tracking-wider text-[#AAB7C6] block">
                  Unit Price
                </span>
                <span className="font-display text-3xl font-extrabold text-white">
                  {formatPrice(product.price, product.currency)}
                </span>
              </div>

              {!isEnquiryOnly && (
                <div className="flex items-center rounded-full border border-white/15 bg-white/5">
                  <button
                    type="button"
                    onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                    className="p-2 text-zinc-400 hover:text-white"
                    aria-label="Decrease quantity"
                  >
                    <Minus className="h-3.5 w-3.5" />
                  </button>
                  <span className="w-8 text-center text-xs font-mono font-bold text-white">
                    {quantity}
                  </span>
                  <button
                    type="button"
                    onClick={() => setQuantity((q) => Math.min(20, q + 1))}
                    className="p-2 text-zinc-400 hover:text-white"
                    aria-label="Increase quantity"
                  >
                    <Plus className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              {isEnquiryOnly ? (
                <>
                  <Link
                    to={`/contact?type=order&product=${product.id}`}
                    onClick={onClose}
                    className="flex-1 min-w-[150px] flex items-center justify-center gap-2 rounded-xl bg-[#00C8E8] py-3 px-4 text-xs font-extrabold uppercase tracking-wider text-[#080F1B] hover:brightness-110 transition shadow-[0_0_25px_rgba(0,200,232,0.4)]"
                  >
                    <FileText className="h-4 w-4" />
                    <span>Send Enquiry</span>
                  </Link>
                  <button
                    type="button"
                    onClick={handleRequestQuote}
                    className="flex-1 min-w-[150px] flex items-center justify-center gap-2 rounded-xl border border-[#00C8E8]/60 bg-[#00C8E8]/15 py-3 px-4 text-xs font-bold uppercase tracking-wider text-[#00C8E8] hover:bg-[#00C8E8] hover:text-[#080F1B] transition"
                  >
                    <FileText className="h-4 w-4" />
                    <span>Request Quote</span>
                  </button>
                </>
              ) : (
                <>
                  {!product.isQuoteRequired && (
                    <button
                      type="button"
                      onClick={handleAdd}
                      className="flex-1 min-w-[150px] flex items-center justify-center gap-2 rounded-xl bg-[#00C8E8] py-3 px-4 text-xs font-extrabold uppercase tracking-wider text-[#080F1B] hover:brightness-110 transition shadow-[0_0_25px_rgba(0,200,232,0.4)]"
                    >
                      {added ? <Check className="h-4 w-4" /> : <ShoppingBag className="h-4 w-4" />}
                      <span>{added ? 'Added to Cart' : 'Add to Cart'}</span>
                    </button>
                  )}

                  {(product.isQuoteRequired || product.missionTag === 'defence') && (
                    <button
                      type="button"
                      onClick={handleRequestQuote}
                      className="flex-1 min-w-[150px] flex items-center justify-center gap-2 rounded-xl border border-[#00C8E8]/60 bg-[#00C8E8]/15 py-3 px-4 text-xs font-bold uppercase tracking-wider text-[#00C8E8] hover:bg-[#00C8E8] hover:text-[#080F1B] transition"
                    >
                      <FileText className="h-4 w-4" />
                      <span>Request Quote / RFP</span>
                    </button>
                  )}
                </>
              )}

              <button
                type="button"
                onClick={() => toggleWishlist(product.id)}
                className={`rounded-xl border p-3 transition ${
                  saved
                    ? 'border-red-500/50 bg-red-500/20 text-red-400'
                    : 'border-white/15 bg-white/5 text-zinc-400 hover:text-white hover:border-white/30'
                }`}
                aria-label={saved ? 'Remove from Wishlist' : 'Save to Wishlist'}
                title="Save to Wishlist"
              >
                <Heart className={`h-4 w-4 ${saved ? 'fill-current' : ''}`} />
              </button>

              <Link
                to={`/product/${product.id}`}
                onClick={onClose}
                className="flex items-center justify-center gap-1.5 rounded-xl border border-white/20 bg-white/5 px-4 py-3 text-xs font-semibold uppercase tracking-wider text-white hover:bg-white/10 transition"
              >
                <span>Full Page</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>
        </div>
      </motion.div>

      <QuoteModal
        product={product}
        open={internalQuoteOpen}
        onClose={() => setInternalQuoteOpen(false)}
      />
    </div>
  );
}
