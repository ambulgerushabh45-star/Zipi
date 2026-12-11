import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Crosshair, X } from 'lucide-react';
import { getProductHotspots } from '@/lib/productMeta';

/**
 * Interactive hotspot pins overlaid on a product image.
 * Tooltips read strictly from product.specs / showcaseFeatures data.
 */
export default function ProductHotspots({ product, activeColorHex }) {
  const hotspots = getProductHotspots(product);
  const [activeId, setActiveId] = useState(null);

  if (hotspots.length === 0) return null;

  return (
    <div className="pointer-events-none absolute inset-0 z-20">
      {hotspots.map((spot) => {
        const isOpen = activeId === spot.id;
        return (
          <div
            key={spot.id}
            style={{ top: spot.top, left: spot.left }}
            className="pointer-events-auto absolute -translate-x-1/2 -translate-y-1/2"
          >
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setActiveId((prev) => (prev === spot.id ? null : spot.id));
              }}
              aria-expanded={isOpen}
              aria-label={`${spot.label} specification`}
              className={`group relative flex h-7 w-7 items-center justify-center rounded-full border transition-transform duration-200 focus-visible:ring-2 focus-visible:ring-[#00C8E8] outline-none ${
                isOpen
                  ? 'scale-110 border-[#00C8E8] bg-[#00C8E8] text-[#080F1B] shadow-[0_0_16px_rgba(0,200,232,0.8)]'
                  : 'border-[#00C8E8]/80 bg-[#080F1B]/90 text-[#00C8E8] shadow-[0_0_12px_rgba(0,200,232,0.45)] hover:scale-110'
              }`}
            >
              {!isOpen && (
                <span className="absolute inset-0 rounded-full border border-[#00C8E8]/50 animate-ping" />
              )}
              <Crosshair className="h-3.5 w-3.5" />
            </button>

            <AnimatePresence>
              {isOpen && (
                <motion.div
                  initial={{ opacity: 0, y: 6, scale: 0.94 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 6, scale: 0.94 }}
                  transition={{ duration: 0.16 }}
                  onClick={(e) => e.stopPropagation()}
                  className="absolute bottom-9 left-1/2 z-40 w-56 -translate-x-1/2 rounded-2xl border border-[#00C8E8]/50 bg-[#080F1B]/95 p-3 text-left shadow-[0_14px_34px_rgba(0,0,0,0.85)] backdrop-blur-xl"
                >
                  <div className="flex items-center justify-between border-b border-white/10 pb-1.5 mb-1.5">
                    <span className="font-mono text-[9px] font-bold uppercase tracking-wider text-[#00C8E8]">
                      {spot.tag}
                    </span>
                    <button
                      type="button"
                      onClick={() => setActiveId(null)}
                      aria-label={`Close ${spot.label} tooltip`}
                      className="rounded p-0.5 text-[#AAB7C6] hover:text-white"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </div>
                  <p className="font-display text-xs font-bold text-[#F5F8FC] flex items-center gap-1.5">
                    {activeColorHex && (
                      <span
                        className="inline-block h-2 w-2 rounded-full border border-white/30"
                        style={{ backgroundColor: activeColorHex }}
                      />
                    )}
                    <span>{spot.label}</span>
                  </p>
                  <p className="mt-1 font-mono text-[10px] leading-relaxed text-[#AAB7C6]">
                    {spot.value}
                  </p>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        );
      })}
    </div>
  );
}
