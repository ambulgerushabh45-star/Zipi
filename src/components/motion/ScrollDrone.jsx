import { useEffect, useState } from 'react';
import { motion, AnimatePresence, useReducedMotion, useScroll, useSpring, useTransform } from 'framer-motion';
import DroneSilhouette from '@/components/brand/DroneSilhouette';

const DEFAULT_SECTIONS = [
  { id: 'hero-mission', code: '01', label: 'Mission Control' },
  { id: 'featured-drones', code: '02', label: 'UAV Platforms' },
  { id: 'featured-controllers', code: '03', label: 'C2 Controllers' },
  { id: 'popular-accessories', code: '04', label: 'Avionics & Spares' },
  { id: 'categories', code: '05', label: 'Architecture' },
  { id: 'sectors', code: '06', label: 'ISR vs Agri' },
  { id: 'mission-story', code: '07', label: 'Flight Workflow' },
  { id: 'featured', code: '08', label: 'Fleet Carousel' },
  { id: 'reliability', code: '09', label: 'Reliability' },
  { id: 'deploy-cta', code: '10', label: 'Fleet Config' },
];

/**
 * Floating mini UAV drone along the right viewport edge tied to scroll progress,
 * pausing with a contextual HUD tooltip as each Home section enters focus.
 */
export default function ScrollDrone({ sections = DEFAULT_SECTIONS }) {
  const shouldReduceMotion = useReducedMotion();
  const { scrollYProgress } = useScroll();
  const smoothProgress = useSpring(scrollYProgress, { stiffness: 180, damping: 26 });
  const topPercent = useTransform(smoothProgress, [0, 1], [16, 82]);
  const topCss = useTransform(topPercent, (v) => `${v}vh`);

  const [activeSection, setActiveSection] = useState(sections[0]);
  const [showTooltip, setShowTooltip] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof IntersectionObserver === 'undefined') return;

    let tooltipTimeout;
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio);
        if (visible.length > 0) {
          const match = sections.find((s) => s.id === visible[0].target.id);
          if (match) {
            setActiveSection((prev) => {
              if (prev?.id !== match.id) {
                setShowTooltip(true);
                window.clearTimeout(tooltipTimeout);
                tooltipTimeout = window.setTimeout(() => setShowTooltip(false), 1800);
              }
              return match;
            });
          }
        }
      },
      { threshold: [0.25, 0.55], rootMargin: '-15% 0px -35% 0px' }
    );

    sections.forEach((sec) => {
      const el = document.getElementById(sec.id);
      if (el) observer.observe(el);
    });

    return () => {
      observer.disconnect();
      window.clearTimeout(tooltipTimeout);
    };
  }, [sections]);

  if (shouldReduceMotion) return null;

  const scrollToNext = () => {
    const idx = sections.findIndex((s) => s.id === activeSection?.id);
    const next = sections[(idx + 1) % sections.length];
    const target = document.getElementById(next.id);
    target?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed right-3 xl:right-5 top-0 bottom-0 z-30 hidden lg:block w-12"
    >
      {/* Vertical flight corridor line */}
      <div className="absolute right-4 top-[16vh] bottom-[16vh] w-px bg-gradient-to-b from-transparent via-[#00C8E8]/25 to-transparent" />

      {/* Section waypoint ticks */}
      {sections.map((sec, idx) => {
        const topPct = 16 + (idx / Math.max(1, sections.length - 1)) * 66;
        const isCurrent = activeSection?.id === sec.id;
        return (
          <div
            key={sec.id}
            style={{ top: `${topPct}vh` }}
            className={`absolute right-[13px] h-1.5 w-1.5 rounded-full transition-all duration-300 ${
              isCurrent
                ? 'scale-150 bg-[#00C8E8] shadow-[0_0_8px_#00C8E8]'
                : 'bg-[#AAB7C6]/25'
            }`}
          />
        );
      })}

      {/* Gliding scroll drone */}
      <motion.div
        style={{ top: topCss }}
        className="pointer-events-auto absolute right-0 -translate-y-1/2 flex items-center gap-2"
        onMouseEnter={() => setShowTooltip(true)}
        onMouseLeave={() => setShowTooltip(false)}
      >
        <AnimatePresence>
          {showTooltip && activeSection && (
            <motion.div
              initial={{ opacity: 0, x: 8, scale: 0.94 }}
              animate={{ opacity: 1, x: 0, scale: 1 }}
              exit={{ opacity: 0, x: 8, scale: 0.94 }}
              transition={{ duration: 0.18 }}
              className="whitespace-nowrap rounded-xl border border-[#00C8E8]/40 bg-[#080F1B]/95 px-3 py-1.5 font-mono text-[10px] tracking-wider text-[#F5F8FC] shadow-[0_8px_24px_rgba(0,0,0,0.55)] backdrop-blur-md"
            >
              <span className="text-[#00C8E8] font-bold">{activeSection.code} //</span>{' '}
              <span>{activeSection.label.toUpperCase()}</span>
            </motion.div>
          )}
        </AnimatePresence>

        <button
          type="button"
          onClick={scrollToNext}
          tabIndex={-1}
          title={`Next sector (${activeSection?.label || 'Mission Control'})`}
          className="flex h-9 w-9 items-center justify-center rounded-full border border-[#00C8E8]/40 bg-[#080F1B]/90 shadow-[0_0_16px_rgba(0,200,232,0.28)] backdrop-blur-md transition hover:scale-110 hover:border-[#00C8E8]"
        >
          <DroneSilhouette className="h-7 w-7" navColor="#00C8E8" />
        </button>
      </motion.div>
    </div>
  );
}
