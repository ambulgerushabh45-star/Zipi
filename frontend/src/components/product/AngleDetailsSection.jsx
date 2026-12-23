import { useEffect, useMemo, useRef, useState } from 'react';
import useStaticMode from '@/hooks/useStaticMode';

/**
 * Data-driven "Angle details" cards shared by Stage 1 (below the photo stage)
 * and Stage 2 (below the view selector). Cards follow product.views order and
 * list only the hotspot labels mapped to that view. Cards fade/slide in once
 * on scroll unless reduced motion / low-power static mode is active.
 */
export default function AngleDetailsSection({
  product,
  views: viewsOverride = null,
  activeViewId,
  onSelectView,
  idPrefix = 'product',
  className = '',
}) {
  const staticMode = useStaticMode();
  const [revealedIds, setRevealedIds] = useState(() => new Set());

  const views = useMemo(() => {
    const source = Array.isArray(viewsOverride)
      ? viewsOverride
      : Array.isArray(product?.views)
        ? product.views
        : [];
    return source.filter((view) => view && view.id && view.label);
  }, [viewsOverride, product]);

  const hotspots = useMemo(
    () => (Array.isArray(product?.hotspots) ? product.hotspots : []),
    [product]
  );

  const cards = useMemo(
    () =>
      views.map((view) => {
        const labels = [];
        const seen = new Set();
        hotspots.forEach((spot) => {
          if (!spot || spot.view !== view.id) return;
          const label = typeof spot.label === 'string' ? spot.label.trim() : '';
          if (!label || seen.has(label)) return;
          seen.add(label);
          labels.push(label);
        });
        return { view, labels };
      }),
    [hotspots, views]
  );

  const cardRefs = useRef(new Map());
  const previousActiveRef = useRef(activeViewId);

  // One-time fade/slide reveal as each card scrolls into view.
  useEffect(() => {
    if (cards.length === 0) return undefined;
    if (staticMode || typeof IntersectionObserver === 'undefined') {
      setRevealedIds(new Set(cards.map(({ view }) => view.id)));
      return undefined;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        const visibleIds = entries
          .filter((entry) => entry.isIntersecting)
          .map((entry) => entry.target.getAttribute('data-view-id'))
          .filter(Boolean);
        if (visibleIds.length === 0) return;
        setRevealedIds((prev) => {
          let changed = false;
          const next = new Set(prev);
          visibleIds.forEach((id) => {
            if (!next.has(id)) {
              next.add(id);
              changed = true;
            }
          });
          return changed ? next : prev;
        });
        entries.forEach((entry) => {
          if (entry.isIntersecting) observer.unobserve(entry.target);
        });
      },
      { threshold: 0.12, rootMargin: '0px 0px -6% 0px' }
    );
    cardRefs.current.forEach((node) => {
      if (node) observer.observe(node);
    });
    return () => observer.disconnect();
  }, [cards, staticMode]);

  useEffect(() => {
    if (previousActiveRef.current === activeViewId) return;
    previousActiveRef.current = activeViewId;
    const node = cardRefs.current.get(activeViewId);
    if (node && typeof node.scrollIntoView === 'function') {
      node.scrollIntoView({
        behavior: staticMode ? 'auto' : 'smooth',
        block: 'nearest',
        inline: 'nearest',
      });
    }
  }, [activeViewId, staticMode]);

  // Nothing to list when the product has no mapped hotspots (e.g. the ZIPI
  // Controller concept renders): the section would only repeat empty cards.
  if (cards.length === 0 || hotspots.length === 0) return null;
  const headingId = `${idPrefix}-angle-details-heading`;

  return (
    <section
      aria-labelledby={headingId}
      data-static={staticMode ? 'true' : undefined}
      className={`w-full min-w-0 ${className}`}
    >
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div className="min-w-0">
          <h2 id={headingId} className="font-display text-xl font-bold text-white sm:text-2xl">
            Angle details
          </h2>
          <p className="mt-1 text-xs leading-relaxed text-slate-400">
            Select a view to inspect the parts visible in that photo.
          </p>
        </div>
        <span className="rounded-full border border-white/10 bg-white/5 px-2.5 py-1 font-mono text-[10px] uppercase tracking-wider text-slate-300">
          {cards.length} views
        </span>
      </div>

      <ul className="mt-4 grid min-w-0 grid-cols-1 gap-3 md:grid-cols-3">
        {cards.map(({ view, labels }) => {
          const isActive = view.id === activeViewId;
          const panelId = `${idPrefix}-angle-panel-${view.id}`;
          const revealed = staticMode || revealedIds.has(view.id);
          const revealClass = staticMode
            ? ''
            : `transition-[opacity,transform] duration-500 ease-out ${
                revealed ? 'translate-y-0 opacity-100' : 'translate-y-3 opacity-0'
              }`;
          return (
            <li
              key={view.id}
              ref={(node) => {
                if (node) cardRefs.current.set(view.id, node);
                else cardRefs.current.delete(view.id);
              }}
              data-view-id={view.id}
              data-active={isActive ? 'true' : 'false'}
              className={`min-w-0 ${isActive ? 'max-md:order-first' : ''}`}
            >
              <article
                onClick={() => onSelectView?.(view.id)}
                className={`zipi-card-glow flex h-full cursor-pointer flex-col rounded-2xl border p-3 text-left sm:p-3.5 ${revealClass} ${
                  isActive
                    ? 'border-cyan-300 bg-cyan-400/10 shadow-[0_0_24px_rgba(0,200,232,0.22)]'
                    : 'border-white/10 bg-white/[0.03] hover:border-cyan-400/50'
                }`}
              >
                <h3 className="min-w-0">
                  <button
                    type="button"
                    onClick={(event) => {
                      event.stopPropagation();
                      onSelectView?.(view.id);
                    }}
                    aria-expanded={isActive}
                    aria-current={isActive ? 'true' : undefined}
                    aria-controls={panelId}
                    className="zipi-press flex min-h-11 w-full min-w-0 items-center gap-3 rounded-xl text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300 active:scale-[0.98]"
                  >
                    <span className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-white/10 bg-[#040910] p-1">
                      <img
                        src={view.src}
                        alt=""
                        aria-hidden="true"
                        loading="lazy"
                        decoding="async"
                        width="56"
                        height="56"
                        draggable="false"
                        className="h-full w-full object-contain"
                      />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-display text-base font-bold text-white">
                        {view.label}
                      </span>
                      <span className="mt-0.5 block font-mono text-[10px] uppercase tracking-wider text-cyan-300">
                        {isActive ? 'Viewing now' : 'Select view'}
                      </span>
                    </span>
                  </button>
                </h3>

                {view.caption && (
                  <p
                    title={view.caption}
                    className="mt-2 line-clamp-1 break-words text-[11px] leading-snug text-slate-400"
                  >
                    {view.caption}
                  </p>
                )}

                <div id={panelId} className="mt-3 border-t border-white/10 pt-2.5">
                  <h4 className="font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-cyan-300">
                    Visible in this view
                  </h4>
                  {labels.length > 0 ? (
                    <ul className="mt-1.5 flex min-w-0 flex-wrap gap-1.5">
                      {labels.map((label) => (
                        <li
                          key={label}
                          className="max-w-full break-words rounded-full border border-white/10 bg-[#050b14]/70 px-2 py-0.5 text-[10px] leading-snug text-slate-200"
                        >
                          {label}
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="mt-1.5 text-[11px] text-slate-400">
                      No parts are mapped for this view.
                    </p>
                  )}
                </div>
              </article>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
