import { motion } from 'framer-motion';
import { Eye, FileText, ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { PRODUCTS } from '@/data/products';
import { formatPrice } from '@/lib/format';
import { Reveal, Tilt } from '@/components/motion';
import ProductCardImage from '@/components/product/ProductCardImage';
import { getCardBadge, getProductCardImage, SPOTLIGHT_PRODUCT_IDS } from '@/lib/productMeta';

// The two spotlight products live in the Spotlight section above, so the
// featured row skips them and shows at most four cards.
const SPOTLIGHT_IDS = new Set(SPOTLIGHT_PRODUCT_IDS);

export default function FeaturedDronesSection() {
  const allDrones = PRODUCTS.filter(
    (p) => p.hardwareType === 'drone' && !SPOTLIGHT_IDS.has(p.id)
  );
  const drones = allDrones.slice(0, 4);

  return (
    <section id="featured-drones" className="relative scroll-mt-20 border-t border-[#AAB7C6]/20 bg-[#F5F8FC] py-24 px-5 sm:px-8 text-[#111827]">
      <div className="mx-auto max-w-7xl">
        {/* Header */}
        <Reveal direction="up" className="flex flex-col md:flex-row md:items-end justify-between gap-6 border-b border-[#AAB7C6]/25 pb-8 mb-12">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full border border-[#00C8E8]/40 bg-[#00C8E8]/10 px-3.5 py-1 text-xs font-mono font-bold uppercase tracking-widest text-[#0092ab]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#00C8E8] animate-pulse" />
              <span>AIRFRAME DIVISION // AVAILABLE FLEET</span>
            </div>
            <h2 className="mt-3 font-display text-3xl sm:text-5xl font-extrabold text-[#111827] tracking-tight">
              Featured UAV Drone Platforms
            </h2>
            <p className="mt-2 text-sm sm:text-base text-[#64748B] max-w-xl">
              Explore the drone platforms currently published in the ZIPI catalog. Full specifications and availability are confirmed on enquiry.
            </p>
          </div>

          <Link
            to="/products?category=uav-drones"
            className="inline-flex items-center gap-2 font-display text-xs sm:text-sm font-bold uppercase tracking-wider text-[#0284c7] hover:text-[#00C8E8] transition"
          >
            <span>Explore All Drones ({allDrones.length})</span>
            <ArrowRight className="h-4 w-4" />
          </Link>
        </Reveal>

        {/* Drone Cards Grid */}
        <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
          {drones.map((drone, idx) => {
            const features = drone.features || [];
            const badge = getCardBadge(drone);
            return (
              <Reveal key={drone.id} direction={idx % 2 === 0 ? 'left' : 'right'} delay={idx * 0.05}>
                <Tilt className="h-full rounded-3xl">
                  <div className="group flex h-full flex-col justify-between rounded-3xl border border-[#AAB7C6]/30 bg-white p-6 shadow-sm transition-all duration-300 hover:border-[#00C8E8] hover:shadow-[0_20px_45px_rgba(0,200,232,0.14)]">
                    <div>
                      {/* Top Badges */}
                      <div className="flex items-center justify-between mb-4">
                        {badge && (
                          <span className="rounded-full border border-[#00C8E8]/40 bg-[#00C8E8]/10 px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-[#0092ab]">
                            {badge}
                          </span>
                        )}
                        <span className="ml-auto font-mono text-sm font-bold text-[#111827]">
                          {formatPrice(drone.price, drone.currency)}
                        </span>
                      </div>

                      {/* Product Image */}
                      <motion.div
                        layoutId={`featured-drone-${drone.id}`}
                        className="relative aspect-[4/3] w-full overflow-hidden rounded-2xl bg-[#080F1B] p-1 flex items-center justify-center mb-5 border border-[#AAB7C6]/20"
                      >
                        <Link
                          to={`/product/${drone.id}`}
                          state={{ sharedLayoutId: `featured-drone-${drone.id}` }}
                          aria-label={`View ${drone.name}`}
                          className="flex h-full w-full items-center justify-center"
                        >
                          <ProductCardImage
                            src={getProductCardImage(drone)}
                            alt={drone.imageAlt || drone.name}
                            className="filter drop-shadow-xl transition-transform duration-500 group-hover:scale-105"
                          />
                        </Link>
                        {features.length > 0 && (
                          <div className="pointer-events-none absolute left-2.5 right-2.5 top-2.5 flex flex-wrap gap-1.5 opacity-0 -translate-y-1 transition-all duration-200 group-hover:opacity-100 group-hover:translate-y-0">
                            {features.slice(0, 3).map((feature) => {
                              const title = typeof feature === 'string' ? feature : feature.title;
                              return (
                                <span
                                  key={title}
                                  className="rounded-md border border-[#00C8E8]/40 bg-[#080F1B]/90 px-2 py-0.5 font-mono text-[9px] font-bold text-[#00C8E8] backdrop-blur"
                                >
                                  {title}
                                </span>
                              );
                            })}
                          </div>
                        )}
                      </motion.div>

                      {/* Title & Tagline */}
                      <h3 className="font-display text-lg font-bold text-[#111827] group-hover:text-[#0092ab] transition-colors">
                        {drone.name}
                      </h3>
                      <p className="mt-1 text-xs text-[#64748B] leading-relaxed line-clamp-2">
                        {drone.tagline || drone.description}
                      </p>

                      {/* Visible parts */}
                      {features.length > 0 && (
                        <div className="mt-4 border-t border-[#F1F5F9] pt-3">
                          <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#0092ab]">
                            Visible parts
                          </span>
                          <div className="mt-1.5 flex flex-wrap gap-1.5">
                            {features.slice(0, 4).map((feature) => {
                              const title = typeof feature === 'string' ? feature : feature.title;
                              return (
                                <span
                                  key={title}
                                  className="rounded-md border border-[#AAB7C6]/30 bg-[#F8FAFC] px-2 py-0.5 font-mono text-[9px] text-[#475569]"
                                >
                                  {title}
                                </span>
                              );
                            })}
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Footer Actions */}
                    <div className="mt-6 pt-4 border-t border-[#F1F5F9] flex items-center justify-between gap-2">
                      <Link
                        to={`/product/${drone.id}`}
                        state={{ sharedLayoutId: `featured-drone-${drone.id}` }}
                        className="inline-flex min-h-[40px] items-center gap-1 font-mono text-xs font-bold uppercase tracking-wider text-[#0284c7] hover:text-[#00C8E8] transition-colors"
                      >
                        <Eye className="h-3.5 w-3.5" />
                        <span>Details</span>
                      </Link>
                      <Link
                        to={`/contact?type=order&product=${encodeURIComponent(drone.id)}`}
                        className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#101B2B] px-3.5 py-2 font-display text-xs font-bold uppercase tracking-wider text-white transition-all duration-200 hover:bg-[#00C8E8] hover:text-[#080F1B] active:scale-95"
                      >
                        <FileText className="h-3.5 w-3.5" />
                        <span>Send Enquiry</span>
                      </Link>
                    </div>
                  </div>
                </Tilt>
              </Reveal>
            );
          })}
        </div>
      </div>
    </section>
  );
}
