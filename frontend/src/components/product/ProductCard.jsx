import { AnimatePresence, motion } from 'framer-motion';
import { Eye, FileText, Heart, Plus, Scale, Sparkles } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useShop } from '@/hooks/useShop';
import { CATEGORY_LABELS } from '@/data/products';
import { discountPercent, formatPrice } from '@/lib/format';
import { Reveal, Tilt } from '@/components/motion';
import StarRating from './StarRating';
import QuickViewModal from './QuickViewModal';
import QuoteModal from '@/components/common/QuoteModal';
import ProductCardImage from './ProductCardImage';

export default function ProductCard({ product, index = 0, layoutScope = 'card' }) {
  const { wishlist, toggleWishlist, addToCart, compare, toggleCompare } = useShop();
  const [quickViewOpen, setQuickViewOpen] = useState(false);
  const [quoteOpen, setQuoteOpen] = useState(false);
  const [selectedColorIdx, setSelectedColorIdx] = useState(0);

  const saved = wishlist.includes(product.id);
  const isCompared = compare?.includes(product.id);
  const discount = discountPercent(product.price, product.originalPrice);
  const activeColor = product.colors?.[selectedColorIdx] || product.colors?.[0];
  const sharedLayoutId = `${layoutScope}-${product.id}`;

  const hoverChips = [
    product.specs?.flightTime || product.specs?.batteryLife,
    product.specs?.range || product.specs?.transmissionRange,
    product.specs?.maxSpeed || product.specs?.dataRate,
  ].filter(Boolean);

  return (
    <Reveal delay={(index % 4) * 0.06} y={24} className="group relative h-full">
      <Tilt maxTilt={5} className="h-full">
        <div className="hud-bracket relative flex h-full flex-col overflow-hidden rounded-3xl border border-white/10 bg-[#0b1a2c]/95 p-4 shadow-2xl transition-all duration-300 hover:border-cyan-400/50 hover:shadow-[0_0_35px_rgba(34,211,238,0.18)]">
          <motion.div
            layoutId={sharedLayoutId}
            className="relative aspect-[4/3] overflow-hidden rounded-2xl border border-white/5 bg-[#050b14] p-1"
          >
            <Link
              to={`/product/${product.id}`}
              state={{ sharedLayoutId }}
              aria-label={`View ${product.name}`}
              className="relative block h-full w-full"
            >
              <ProductCardImage
                src={product.image}
                alt={product.imageAlt || product.name}
                className="transition-transform duration-500 ease-out group-hover:scale-105"
              />
            </Link>

            {/* Finish variant subtle rim tint */}
            {activeColor?.hex && (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 opacity-20 transition-colors duration-300"
                style={{
                  background: `radial-gradient(circle at 80% 20%, ${activeColor.hex}, transparent 60%)`,
                }}
              />
            )}

            {/* Top-left badges */}
            <div className="absolute left-3 top-3 flex flex-col gap-1.5">
              {product.badge && (
                <span className="rounded-full bg-[#08121f]/90 border border-cyan-400/40 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-cyan-300 backdrop-blur">
                  {product.badge}
                </span>
              )}
              {discount > 0 && (
                <span className="rounded-full bg-red-600 px-2.5 py-1 text-[10px] font-bold text-white">
                  -{discount}%
                </span>
              )}
            </div>

            {/* Spec-chip overlay on hover */}
            {hoverChips.length > 0 && (
              <div className="pointer-events-none absolute left-3 right-14 bottom-14 flex flex-wrap gap-1 opacity-0 translate-y-1 transition-all duration-200 group-hover:opacity-100 group-hover:translate-y-0">
                {hoverChips.map((chip) => (
                  <span
                    key={chip}
                    className="rounded-md border border-[#00C8E8]/40 bg-[#080F1B]/90 px-2 py-0.5 font-mono text-[9px] font-bold text-[#00C8E8] backdrop-blur"
                  >
                    {chip}
                  </span>
                ))}
              </div>
            )}

            {/* Top-right wishlist + compare */}
            <div className="absolute right-3 top-3 flex flex-col gap-1.5">
              <motion.button
                type="button"
                whileTap={{ scale: 0.84 }}
                whileHover={{ scale: 1.08 }}
                onClick={() => toggleWishlist(product.id)}
                aria-pressed={saved}
                aria-label={saved ? `Remove ${product.name} from wishlist` : `Save ${product.name} to wishlist`}
                className={`flex h-9 w-9 items-center justify-center rounded-full border backdrop-blur-md transition-colors duration-200 ${
                  saved
                    ? 'border-red-400/50 bg-red-500/20 text-red-400'
                    : 'border-white/20 bg-[#050b14]/75 text-slate-300 hover:text-red-400'
                }`}
              >
                <motion.span animate={saved ? { scale: [1, 1.28, 1] } : { scale: 1 }} transition={{ duration: 0.3 }}>
                  <Heart className={`h-4 w-4 ${saved ? 'fill-current' : ''}`} />
                </motion.span>
              </motion.button>

              {toggleCompare && (
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.84 }}
                  whileHover={{ scale: 1.08 }}
                  onClick={() => toggleCompare(product.id)}
                  aria-pressed={isCompared}
                  title={isCompared ? 'Remove from compare' : 'Add to compare (max 3)'}
                  aria-label={isCompared ? `Remove ${product.name} from comparison` : `Compare ${product.name}`}
                  className={`flex h-9 w-9 items-center justify-center rounded-full border backdrop-blur-md transition-colors duration-200 ${
                    isCompared
                      ? 'border-cyan-400/60 bg-cyan-400/20 text-cyan-300'
                      : 'border-white/20 bg-[#050b14]/75 text-slate-300 hover:text-cyan-300'
                  }`}
                >
                  <Scale className="h-4 w-4" />
                </motion.button>
              )}
            </div>

            {/* Quick Actions Bar on Hover */}
            <div className="absolute inset-x-3 bottom-3 flex gap-2 translate-y-3 opacity-0 transition-all duration-300 group-hover:translate-y-0 group-hover:opacity-100">
              <button
                type="button"
                onClick={() => setQuickViewOpen(true)}
                className="flex-1 flex items-center justify-center gap-1.5 rounded-xl border border-white/20 bg-[#101B2B]/90 py-2 text-[11px] font-bold uppercase tracking-wider text-white backdrop-blur hover:border-[#00C8E8] hover:text-[#00C8E8] transition"
              >
                <Eye className="h-3.5 w-3.5" />
                Quick View
              </button>
              <Link
                to={`/product/${product.id}`}
                state={{ sharedLayoutId }}
                className="flex-1 flex items-center justify-center gap-1.5 whitespace-nowrap rounded-xl bg-[#00C8E8] py-2 text-[11px] font-extrabold uppercase tracking-wider text-[#080F1B] hover:brightness-110 shadow-[0_0_15px_rgba(0,200,232,0.45)] transition"
              >
                <Sparkles className="h-3.5 w-3.5" />
                Details
              </Link>
            </div>
          </motion.div>

          <div className="flex flex-1 flex-col px-2 pb-2 pt-4">
            <div className="flex items-center justify-between gap-2">
              <p className="text-[10px] font-mono uppercase tracking-[0.2em] text-cyan-400">
                {CATEGORY_LABELS[product.category]}
              </p>
              <span className="text-[9px] font-mono uppercase tracking-wider text-emerald-300/90">
                {product.isQuoteRequired ? 'RFP / Quote' : 'In Stock'}
              </span>
            </div>

            <Link
              to={`/product/${product.id}`}
              state={{ sharedLayoutId }}
              className="mt-1 font-display text-lg font-bold leading-snug text-[#f1f5f9] transition-colors hover:text-cyan-300"
            >
              {product.name}
            </Link>

            <div className="mt-1.5 flex items-center justify-between gap-2">
              <StarRating rating={product.rating} count={product.reviewCount} size={11} />

              {/* Compact Color Swatches */}
              {product.colors && product.colors.length > 0 && (
                <div className="flex items-center gap-1" role="group" aria-label="Finish variants">
                  {product.colors.map((c, idx) => (
                    <button
                      key={c.name}
                      type="button"
                      onClick={() => setSelectedColorIdx(idx)}
                      title={c.name}
                      aria-label={`Select finish ${c.name}`}
                      aria-pressed={selectedColorIdx === idx}
                      className={`h-3.5 w-3.5 rounded-full border transition-transform ${
                        selectedColorIdx === idx
                          ? 'border-[#00C8E8] scale-125'
                          : 'border-white/30 hover:scale-110'
                      }`}
                      style={{ backgroundColor: c.hex }}
                    />
                  ))}
                </div>
              )}
            </div>

            {/* Key Specs Preview */}
            <div className="mt-3 flex min-w-0 flex-wrap items-center gap-2 text-[11px] font-mono text-[#94a3b8]">
              <span className="min-w-0 max-w-full truncate" title={product.specs.flightTime || product.specs.batteryLife || product.specs.dataRate}>
                {product.specs.flightTime || product.specs.batteryLife || product.specs.dataRate}
              </span>
              <span>•</span>
              <span className="min-w-0 max-w-full truncate" title={product.specs.range || product.specs.transmissionRange || product.specs.weight}>
                {product.specs.range || product.specs.transmissionRange || product.specs.weight}
              </span>
              {(product.specs.maxSpeed || product.specs.encryption) && (
                <>
                  <span>•</span>
                  <span className="min-w-0 max-w-[110px] truncate text-[#f1f5f9]" title={product.specs.maxSpeed || product.specs.encryption}>
                    {product.specs.maxSpeed || product.specs.encryption}
                  </span>
                </>
              )}
            </div>

            <div className="mt-auto flex items-end justify-between gap-3 pt-4 border-t border-white/10">
              <div className="flex flex-col">
                {product.originalPrice && (
                  <span className="text-[11px] text-slate-500 line-through">
                    {formatPrice(product.originalPrice, product.currency)}
                  </span>
                )}
                <span className="font-display text-xl font-bold text-[#f1f5f9]">
                  {formatPrice(product.price, product.currency)}
                </span>
              </div>
              <div className="flex items-center gap-2">
                {product.isQuoteRequired ? (
                  <button
                    type="button"
                    onClick={() => setQuoteOpen(true)}
                    className="flex h-10 items-center gap-1.5 whitespace-nowrap rounded-full border border-cyan-400/50 bg-cyan-400/15 px-3.5 text-xs font-bold uppercase tracking-wider text-cyan-300 transition hover:bg-cyan-400 hover:text-[#080F1B]"
                  >
                    <FileText className="h-3.5 w-3.5" />
                    RFP
                  </button>
                ) : (
                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.92, y: 1 }}
                    onClick={() => addToCart(product.id, activeColor?.name || 'Standard')}
                    className="group/btn relative flex h-10 items-center gap-1.5 whitespace-nowrap rounded-full bg-[#00C8E8] pl-3.5 pr-4 text-xs font-extrabold uppercase tracking-wider text-[#080F1B] shadow-[0_0_18px_rgba(0,200,232,0.3)] transition-all duration-200 hover:brightness-105 hover:shadow-[0_0_25px_rgba(0,200,232,0.5)] active:translate-y-[1px]"
                    aria-label={`Add ${product.name} to cart`}
                  >
                    <Plus className="h-4 w-4 transition-transform duration-300 group-hover/btn:rotate-90" />
                    Add
                  </motion.button>
                )}
              </div>
            </div>
          </div>
        </div>
      </Tilt>

      <AnimatePresence>
        {quickViewOpen && (
          <QuickViewModal
            product={product}
            onClose={() => setQuickViewOpen(false)}
            onRequestQuote={() => setQuoteOpen(true)}
          />
        )}
      </AnimatePresence>

      <QuoteModal product={product} open={quoteOpen} onClose={() => setQuoteOpen(false)} />
    </Reveal>
  );
}
