/**
 * LinkedIn + GitHub icon buttons for intern profiles.
 *
 * Used ONLY by InternCard — PersonCard (Founders / Team / Developers) must not
 * render social links. The brand marks are plain inline SVG (shapes matching
 * the lucide-react icons already shipped with the app): no new packages, no
 * raster assets.
 *
 * Rules:
 * - url present AND starting with "https://"  -> real <a> that opens in a new
 *   tab with aria-label "<Platform> profile of <name>".
 * - anything else (missing, empty, or any non-https scheme) -> disabled look:
 *   40% opacity, no hover glow, not focusable, title "Link to be added", and
 *   no navigation at all.
 */

const LINKEDIN_MARK = (
  <>
    <path d="M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-2-2 2 2 0 0 0-2 2v7h-4v-7a6 6 0 0 1 6-6z" />
    <rect width="4" height="12" x="2" y="9" />
    <circle cx="4" cy="4" r="2" />
  </>
);

const GITHUB_MARK = (
  <>
    <path d="M15 22v-4a4.8 4.8 0 0 0-1-3.5c3 0 6-2 6-5.5.08-1.25-.27-2.48-1-3.5.28-1.15.28-2.35 0-3.5 0 0-1 0-3 1.5-2.64-.5-5.36-.5-8 0C6 2 5 2 5 2c-.3 1.15-.3 2.35 0 3.5A5.403 5.403 0 0 0 4 9c0 3.5 3 5.5 6 5.5-.39.49-.68 1.05-.85 1.65-.17.6-.22 1.23-.15 1.85v4" />
    <path d="M9 18c-4.51 2-5-2-7-2" />
  </>
);

const INSTAGRAM_MARK = (
  <>
    <rect width="20" height="20" x="2" y="2" rx="5" ry="5" />
    <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
    <line x1="17.5" x2="17.51" y1="6.5" y2="6.5" />
  </>
);

const PLATFORMS = [
  { key: 'linkedin', label: 'LinkedIn', mark: LINKEDIN_MARK },
  { key: 'github', label: 'GitHub', mark: GITHUB_MARK },
  { key: 'instagram', label: 'Instagram', mark: INSTAGRAM_MARK },
];

/** Only strict https:// URLs are ever rendered; everything else stays disabled. */
function safeUrl(value) {
  const raw = typeof value === 'string' ? value.trim() : '';
  return raw.startsWith('https://') ? raw : null;
}

const iconCircle =
  'flex h-10 w-10 items-center justify-center rounded-full border border-white/15 bg-white/[0.04] text-[#94a3b8] transition duration-200';

export default function SocialLinks({ links, name, align = 'center', className = 'mt-5' }) {
  const source = links && typeof links === 'object' && !Array.isArray(links) ? links : {};
  const displayName = typeof name === 'string' && name.trim() ? name.trim() : 'this profile';
  const justifyClass = align === 'left' ? 'justify-start' : 'justify-center';

  return (
    <div
      className={`${className} flex flex-wrap items-center ${justifyClass} gap-3`}
      role="group"
      aria-label={`Social links for ${displayName}`}
    >
      {PLATFORMS.map(({ key, label, mark }) => {
        const url = safeUrl(source[key]);
        const ariaLabel = `${label} profile of ${displayName}`;
        const svg = (
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="h-[18px] w-[18px]"
            aria-hidden="true"
          >
            {mark}
          </svg>
        );

        if (url) {
          return (
            <a
              key={key}
              href={url}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={ariaLabel}
              title={ariaLabel}
              className="group flex h-11 w-11 items-center justify-center rounded-full outline-none transition-transform duration-150 active:scale-95 focus-visible:ring-2 focus-visible:ring-[#00C8E8] focus-visible:ring-offset-2 focus-visible:ring-offset-[#0b1a2c]"
            >
              <span
                className={`${iconCircle} group-hover:border-[#00C8E8]/60 group-hover:text-[#00C8E8] group-hover:shadow-[0_0_14px_rgba(0,200,232,0.35)]`}
              >
                {svg}
              </span>
            </a>
          );
        }

        return (
          <button
            key={key}
            type="button"
            disabled
            aria-disabled="true"
            aria-label={ariaLabel}
            title="Link to be added"
            className="flex h-11 w-11 cursor-not-allowed items-center justify-center rounded-full opacity-40 outline-none"
          >
            <span className={iconCircle}>{svg}</span>
          </button>
        );
      })}
    </div>
  );
}
