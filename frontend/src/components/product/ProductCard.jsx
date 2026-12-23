import { FileText, Sparkles } from 'lucide-react';
import { Link } from 'react-router-dom';
import { CATEGORY_LABELS } from '@/data/products';
import { formatPrice } from '@/lib/format';
import { Reveal, Tilt } from '@/components/motion';
import { getCardBadge, getProductCardImage } from '@/lib/productMeta';
import ProductCardImage from './ProductCardImage';

export default function ProductCard({ product, index = 0, layoutScope = 'card' }) {
  const sharedLayoutId = `${layoutScope}-${product.id}`;
  const badge = getCardBadge(product);
  const cardImage = getProductCardImage(product);
  const features = product.features || [];
  const hoverChips = features
    .slice(0, 3)
    .map((feature) => (typeof feature === 'string' ? feature : feature.title))
    .filter(Boolean);
  const featureTitles = features.map((feature) =>
    typeof feature === 'string' ? feature : feature.title
  );

  return (
    <Reveal delay={(index % 4) * 0.06} y={24} className="group relative h-full">
      <Tilt maxTilt={5} className="h-full">
        <div className="hud-bracket relative flex h-full flex-col overflow-hidden rounded-3xl border border-white/10 bg-[#0b1a2c]/95 p-4 shadow-2xl transition-all duration-300 hover:border-cyan-400/50 hover:shadow-[0_0_35px_rgba(34,211,238,0.18)]">
          <div className="relative aspect-[4/3] overflow-hidden rounded-2xl border border-white/5 bg-[#050b14] p-1">
            <Link
              to={`/product/${product.id}`}
              state={{ sharedLayoutId }}
              aria-label={`View ${product.name}`}
              className="relative block h-full w-full"
            >
              <ProductCardImage
                src={cardImage}
                fallbackSrc={product.image && product.image !== cardImage ? product.image : undefined}
                alt={product.imageAlt || product.name}
                className="transition-transform duration-500 ease-out group-hover:scale-105"
              />
            </Link>

            {/* Top-left badges */}
            <div className="absolute left-3 top-3 flex flex-col gap-1.5">
              {badge && (
                <span className="rounded-full bg-[#08121f]/90 border border-cyan-400/40 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-cyan-300 backdrop-blur">
                  {badge}
                </span>
              )}
              <span className="rounded-full bg-[#08121f]/90 border border-white/15 px-2.5 py-1 text-[10px] font-mono uppercase tracking-wider text-slate-300 backdrop-blur">
                Enquiry only
              </span>
            </div>

            {/* Spec-chip overlay on hover */}
            {hoverChips.length > 0 && (
              <div className="pointer-events-none absolute left-3 right-3 bottom-3 flex flex-wrap gap-1 opacity-0 translate-y-1 transition-all duration-200 group-hover:opacity-100 group-hover:translate-y-0">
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

            {/* Quick Details link on hover */}
            <div className="absolute inset-x-3 bottom-3 flex gap-2 translate-y-3 opacity-0 transition-all duration-300 group-hover:translate-y-0 group-hover:opacity-100">
              <Link
                to={`/product/${product.id}`}
                state={{ sharedLayoutId }}
                className="flex flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl bg-[#00C8E8] py-2 text-[11px] font-extrabold uppercase tracking-wider text-[#080F1B] hover:brightness-110 shadow-[0_0_15px_rgba(0,200,232,0.45)] transition"
              >
                <Sparkles className="h-3.5 w-3.5" />
                Details
              </Link>
            </div>
          </div>

          <div className="flex flex-1 flex-col px-2 pb-2 pt-4">
            <div className="flex items-center justify-between gap-2">
              <p className="text-[10px] font-mono uppercase tracking-[0.2em] text-cyan-400">
                {CATEGORY_LABELS[product.category] || product.category}
              </p>
              <span className="text-[9px] font-mono uppercase tracking-wider text-cyan-300/90">
                Enquiry only
              </span>
            </div>

            <Link
              to={`/product/${product.id}`}
              state={{ sharedLayoutId }}
              className="mt-1 font-display text-lg font-bold leading-snug text-[#f1f5f9] transition-colors hover:text-cyan-300"
            >
              {product.name}
            </Link>

            {/* Key details preview */}
            <div className="mt-3 flex min-w-0 flex-wrap items-center gap-2 text-[11px] font-mono text-[#94a3b8]">
              <span
                className="min-w-0 max-w-full truncate"
                title={featureTitles.join(' · ') || 'Details to be confirmed'}
              >
                {featureTitles.join(' · ') || 'Details to be confirmed'}
              </span>
            </div>

            <div className="mt-auto flex items-end justify-between gap-3 pt-4 border-t border-white/10">
              <div className="flex flex-col">
                <span className="font-display text-xl font-bold text-[#f1f5f9]">
                  {formatPrice(product.price, product.currency)}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <Link
                  to={`/contact?type=order&product=${encodeURIComponent(product.id)}`}
                  className="flex h-10 items-center gap-1.5 whitespace-nowrap rounded-full border border-cyan-400/50 bg-cyan-400/15 px-3.5 text-xs font-bold uppercase tracking-wider text-cyan-300 transition hover:bg-cyan-400 hover:text-[#080F1B]"
                >
                  <FileText className="h-3.5 w-3.5" />
                  Send Enquiry
                </Link>
              </div>
            </div>
          </div>
        </div>
      </Tilt>
    </Reveal>
  );
}
