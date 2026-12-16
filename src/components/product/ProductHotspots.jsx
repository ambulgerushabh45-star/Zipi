import { useState, useRef, useEffect } from 'react';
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
  const containerRef = useRef(null);

  // Close on Escape
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && activeId) {
        setActiveId(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [activeId]);

  if (hotspots.length === 0) return null;

  // Compute card position: dock to side/corner with most free space
  const computeCardPosition = (spot) => {
    if (!containerRef.current) return { left: '50%', bottom: '100%', transform: 'translateX(-50%) translateY(-12px)' };
    const rect = containerRef.current.getBoundingClientRect();
    const markerLeft = parseFloat(spot.left) / 100 * rect.width;
    const markerTop = parseFloat(spot.top) / 100 * rect.height;

    const spaceLeft = markerLeft;
    const spaceRight = rect.width - markerLeft;
    const spaceTop = markerTop;
    const spaceBottom = rect.height - markerTop;

    const maxHorizontal = Math.max(spaceLeft, spaceRight);
    const maxVertical = Math.max(spaceTop, spaceBottom);

    if (maxHorizontal >= maxVertical) {
      if (spaceRight >= spaceLeft) {
        // Dock right
        return {
          left: `${markerLeft + 16}px`,
          top: `${Math.min(Math.max(markerTop - 140, 16), rect.height - 296)}px`,
          transform: 'none',
          connector: { x1: 0, y1: '50%', x2: '-12px', y2: '50%' },
        };
      } else {
        // Dock left
        return {
          right: `${rect.width - markerLeft + 16}px`,
          top: `${Math.min(Math.max(markerTop - 140, 16), rect.height - 296)}px`,
          transform: 'none',
          connector: { x1: '100%', y1: '50%', x2: 'calc(100% + 12px)', y2: '50%' },
        };
      }
    } else {
      if (spaceBottom >= spaceTop) {
        // Dock bottom
        return {
          left: `${Math.min(Math.max(markerLeft - 120, 16), rect.width - 256)}px`,
          top: `${markerTop + 16}px`,
          transform: 'none',
          connector: { x1: '50%', y1: 0, x2: '50%', y2: '-12px' },
        };
      } else {
        // Dock top
        return {
          left: `${Math.min(Math.max(markerLeft - 120, 16), rect.width - 256)}px`,
          bottom: `${rect.height - markerTop + 16}px`,
          transform: 'none',
          connector: { x1: '50%', y1: '100%', x2: '50%', y2: 'calc(100% + 12px)' },
        };
      }
    }
  };

  const activeSpot = hotspots.find((s) => s.id === activeId);
  const cardPosition = activeSpot ? computeCardPosition(activeSpot) : null;

  return (
    <div
      ref={containerRef}
      className="pointer-events-none absolute inset-0 z-20">
      {/* Hotspot Markers */}
      {hotspots.map((spot) => {
        const isOpen = activeId === spot.id;
        const isOtherOpen = activeId && activeId !== spot.id;
        return (
          <div
            key={spot.id}
            style={{ top: spot.top, left: spot.left }}
            className="pointer-events-auto absolute -translate-x-1/2 -translate-y-1/2">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setActiveId((prev) => (prev === spot.id ? null : spot.id));
              }}
              onMouseEnter={() => !activeId && setActiveId(spot.id)}
              onMouseLeave={() => !activeId && setActiveId(null)}
              aria-expanded={isOpen}
              aria-label={`${spot.label} specification`}
              className={`group relative flex h-7 w-7 items-center justify-center rounded-full border transition-all duration-200 focus-visible:ring-2 focus-visible:ring-[#00C8E8] outline-none ${
                isOpen
                  ? 'scale-110 border-[#00C8E8] bg-[#00C8E8] text-[#080F1B] shadow-[0_0_16px_rgba(0,200,232,0.8)] z-30'
                  : isOtherOpen
                  ? 'opacity-30 scale-90 border-white/20 bg-[#080F1B]/60 text-white/40 z-20'
                  : 'border-[#00C8E8]/80 bg-[#080F1B]/90 text-[#00C8E8] shadow-[0_0_12px_rgba(0,200,232,0.45)] hover:scale-110 z-30'
              }`}>
              {!isOpen && !isOtherOpen && (
                <span className="absolute inset-0 rounded-full border border-[#00C8E8]/50 animate-ping" />
              )}
              <Crosshair className="h-3.5 w-3.5" />
            </button>
          </div>
        );
      })}

      {/* Active Hotspot Detail Card - rendered in own stacking context ABOVE all markers */}
      <AnimatePresence>
        {activeSpot && cardPosition && (
          <motion.div
            initial={{ opacity: 0, scale: 0.94 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.94 }}
            transition={{ duration: 0.16 }}
            onClick={(e) => e.stopPropagation()}
            className="absolute z-[100] w-[220px] max-w-[280px] min-w-[220px] rounded-2xl border border-[#00C8E8]/50 bg-[#080F1B]/98 p-3 text-left shadow-[0_20px_45px_rgba(0,0,0,0.9)] backdrop-blur-xl pointer-events-auto"
            style={{
              left: cardPosition.left,
              right: cardPosition.right,
              top: cardPosition.top,
              bottom: cardPosition.bottom,
              transform: cardPosition.transform,
            }}
            role="dialog"
            aria-label={`${activeSpot.label} details`}>
            {/* Connector line to marker */}
            <svg
              className="absolute pointer-events-none"
              style={{
                width: '100%',
                height: '100%',
                position: 'absolute',
                top: 0,
                left: 0,
              }}
              preserveAspectRatio="none"
              viewBox="0 0 100 100">
              <line
                x1={cardPosition.connector.x1}
                y1={cardPosition.connector.y1}
                x2={cardPosition.connector.x2}
                y2={cardPosition.connector.y2}
                stroke="#00C8E8"
                strokeWidth="2"
                strokeDasharray="4 3"
                opacity="0.7" />
            </svg>

            <div className="flex items-center justify-between border-b border-white/10 pb-1.5 mb-1.5">
              <span className="font-mono text-[9px] font-bold uppercase tracking-wider text-[#00C8E8]">
                {activeSpot.tag}
              </span>
              <button
                type="button"
                onClick={() => setActiveId(null)}
                aria-label={`Close ${activeSpot.label} tooltip`}
                className="rounded p-0.5 text-[#AAB7C6] hover:text-white transition">
                <X className="h-3 w-3" />
              </button>
            </div>
            <p className="font-display text-xs font-bold text-[#F5F8FC] flex items-center gap-1.5 whitespace-normal leading-snug">
              {activeColorHex && (
                <span
                  className="inline-block h-2 w-2 rounded-full border border-white/30 shrink-0"
                  style={{ backgroundColor: activeColorHex }}
                />
              )}
              <span>{activeSpot.label}</span>
            </p>
            <p className="mt-1 font-mono text-[10px] leading-relaxed text-[#AAB7C6] whitespace-normal">
              {activeSpot.value}
            </p>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}