import { useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { X } from 'lucide-react';
import { useFocusTrap } from '@/hooks/useFocusTrap';
import SocialLinks from '@/components/about/SocialLinks';

/**
 * Intern profile card. Same dark-glass language as PersonCard (dark panel,
 * hairline border, rounded corners, cyan hover glow) but portrait: certificate
 * banner on top, circular photo overlapping it, then name + role, social links
 * and the certificate button. Every field except `id` may be empty — empty
 * values simply do not render.
 *
 * The card grows with its content (no fixed height) and stretches to the row's
 * equal height, with the button row pinned to the bottom.
 *
 * `showExtras` (default false) opts back into the extra profile lines
 * (College/Field/Location/Duration), the details paragraph, the skill chips and
 * the "Details to be added" placeholder — the data fields are still read when
 * it is true, so extras can be turned on later without rewriting the card.
 */

const DETAIL_FIELDS = [
  { key: 'college', label: 'College' },
  { key: 'field', label: 'Field' },
  { key: 'location', label: 'Location' },
  { key: 'duration', label: 'Duration' },
];

const text = (value) => (typeof value === 'string' ? value.trim() : '');

/**
 * Faint certificate drawing used when an entry has no certificate image.
 * Sized to ~70% of the banner height and centered in the upper part of the
 * banner, so it stays fully above the avatar that overlaps the banner's bottom
 * edge; the banner clips it (overflow-hidden) and the avatar paints above it.
 */
function CertificateArtwork() {
  return (
    <div
      className="absolute inset-0 overflow-hidden bg-[#0a1524]"
      aria-hidden="true"
    >
      <div className="absolute inset-x-0 top-0 flex h-[70%] items-center justify-center">
        <svg viewBox="0 0 200 118" className="h-full w-auto max-w-[78%]" fill="none">
          {/* double border frame */}
          <rect x="4" y="4" width="192" height="88" rx="4" stroke="rgba(170,183,198,0.35)" strokeWidth="2" />
          <rect x="11" y="11" width="178" height="74" rx="3" stroke="rgba(170,183,198,0.18)" strokeWidth="1" />
          {/* thin text lines */}
          <path d="M30 34 H118" stroke="rgba(170,183,198,0.3)" strokeWidth="3" strokeLinecap="round" />
          <path d="M30 46 H150" stroke="rgba(170,183,198,0.2)" strokeWidth="2" strokeLinecap="round" />
          <path d="M30 58 H132" stroke="rgba(170,183,198,0.14)" strokeWidth="2" strokeLinecap="round" />
          {/* small seal */}
          <circle cx="161" cy="62" r="13" stroke="rgba(0,200,232,0.4)" strokeWidth="2" />
          <circle cx="161" cy="62" r="7" stroke="rgba(0,200,232,0.25)" strokeWidth="1.5" />
          {/* caption kept inside the drawing so nothing extends below it */}
          <text
            x="100"
            y="110"
            textAnchor="middle"
            fontFamily="'Courier New', monospace"
            fontSize="10"
            letterSpacing="3.5"
            fill="#64748b"
            fillOpacity="0.9"
          >
            CERTIFICATE
          </text>
        </svg>
      </div>
    </div>
  );
}

/** Head-and-shoulders silhouette used when an entry has no photo. */
function AvatarSilhouette() {
  return (
    <svg viewBox="0 0 96 96" className="h-full w-full" aria-hidden="true">
      <circle cx="48" cy="48" r="48" fill="#08121f" />
      <circle cx="48" cy="38" r="15" fill="#334155" />
      <path d="M20 86 C23 72 34 65 48 65 C62 65 73 72 76 86 Z" fill="#334155" />
    </svg>
  );
}

export default function InternCard({ intern, showExtras = false }) {
  const prefersReducedMotion = useReducedMotion();
  const [viewerOpen, setViewerOpen] = useState(false);
  const viewerRef = useRef(null);

  // Escape, focus trap, body scroll lock and focus return on close.
  useFocusTrap(viewerOpen, viewerRef, () => setViewerOpen(false));

  const person = intern || {};
  const name = text(person.name);
  const displayName = name || 'Name to be added';
  const role = text(person.role) || 'Intern';
  const avatar = text(person.avatar);
  const certificate = text(person.certificate);
  const hasCertificate = Boolean(certificate);
  const isDemo = person.demo === true;

  // Extras (detail lines, details paragraph, skill chips) render only when the
  // showExtras prop is turned on; the default card stays simple.
  const details = showExtras ? text(person.details) : '';
  const fields = showExtras
    ? DETAIL_FIELDS.map((field) => ({
        ...field,
        value: text(person[field.key]),
      })).filter((field) => field.value)
    : [];

  // Up to five skill chips; empty entries never render.
  const skills = showExtras
    ? (Array.isArray(person.skills) ? person.skills : [])
        .map((skill) => text(skill))
        .filter(Boolean)
        .slice(0, 5)
    : [];

  // Real entries without a certificate show no button at all; demo entries
  // show it disabled until a certificate file is added.
  const showCertificateButton = hasCertificate || isDemo;

  return (
    <motion.article
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: prefersReducedMotion ? 0 : 0.25, ease: 'easeOut' }}
      className="flex h-full min-h-min min-w-0 flex-col rounded-3xl border border-white/10 bg-[#0b1a2c]/90 shadow-xl transition-colors duration-300 hover:border-cyan-400/40"
    >
      {/* 16/7 banner: certificate image (dimmed, lightly blurred) or drawing */}
      <div className="relative aspect-[16/7] w-full shrink-0 overflow-hidden rounded-t-3xl bg-[#08121f]">
        {hasCertificate ? (
          <>
            <div className="absolute -inset-2 blur-[2px]">
              <img
                src={certificate}
                alt={`Certificate of ${displayName}`}
                width={1600}
                height={700}
                loading="lazy"
                decoding="async"
                className="h-full w-full object-cover object-center"
              />
            </div>
            <div
              className="absolute inset-0 bg-gradient-to-b from-black/40 via-black/45 to-black/55"
              aria-hidden="true"
            />
          </>
        ) : (
          <CertificateArtwork />
        )}

        {/* Demo marker, top-right of the banner */}
        {isDemo && (
          <span className="absolute right-3 top-3 rounded-full border border-[#00C8E8]/50 bg-[#08121f]/85 px-3 py-1 font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-[#00C8E8] shadow-[0_0_12px_rgba(0,200,232,0.25)] backdrop-blur">
            DEMO PROFILE
          </span>
        )}
      </div>

      {/* Circular photo, centered, overlapping the banner by half its height */}
      <div className="relative z-10 -mt-[42px] flex justify-center sm:-mt-12">
        <div className="h-[84px] w-[84px] overflow-hidden rounded-full border-[3px] border-cyan-400/60 bg-[#08121f] shadow-[0_0_22px_rgba(34,211,238,0.35)] sm:h-24 sm:w-24">
          {avatar ? (
            <img
              src={avatar}
              alt={`Photo of ${displayName}`}
              width={96}
              height={96}
              loading="lazy"
              decoding="async"
              className="h-full w-full object-cover"
            />
          ) : (
            <AvatarSilhouette />
          )}
        </div>
      </div>

      {/* Profile lines */}
      <div className="flex min-h-0 flex-1 flex-col items-center px-5 pb-6 pt-4 text-center">
        {name ? (
          <h3 className="break-words font-display text-xl font-bold text-[#f1f5f9]">{name}</h3>
        ) : (
          <p className="break-words font-display text-xl font-bold italic text-[#94a3b8]">
            Name to be added
          </p>
        )}

        <p className="mt-1 font-mono text-[11px] uppercase tracking-[0.18em] text-cyan-300">
          {role}
        </p>

        {showExtras && (
          <>
            {fields.length > 0 ? (
              <dl className="mt-4 flex w-full flex-col items-center gap-1.5">
                {fields.map((field) => (
                  <div
                    key={field.key}
                    className="flex flex-wrap items-baseline justify-center gap-x-2"
                  >
                    <dt className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#64748b]">
                      {field.label}
                    </dt>
                    <dd className="text-sm text-[#cbd5e1]">{field.value}</dd>
                  </div>
                ))}
              </dl>
            ) : (
              <p className="mt-4 text-sm italic text-[#64748b]">Details to be added</p>
            )}

            {details && (
              <p className="mt-3 text-sm leading-relaxed text-[#94a3b8]">{details}</p>
            )}

            {/* Up to five skill chips (wrap, never scroll sideways) */}
            {skills.length > 0 && (
              <ul className="mt-4 flex max-w-full flex-wrap items-center justify-center gap-1.5">
                {skills.map((skill) => (
                  <li
                    key={skill}
                    className="max-w-full break-words rounded-md border border-[#00C8E8]/30 bg-[#080F1B] px-2.5 py-1 font-mono text-[10px] text-[#AAB7C6]"
                  >
                    {skill}
                  </li>
                ))}
              </ul>
            )}
          </>
        )}

        {/* LinkedIn + GitHub, centered under the name and role */}
        <SocialLinks links={person.links} name={name} />

        <div className="mt-auto pt-5">
          {showCertificateButton && (
            <button
              type="button"
              onClick={() => setViewerOpen(true)}
              disabled={!hasCertificate}
              className="btn-mission-ghost px-4 py-2 text-[11px] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {hasCertificate ? 'View certificate' : 'Certificate coming soon'}
            </button>
          )}
        </div>
      </div>

      {/* Certificate lightbox */}
      <AnimatePresence>
        {viewerOpen && (
          <div className="fixed inset-0 z-[80] flex items-center justify-center p-4">
            <motion.div
              className="absolute inset-0 bg-black/85 backdrop-blur-sm"
              initial={prefersReducedMotion ? false : { opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: prefersReducedMotion ? 0 : 0.2, ease: 'easeOut' }}
              onClick={() => setViewerOpen(false)}
              aria-hidden="true"
            />
            <motion.div
              ref={viewerRef}
              role="dialog"
              aria-modal="true"
              aria-label={`Certificate of ${displayName}`}
              initial={prefersReducedMotion ? false : { opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.97 }}
              transition={{ duration: prefersReducedMotion ? 0 : 0.22, ease: [0.22, 1, 0.36, 1] }}
              className="relative flex max-h-[92vh] w-auto max-w-[90vw] flex-col items-center overflow-y-auto overflow-x-hidden rounded-2xl border border-white/15 bg-[#08121f] p-4 shadow-[0_0_50px_rgba(0,0,0,0.9)]"
            >
              <div className="flex w-full items-center justify-between gap-4 pb-3">
                <span className="font-mono text-[10px] uppercase tracking-[0.25em] text-[#00C8E8]">
                  Certificate
                </span>
                <button
                  type="button"
                  data-autofocus="true"
                  onClick={() => setViewerOpen(false)}
                  aria-label="Close certificate"
                  className="rounded-full border border-white/10 bg-[#101B2B]/90 p-2.5 text-[#AAB7C6] outline-none transition hover:border-[#00C8E8] hover:text-white focus-visible:ring-2 focus-visible:ring-[#00C8E8]"
                >
                  <X className="h-5 w-5" aria-hidden="true" />
                </button>
              </div>

              {certificate && (
                <img
                  src={certificate}
                  alt={`Certificate of ${displayName}`}
                  width={1600}
                  height={1200}
                  loading="lazy"
                  decoding="async"
                  className="h-auto max-h-[85vh] w-auto max-w-full rounded-lg object-contain"
                />
              )}

              <p className="mt-3 max-w-full break-words text-center font-display text-sm font-bold text-[#f1f5f9]">
                {name || (
                  <span className="font-normal italic text-[#94a3b8]">Name to be added</span>
                )}
              </p>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </motion.article>
  );
}
