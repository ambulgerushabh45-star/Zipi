/**
 * "Colour options (concept renders)" row shown under the photo stage.
 * Swatches come from the product's manifest colourways; picking one asks the
 * parent to cross-fade the stage to that colourway's views and to write the
 * choice into ?colour=. Returns null when the product has fewer than two
 * colourways (e.g. the Nano Drone), so nothing changes for it.
 */
export default function ColourOptions({ colourways, activeId, onSelect }) {
  if (!Array.isArray(colourways) || colourways.length < 2) return null;

  const active = colourways.find((colourway) => colourway.id === activeId) || colourways[0];

  return (
    <section
      aria-label="Colour options (concept renders)"
      className="zipi-card-glow mt-3 w-full min-w-0 rounded-2xl border border-cyan-400/25 bg-[#08121f]/95 p-3 shadow-[0_12px_36px_rgba(0,0,0,0.45)]"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 px-1">
        <span className="font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-cyan-300">
          Colour options (concept renders)
        </span>
        <span className="font-mono text-[10px] uppercase tracking-wider text-slate-400">
          {active?.name}
        </span>
      </div>
      <div
        role="radiogroup"
        aria-label="Colour options (concept renders)"
        className="mt-2 flex min-w-0 flex-wrap gap-2"
      >
        {colourways.map((colourway) => {
          const isActive = colourway.id === activeId;
          const palette = Array.isArray(colourway.palette) ? colourway.palette.filter(Boolean) : [];
          const swatch =
            palette.length > 0
              ? `linear-gradient(135deg, ${palette.join(', ')})`
              : 'linear-gradient(135deg, #00c8e8, #0ea5e9)';
          return (
            <button
              key={colourway.id}
              type="button"
              role="radio"
              aria-checked={isActive}
              onClick={() => onSelect?.(colourway.id)}
              className={`zipi-press inline-flex min-h-11 min-w-11 items-center gap-2 rounded-xl border px-3 py-2 text-left transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300 ${
                isActive
                  ? 'border-cyan-300 bg-cyan-300/15 shadow-[0_0_18px_rgba(0,200,232,0.3)]'
                  : 'border-white/10 bg-white/[0.04] hover:border-cyan-400/50'
              }`}
            >
              <span
                aria-hidden="true"
                className="h-6 w-6 shrink-0 rounded-full border border-white/30"
                style={{ background: swatch }}
              />
              <span
                className={`text-xs font-bold uppercase tracking-wider ${
                  isActive ? 'text-cyan-200' : 'text-slate-200'
                }`}
              >
                {colourway.name}
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
