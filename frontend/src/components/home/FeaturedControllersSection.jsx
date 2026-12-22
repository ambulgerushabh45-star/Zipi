import { useCallback, useEffect, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { FileText, ArrowRight, ChevronLeft, ChevronRight, Radio } from 'lucide-react';
import { Link } from 'react-router-dom';
import { PRODUCTS } from '@/data/products';
import { formatPrice } from '@/lib/format';
import { Reveal, Tilt } from '@/components/motion';
import ProductCardImage from '@/components/product/ProductCardImage';
import { getCardBadge, getProductCardImage } from '@/lib/productMeta';

const CARD_GAP_PX = 24;

export default function FeaturedControllersSection() {
  const controllers = PRODUCTS.filter((p) => p.hardwareType === 'controller');
  const trackRef = useRef(null);
  const shouldReduceMotion = useReducedMotion();

  const [canPrev, setCanPrev] = useState(false);
  const [canNext, setCanNext] = useState(controllers.length > 1);
  const [activeIndex, setActiveIndex] = useState(0);
  const [maxIndex, setMaxIndex] = useState(Math.max(0, controllers.length - 1));

  const getStepSize = useCallback(() => {
    const el = trackRef.current;
    if (!el || el.children.length === 0) return 0;
    const firstCard = el.children[0];
    return firstCard.getBoundingClientRect().width + CARD_GAP_PX;
  }, []);

  const syncScrollState = useCallback(() => {
    const el = trackRef.current;
    if (!el) return;
    const maxScroll = Math.max(0, el.scrollWidth - el.clientWidth);
    const step = getStepSize();
    const visibleCount = step > 0 ? Math.max(1, Math.round((el.clientWidth + CARD_GAP_PX) / step)) : 1;
    const stops = Math.max(0, controllers.length - visibleCount);

    setCanPrev(el.scrollLeft > 2);
    setCanNext(el.scrollLeft < maxScroll - 2);
    setMaxIndex(stops);

    if (maxScroll <= 2 || step <= 0) {
      setActiveIndex(0);
    } else if (el.scrollLeft >= maxScroll - 2) {
      setActiveIndex(stops);
    } else {
      setActiveIndex(Math.min(stops, Math.max(0, Math.round(el.scrollLeft / step))));
    }
  }, [controllers.length, getStepSize]);

  useEffect(() => {
    syncScrollState();
    const el = trackRef.current;
    if (!el) return undefined;

    const handleResize = () => syncScrollState();
    window.addEventListener('resize', handleResize);
    let resizeObserver;
    if (typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver(handleResize);
      resizeObserver.observe(el);
    }

    return () => {
      window.removeEventListener('resize', handleResize);
      resizeObserver?.disconnect();
    };
  }, [syncScrollState]);

  const scrollBySlide = (direction) => {
    const el = trackRef.current;
    if (!el) return;
    const step = getStepSize();
    if (step <= 0) return;
    el.scrollBy({
      left: direction * step,
      behavior: shouldReduceMotion ? 'auto' : 'smooth',
    });
  };

  const scrollToStop = (index) => {
    const el = trackRef.current;
    if (!el) return;
    const step = getStepSize();
    const maxScroll = Math.max(0, el.scrollWidth - el.clientWidth);
    el.scrollTo({
      left: Math.min(maxScroll, Math.max(0, index * step)),
      behavior: shouldReduceMotion ? 'auto' : 'smooth',
    });
  };

  const totalStops = maxIndex + 1;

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

          <div className="flex flex-wrap items-center gap-3">
            {totalStops > 1 && (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => scrollBySlide(-1)}
                  disabled={!canPrev}
                  aria-label="Previous controller"
                  className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[#00C8E8]/40 bg-[#080F1B] text-[#00C8E8] transition hover:bg-[#00C8E8] hover:text-[#080F1B] active:scale-95 disabled:cursor-not-allowed disabled:opacity-35 disabled:hover:bg-[#080F1B] disabled:hover:text-[#00C8E8]"
                >
                  <ChevronLeft className="h-5 w-5" />
                </button>
                <button
                  type="button"
                  onClick={() => scrollBySlide(1)}
                  disabled={!canNext}
                  aria-label="Next controller"
                  className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[#00C8E8]/40 bg-[#080F1B] text-[#00C8E8] transition hover:bg-[#00C8E8] hover:text-[#080F1B] active:scale-95 disabled:cursor-not-allowed disabled:opacity-35 disabled:hover:bg-[#080F1B] disabled:hover:text-[#00C8E8]"
                >
                  <ChevronRight className="h-5 w-5" />
                </button>
              </div>
            )}

            <Link
              to="/controllers"
              className="inline-flex items-center gap-2 rounded-xl border border-[#00C8E8]/40 bg-[#00C8E8]/15 px-4 py-2 font-mono text-xs font-bold uppercase tracking-wider text-[#00C8E8] hover:bg-[#00C8E8] hover:text-[#080F1B] transition"
            >
              <span>Open Controllers Hub</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </Reveal>

        {/* Controller Carousel */}
        <Reveal direction="up">
          <div
            className="relative"
            role="region"
            aria-roledescription="carousel"
            aria-label="Intelligent Remote Controllers catalog"
          >
            {/* Floating Desktop Side Arrows */}
            {totalStops > 1 && (
              <>
                <button
                  type="button"
                  onClick={() => scrollBySlide(-1)}
                  disabled={!canPrev}
                  aria-label="Slide to previous controller"
                  className="hidden lg:inline-flex absolute -left-5 top-1/2 z-20 h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full border border-[#00C8E8]/50 bg-[#080F1B]/90 text-[#00C8E8] shadow-[0_8px_24px_rgba(0,0,0,0.45)] backdrop-blur transition hover:border-[#00C8E8] hover:bg-[#00C8E8] hover:text-[#080F1B] active:scale-95 disabled:cursor-not-allowed disabled:opacity-30 disabled:hover:bg-[#080F1B]/90 disabled:hover:text-[#00C8E8]"
                >
                  <ChevronLeft className="h-5 w-5" />
                </button>
                <button
                  type="button"
                  onClick={() => scrollBySlide(1)}
                  disabled={!canNext}
                  aria-label="Slide to next controller"
                  className="hidden lg:inline-flex absolute -right-5 top-1/2 z-20 h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full border border-[#00C8E8]/50 bg-[#080F1B]/90 text-[#00C8E8] shadow-[0_8px_24px_rgba(0,0,0,0.45)] backdrop-blur transition hover:border-[#00C8E8] hover:bg-[#00C8E8] hover:text-[#080F1B] active:scale-95 disabled:cursor-not-allowed disabled:opacity-30 disabled:hover:bg-[#080F1B]/90 disabled:hover:text-[#00C8E8]"
                >
                  <ChevronRight className="h-5 w-5" />
                </button>
              </>
            )}

            {/* Horizontal Slide Track */}
            <div
              ref={trackRef}
              onScroll={syncScrollState}
              className="flex gap-6 overflow-x-auto snap-x snap-mandatory scroll-smooth no-scrollbar py-6 -my-6"
            >
              {controllers.map((controller) => {
                const highlights = controller.highlights || [];
                const badge = getCardBadge(controller);
                return (
                  <div
                    key={controller.id}
                    className="w-[86%] shrink-0 snap-start sm:w-[calc((100%-24px)/2)] lg:w-[calc((100%-72px)/4)]"
                  >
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
                  </div>
                );
              })}
            </div>

            {/* Pagination Dots & Count */}
            {totalStops > 1 && (
              <div className="mt-8 flex items-center justify-center gap-4">
                <div className="flex items-center gap-2" role="tablist" aria-label="Controller slides">
                  {Array.from({ length: totalStops }).map((_, idx) => {
                    const active = idx === activeIndex;
                    return (
                      <button
                        key={idx}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        aria-label={`Go to slide ${idx + 1} of ${totalStops}`}
                        onClick={() => scrollToStop(idx)}
                        className={`h-2.5 rounded-full transition-all duration-200 outline-none focus-visible:ring-2 focus-visible:ring-[#00C8E8] ${
                          active
                            ? 'w-7 bg-[#00C8E8]'
                            : 'w-2.5 bg-white/20 hover:bg-white/40'
                        }`}
                      />
                    );
                  })}
                </div>
                <span className="font-mono text-[11px] uppercase tracking-wider text-[#AAB7C6]">
                  {controllers.length} Controllers
                </span>
              </div>
            )}
          </div>
        </Reveal>
      </div>
    </section>
  );
}
