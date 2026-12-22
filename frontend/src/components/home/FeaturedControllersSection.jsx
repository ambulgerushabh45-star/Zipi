import { motion } from 'framer-motion';
import { FileText, ArrowRight, Radio } from 'lucide-react';
import { Link } from 'react-router-dom';
import { PRODUCTS } from '@/data/products';
import { formatPrice } from '@/lib/format';
import { Reveal, Tilt } from '@/components/motion';
import ProductCardImage from '@/components/product/ProductCardImage';
import { getCardBadge, getProductCardImage } from '@/lib/productMeta';

export default function FeaturedControllersSection() {
  const controllers = PRODUCTS.filter((p) => p.hardwareType === 'controller');

  return (
    <section id="featured-controllers" className="relative scroll-mt-20 border-t border-b border-[#AAB7C6]/20 bg-[#101B2B] py-24 px-5 sm:px-8 text-[#F5F8FC]">
      <div className="mx-auto max-w-7xl">
        {/* Header */}
        <Reveal direction="up" className="flex flex-col md:flex-row md:items-end justify-between gap-6 border-b border-white/10 pb-8 mb-12">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full border border-[#00C8E8]/40 bg-[#00C8E8]/10 px-3.5 py-1 text-xs font-mono font-bold uppercase tracking-widest text-[#00C8E8]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#00C8E8] animate-pulse" />
              <span>COMMAND &amp; TELEMETRY // DAYLIGHT CONSOLES</span>
            </div>
            <h2 className="mt-3 font-display text-3xl sm:text-5xl font-extrabold text-[#F5F8FC] tracking-tight">
              Intelligent Remote Controllers
            </h2>
            <p className="mt-2 text-sm sm:text-base text-[#AAB7C6] max-w-xl">
              Explore the remote controllers currently published in the ZIPI catalog. Pricing, specifications, and availability are confirmed on enquiry.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-4">
            <Link
              to="/controllers"
              className="inline-flex items-center gap-2 rounded-xl border border-[#00C8E8]/40 bg-[#00C8E8]/15 px-4 py-2 font-mono text-xs font-bold uppercase tracking-wider text-[#00C8E8] hover:bg-[#00C8E8] hover:text-[#080F1B] transition"
            >
              <span>Open Controllers Hub</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </Reveal>

        {/* Controller Cards Grid */}
        <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
          {controllers.map((controller, idx) => {
            const highlights = controller.highlights || [];
            const badge = getCardBadge(controller);
            return (
              <Reveal key={controller.id} direction={idx % 2 === 0 ? 'left' : 'right'} delay={idx * 0.05}>
                <Tilt className="h-full rounded-3xl">
                  <div className="group flex h-full flex-col justify-between rounded-3xl border border-white/10 bg-[#080F1B] p-6 shadow-xl transition-all duration-300 hover:border-[#00C8E8] hover:shadow-[0_20px_45px_rgba(0,200,232,0.18)]">
                    <div>
                      {/* Top Badges */}
                      <div className="flex items-center justify-between mb-4">
                        <span className="rounded-full border border-[#00C8E8]/40 bg-[#00C8E8]/10 px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-[#00C8E8]">
                          {badge || 'Controller'}
                        </span>
                        <span className="font-mono text-sm font-bold text-[#F5F8FC]">
                          {formatPrice(controller.price, controller.currency)}
                        </span>
                      </div>

                      {/* Product Image */}
                      <motion.div
                        layoutId={`featured-ctrl-${controller.id}`}
                        className="relative aspect-[4/3] w-full overflow-hidden rounded-2xl bg-[#101B2B] p-4 flex items-center justify-center mb-5 border border-white/10"
                      >
                        <Link
                          to={`/product/${controller.id}`}
                          state={{ sharedLayoutId: `featured-ctrl-${controller.id}` }}
                          aria-label={`View ${controller.name}`}
                          className="flex h-full w-full items-center justify-center"
                        >
                          <ProductCardImage
                            src={getProductCardImage(controller)}
                            alt={controller.imageAlt || controller.name}
                            className="filter drop-shadow-xl transition-transform duration-500 group-hover:scale-105"
                          />
                        </Link>
                        {highlights.length > 0 && (
                          <div className="pointer-events-none absolute left-2.5 right-2.5 top-2.5 flex flex-wrap gap-1.5 opacity-0 -translate-y-1 transition-all duration-200 group-hover:opacity-100 group-hover:translate-y-0">
                            {highlights.slice(0, 2).map((highlight) => (
                              <span
                                key={highlight}
                                className="rounded-md border border-white/15 bg-[#080F1B]/90 px-2 py-0.5 font-mono text-[9px] text-[#F5F8FC] backdrop-blur"
                              >
                                {highlight}
                              </span>
                            ))}
                          </div>
                        )}
                      </motion.div>

                      {/* Title & Tagline */}
                      <h3 className="font-display text-lg font-bold text-[#F5F8FC] group-hover:text-[#00C8E8] transition-colors">
                        {controller.name}
                      </h3>
                      <p className="mt-1 text-xs text-[#AAB7C6] leading-relaxed line-clamp-2">
                        {controller.tagline || controller.description}
                      </p>

                      {/* Highlights */}
                      {highlights.length > 0 && (
                        <div className="mt-4 border-t border-white/10 pt-3 space-y-1.5">
                          {highlights.slice(0, 3).map((highlight) => (
                            <div key={highlight} className="flex items-start gap-1.5 text-[11px] font-mono text-[#AAB7C6]">
                              <Radio className="h-3 w-3 shrink-0 text-[#00C8E8] mt-0.5" />
                              <span className="line-clamp-1">{highlight}</span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Footer Actions */}
                    <div className="mt-6 pt-4 border-t border-white/10 flex items-center justify-between gap-2">
                      <Link
                        to={`/product/${controller.id}`}
                        state={{ sharedLayoutId: `featured-ctrl-${controller.id}` }}
                        className="font-mono text-xs font-bold uppercase tracking-wider text-[#00C8E8] hover:underline"
                      >
                        Details &rarr;
                      </Link>
                      <Link
                        to={`/contact?type=order&product=${encodeURIComponent(controller.id)}`}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-[#00C8E8] px-3.5 py-2 font-display text-xs font-bold uppercase tracking-wider text-[#080F1B] hover:brightness-110 active:scale-95 transition-all duration-200"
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
