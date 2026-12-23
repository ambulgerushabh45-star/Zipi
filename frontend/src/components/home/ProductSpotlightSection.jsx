import { ArrowRight, Eye, FileText } from 'lucide-react';
import { Link } from 'react-router-dom';
import { PRODUCTS } from '@/data/products';
import { formatPrice } from '@/lib/format';
import { getProductCardImage } from '@/lib/productMeta';
import { Reveal, Tilt } from '@/components/motion';
import ProductCardImage from '@/components/product/ProductCardImage';

const NANO_LINE =
  'Compact ducted-frame FPV drone with a front camera, two antennas, four motors and four prop guards.';
const CONTROLLER_LINE = 'One remote controller for seven application segments.';
const CONTROLLER_SEGMENTS = [
  'Agriculture',
  'Surveillance',
  'FPV',
  'Defence and military',
  'Underwater',
  'Robotics',
  'Training institutes and government projects',
];

const cardShell =
  'hud-bracket group flex h-full flex-col rounded-3xl border border-white/10 bg-[#0b1a2c]/95 p-6 shadow-2xl transition-all duration-300 hover:border-cyan-400/50 hover:shadow-[0_0_35px_rgba(34,211,238,0.18)]';
const primaryBtn =
  'inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#00C8E8] px-5 font-display text-xs font-bold uppercase tracking-wider text-[#080F1B] shadow-[0_0_15px_rgba(0,200,232,0.35)] transition-all duration-200 hover:brightness-110 active:scale-95';
const secondaryBtn =
  'inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[#00C8E8]/40 bg-[#00C8E8]/10 px-5 font-display text-xs font-bold uppercase tracking-wider text-[#00C8E8] transition hover:bg-[#00C8E8]/20 active:scale-95';
const photoFrame =
  'relative aspect-[4/3] overflow-hidden rounded-2xl border border-white/5 bg-[#050b14] p-1';
const photoImgClass =
  'transition-transform duration-500 ease-out group-hover:scale-105';

export default function ProductSpotlightSection() {
  const nano = PRODUCTS.find((product) => product.id === 'compact-fpv');
  const controller = PRODUCTS.find((product) => product.id === 'zipi-controller');
  if (!nano || !controller) return null;

  return (
    <section
      id="spotlight"
      className="relative scroll-mt-20 border-t border-[#AAB7C6]/20 bg-[#080D14] py-24 px-5 sm:px-8 text-[#f1f5f9]"
    >
      <div className="mx-auto max-w-7xl">
        {/* Section header */}
        <Reveal direction="up" className="mb-12 border-b border-white/10 pb-8">
          <div className="inline-flex items-center gap-2 rounded-full border border-[#00C8E8]/40 bg-[#00C8E8]/10 px-3.5 py-1 text-xs font-mono font-bold uppercase tracking-widest text-[#00C8E8]">
            <span className="h-1.5 w-1.5 rounded-full bg-[#00C8E8] animate-pulse" />
            <span>OUR MAIN PRODUCTS</span>
          </div>
          <h2 className="mt-3 font-display text-3xl sm:text-5xl font-extrabold text-[#f1f5f9] tracking-tight">
            ZIPI Nano Drone and ZIPI Controller
          </h2>
        </Reveal>

        {/* Two large spotlight cards: side by side on desktop, stacked on phones */}
        <div className="grid gap-8 lg:grid-cols-2">
          {/* Nano Drone card */}
          <Reveal direction="left">
            <Tilt className="h-full rounded-3xl">
              <div className={cardShell}>
                <div className={photoFrame}>
                  <ProductCardImage
                    src={getProductCardImage(nano)}
                    alt={nano.imageAlt || nano.name}
                    className={photoImgClass}
                  />
                  <span className="absolute left-3 top-3 rounded-full bg-[#08121f]/90 border border-cyan-400/40 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-cyan-300 backdrop-blur">
                    ENQUIRY ONLY
                  </span>
                </div>
                <div className="mt-5 flex flex-1 flex-col">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <h3 className="font-display text-xl font-bold text-[#f1f5f9] transition-colors group-hover:text-cyan-300">
                      {nano.name}
                    </h3>
                    <span className="font-display text-xl font-bold text-[#f1f5f9]">
                      {formatPrice(nano.price, nano.currency)}
                    </span>
                  </div>
                  <p className="mt-2 text-sm leading-relaxed text-[#94a3b8]">{NANO_LINE}</p>
                  <div className="mt-auto flex flex-wrap gap-3 pt-6">
                    <Link
                      to={`/product/${nano.id}?view=front&reveal=1`}
                      state={{ fromCatalog: true }}
                      className={primaryBtn}
                    >
                      <Eye className="h-4 w-4" />
                      <span>Inspect the drone</span>
                    </Link>
                    <Link
                      to={`/contact?type=order&product=${encodeURIComponent(nano.id)}`}
                      className={secondaryBtn}
                    >
                      <FileText className="h-4 w-4" />
                      <span>Send enquiry</span>
                    </Link>
                  </div>
                </div>
              </div>
            </Tilt>
          </Reveal>

          {/* Controller card */}
          <Reveal direction="right">
            <Tilt className="h-full rounded-3xl">
              <div className={cardShell}>
                <div className={photoFrame}>
                  <ProductCardImage
                    src={getProductCardImage(controller)}
                    fallbackSrc={controller.image && controller.image !== getProductCardImage(controller) ? controller.image : undefined}
                    alt={controller.imageAlt || controller.name}
                    className={photoImgClass}
                  />
                </div>
                <div className="mt-5 flex flex-1 flex-col">
                  <h3 className="font-display text-xl font-bold text-[#f1f5f9] transition-colors group-hover:text-cyan-300">
                    {controller.name}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-[#94a3b8]">{CONTROLLER_LINE}</p>
                  <div className="mt-4 flex flex-wrap gap-1.5">
                    {CONTROLLER_SEGMENTS.map((segment) => (
                      <span
                        key={segment}
                        className="rounded-md border border-[#00C8E8]/30 bg-[#080F1B] px-2.5 py-1 font-mono text-[10px] text-[#AAB7C6]"
                      >
                        {segment}
                      </span>
                    ))}
                  </div>
                  <div className="mt-auto flex flex-wrap gap-3 pt-6">
                    <Link to={`/product/${controller.id}`} className={primaryBtn}>
                      <ArrowRight className="h-4 w-4" />
                      <span>View controller</span>
                    </Link>
                    <Link
                      to={`/contact?type=order&product=${encodeURIComponent(controller.id)}`}
                      className={secondaryBtn}
                    >
                      <FileText className="h-4 w-4" />
                      <span>Send enquiry</span>
                    </Link>
                  </div>
                </div>
              </div>
            </Tilt>
          </Reveal>
        </div>

        {/* View all products */}
        <Reveal direction="up" className="mt-10 flex justify-center">
          <Link
            to="/products"
            className="inline-flex min-h-[44px] items-center gap-2 font-display text-sm font-bold uppercase tracking-wider text-[#00C8E8] transition hover:text-[#55A8FF]"
          >
            <span>View all products</span>
            <ArrowRight className="h-4 w-4" />
          </Link>
        </Reveal>
      </div>
    </section>
  );
}
