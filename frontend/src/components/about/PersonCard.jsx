import { motion, useReducedMotion } from 'framer-motion';
import { ExternalLink, User } from 'lucide-react';

export default function PersonCard({ person }) {
  const prefersReducedMotion = useReducedMotion();
  const bio = typeof person.bio === 'string' ? person.bio.trim() : '';
  const links = (Array.isArray(person.links) ? person.links : [])
    .map((link) => {
      if (typeof link === 'string') {
        const href = link.trim();
        if (!href) return null;
        let label = 'Link';
        try {
          const parsed = new URL(href, 'https://zipi.local');
          label = parsed.hostname === 'zipi.local' ? 'Link' : parsed.hostname;
        } catch {
          // keep generic label
        }
        return { href, label };
      }
      if (!link || typeof link !== 'object') return null;
      const href =
        typeof link.href === 'string'
          ? link.href.trim()
          : typeof link.url === 'string'
            ? link.url.trim()
            : '';
      if (!href) return null;
      const label =
        (typeof link.label === 'string' && link.label.trim()) ||
        (typeof link.name === 'string' && link.name.trim()) ||
        `${person.name} link`;
      return { href, label };
    })
    .filter(Boolean);
  const image = person.image || null;

  return (
    <motion.article
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: prefersReducedMotion ? 0 : 0.25, ease: 'easeOut' }}
      className="flex h-full min-w-0 flex-col overflow-hidden rounded-3xl border border-white/10 bg-[#0b1a2c]/90 p-5 text-left shadow-xl transition-colors duration-300 hover:border-cyan-400/40"
    >
      {/* Fixed square image area: photo or dark silhouette placeholder */}
      <div className="relative aspect-square w-full overflow-hidden rounded-2xl border border-white/10 bg-[#08121f]">
        {image ? (
          <img
            src={image}
            alt={person.name}
            width={480}
            height={480}
            loading="lazy"
            decoding="async"
            className="h-full w-full object-cover"
          />
        ) : (
          <div
            className="flex h-full w-full items-center justify-center"
            aria-hidden="true"
          >
            <User
              className="h-20 w-20 text-slate-600/80 sm:h-24 sm:w-24"
              strokeWidth={1.15}
            />
          </div>
        )}
      </div>

      <div className="mt-5 min-w-0 flex-1">
        <h2 className="break-words font-display text-xl font-bold text-[#f1f5f9]">
          {person.name}
        </h2>
        {person.role && (
          <p className="mt-1 font-mono text-[11px] uppercase tracking-[0.18em] text-cyan-300">
            {person.role}
          </p>
        )}
        {bio && (
          <p className="mt-3 text-sm leading-relaxed text-[#94a3b8]">{bio}</p>
        )}
      </div>

      {links.length > 0 && (
        <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-white/10 pt-4">
          {links.map((link, index) => {
            const { href, label } = link;
            return (
              <a
                key={`${href}-${index}`}
                href={href}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={label}
                title={label}
                className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-white/10 bg-white/5 text-[#94a3b8] transition hover:border-cyan-400/50 hover:text-cyan-300"
              >
                <ExternalLink className="h-4 w-4" aria-hidden="true" />
              </a>
            );
          })}
        </div>
      )}
    </motion.article>
  );
}
