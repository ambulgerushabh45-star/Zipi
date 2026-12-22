import { motion } from 'framer-motion';
import { ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { CATEGORY_LABELS, PRODUCTS } from '@/data/products';
import SectionHeading from '@/components/common/SectionHeading';

const CATEGORY_DEFS = [
  {
    id: 'uav-drones',
    label: 'UAV Drones',
    tagline: 'Compact drone platforms with visible parts listed on each product page',
    link: '/products?category=uav-drones',
    matches: (p) => p.hardwareType === 'drone',
  },
  {
    id: 'controllers',
    label: 'Remote Controllers',
    tagline: 'Daylight-readable remote controllers confirmed on enquiry',
    link: '/controllers',
    matches: (p) => p.hardwareType === 'controller',
  },
  {
    id: 'fpv',
    label: 'Compact FPV',
    tagline: 'Compact ducted-frame FPV hardware',
    link: '/products?category=fpv',
    matches: (p) => p.category === 'fpv',
  },
  {
    id: 'commercial',
    label: 'Commercial & Industrial',
    tagline: 'Platforms for commercial and inspection workflows',
    link: '/products?category=commercial',
    matches: (p) => p.missionTag === 'commercial' || p.category === 'commercial',
  },
];

export default function ExploreCategories({ showHeading = true }) {
  const visibleCategories = CATEGORY_DEFS
    .map((category) => ({
      ...category,
      count: PRODUCTS.filter(category.matches).length,
      source: PRODUCTS.find(category.matches),
    }))
    .filter((category) => category.count > 0 && category.source);

  return (
    <section id="categories" className="mx-auto max-w-7xl scroll-mt-24 px-5 py-24 sm:px-8">
      {showHeading && (
        <SectionHeading
          eyebrow="Hardware Architecture"
          title={
            <>
              Engineered for <span className="text-cyan-400">Critical Missions.</span>
            </>
          }
          description="Browse the hardware categories currently published in the ZIPI catalog."
        />
      )}
      <div className={`grid gap-6 sm:grid-cols-2 lg:grid-cols-3 ${showHeading ? 'mt-14' : ''}`}>
        {visibleCategories.map((category, i) => (
          <motion.div
            key={category.id}
            initial={{ opacity: 0, y: 24 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: '-40px' }}
            transition={{ duration: 0.6, delay: i * 0.08 }}
          >
            <Link
              to={category.link}
              className="group relative flex h-[340px] flex-col justify-between overflow-hidden rounded-3xl border border-white/10 bg-neutral-900/60 p-7 transition-all duration-500 hover:border-cyan-400/50 hover:shadow-[0_0_30px_rgba(0,229,255,0.2)]"
            >
              {/* Background image */}
              <div className="absolute inset-0 -z-10 overflow-hidden">
                <img
                  src={category.source.image}
                  alt={CATEGORY_LABELS[category.id] || category.label}
                  loading="lazy"
                  className="h-full w-full object-cover filter brightness-50 contrast-125 transition-transform duration-700 ease-out group-hover:scale-110"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-neutral-950 via-neutral-950/60 to-transparent" />
              </div>

              {/* Top Badge */}
              <div className="flex items-center justify-between">
                <span className="rounded-full border border-white/15 bg-black/60 px-3 py-1 font-mono text-[10px] uppercase tracking-widest text-cyan-400 backdrop-blur">
                  {category.count} {category.count === 1 ? 'System' : 'Systems'}
                </span>
                <div className="flex h-9 w-9 items-center justify-center rounded-full border border-white/15 bg-white/5 text-white transition-colors duration-300 group-hover:border-cyan-400 group-hover:bg-cyan-400 group-hover:text-black">
                  <ArrowRight className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-0.5" />
                </div>
              </div>

              {/* Bottom Details */}
              <div>
                <h3 className="font-display text-2xl font-bold text-white transition-colors duration-300 group-hover:text-cyan-300">
                  {category.label}
                </h3>
                <p className="mt-2 text-xs leading-relaxed text-zinc-300 font-light line-clamp-2">
                  {category.tagline}
                </p>
              </div>
            </Link>
          </motion.div>
        ))}
      </div>
    </section>
  );
}
