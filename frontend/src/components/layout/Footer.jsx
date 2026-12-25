import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, Mail, Shield, Sprout, Loader2, AlertCircle } from 'lucide-react';
import { CATEGORY_LABELS } from '@/data/products';
import { useAuth } from '@/context/AuthContext';

const HARDWARE_CATEGORIES = ['uav-drones', 'controllers', 'gcs', 'avionics'];
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export default function Footer({ onReplayIntro }) {
  const { user } = useAuth();
  const isVerifiedUser = Boolean(user?.email && user?.emailVerified !== false);

  const [newsletterEmail, setNewsletterEmail] = useState(() => (isVerifiedUser ? user.email : ''));
  const [website, setWebsite] = useState(''); // honeypot
  const [emailError, setEmailError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [subscribed, setSubscribed] = useState(false);
  const [zuluTime, setZuluTime] = useState('');

  useEffect(() => {
    if (isVerifiedUser) {
      setNewsletterEmail(user.email);
      setEmailError('');
    }
  }, [isVerifiedUser, user?.email]);

  useEffect(() => {
    const updateTime = () => {
      const now = new Date();
      setZuluTime(now.toISOString().slice(11, 19) + 'Z');
    };
    updateTime();
    const interval = setInterval(updateTime, 1000);
    return () => clearInterval(interval);
  }, []);

  const handleSubscribe = async (e) => {
    e.preventDefault();
    if (isSubmitting || subscribed) return;

    // Honeypot check: silently show fake success without sending network calls
    if (website.trim().length > 0) {
      setSubscribed(true);
      return;
    }

    const trimmed = (isVerifiedUser ? user.email : newsletterEmail).trim();
    if (!EMAIL_REGEX.test(trimmed) || trimmed.length > 160) {
      setEmailError('Please enter a valid email address.');
      return;
    }

    setEmailError('');
    setIsSubmitting(true);

    // For now, just show success - in production this would POST to /api/inquiries with type 'newsletter'
    try {
      setSubscribed(true);
    } catch (err) {
      setEmailError(err?.message || 'Unable to process request right now.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const triggerReplay = () => {
    if (onReplayIntro) {
      onReplayIntro();
    }
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('zipi:replay-intro'));
    }
  };

  return (
    <footer
      id="support"
      className="relative mt-16 scroll-mt-24 overflow-hidden border-t border-white/10 bg-[#050b14] text-[#f1f5f9]"
    >
      <div className="pointer-events-none absolute -top-40 left-1/2 h-80 w-[60rem] -translate-x-1/2 rounded-full bg-cyan-400/10 blur-3xl" />

      <div className="relative mx-auto max-w-7xl px-5 pb-12 pt-16 sm:px-8">
        {/* Mission Briefings Band */}
        <div className="mb-14 rounded-3xl border border-white/10 bg-[#0b1a2c]/70 p-6 sm:p-8 backdrop-blur-xl">
          <div className="grid gap-6 lg:grid-cols-12 lg:items-center">
            <div className="lg:col-span-6 space-y-2">
              <span className="font-mono text-[11px] font-bold uppercase tracking-[0.22em] text-cyan-300">
                MISSION BRIEFINGS
              </span>
              <h3 className="font-display text-2xl font-extrabold text-[#f1f5f9]">
                Stay updated on firmware releases &amp; fleet platforms
              </h3>
              <p className="text-xs sm:text-sm text-[#94a3b8]">
                Receive quarterly technical notes on non-weaponized ISR payloads, RTK agronomy tools, and controller updates.
              </p>
            </div>

            <div className="lg:col-span-6">
              {subscribed ? (
                <div
                  role="status"
                  className="flex items-center gap-3 rounded-2xl border border-[#34d399]/40 bg-[#34d399]/10 px-4 py-3.5 text-xs sm:text-sm text-[#34d399]"
                >
                  <CheckCircle2 className="h-5 w-5 shrink-0" />
                  <span>Subscribed to ZIPI Drones &amp; Controls technical briefings.</span>
                </div>
              ) : (
                <form onSubmit={handleSubscribe} noValidate className="space-y-2">
                  {/* Hidden honeypot */}
                  <div
                    aria-hidden="true"
                    className="pointer-events-none fixed -left-[9999px] h-0 w-0 overflow-hidden opacity-0"
                  >
                    <label htmlFor="footer-website">Website</label>
                    <input
                      id="footer-website"
                      name="website"
                      type="text"
                      tabIndex={-1}
                      autoComplete="off"
                      value={website}
                      onChange={(e) => setWebsite(e.target.value)}
                    />
                  </div>

                  <div className="flex flex-col sm:flex-row gap-3">
                    <div className="relative flex-1">
                      <label htmlFor="footer-briefing-email" className="sr-only">
                        Work email for mission briefings
                      </label>
                      <Mail className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#94a3b8]" />
                      <input
                        id="footer-briefing-email"
                        type="email"
                        required
                        autoComplete="email"
                        readOnly={isVerifiedUser}
                        aria-readonly={isVerifiedUser ? 'true' : undefined}
                        value={newsletterEmail}
                        onChange={(e) => {
                          setNewsletterEmail(e.target.value);
                          if (emailError) setEmailError('');
                        }}
                        placeholder="operator@organization.com"
                        className={`min-h-[44px] w-full rounded-xl border border-white/10 bg-[#050b14]/80 pl-10 pr-4 text-sm text-[#f1f5f9] placeholder-[#94a3b8] outline-none focus:border-cyan-400 focus:ring-2 focus:ring-cyan-400/40 ${isVerifiedUser ? 'opacity-80 cursor-not-allowed' : ''
                          }`}
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={isSubmitting || subscribed}
                      className="btn-mission-primary min-h-[44px] shrink-0"
                    >
                      {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
                      <span>{isSubmitting ? 'Sending...' : 'Subscribe'}</span>
                    </button>
                  </div>

                  {isVerifiedUser && (
                    <p className="text-[11px] font-mono text-emerald-300/90">
                      Signed in as verified operator ({user.email}) — code verification skipped.
                    </p>
                  )}

                  {emailError && (
                    <p role="alert" className="flex items-center gap-1.5 text-xs text-red-400">
                      <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                      <span>{emailError}</span>
                    </p>
                  )}
                </form>
              )}
            </div>
          </div>
        </div>

        <div className="grid gap-12 md:grid-cols-12">
          <div className="md:col-span-4 flex flex-col items-center text-center md:items-start md:text-left">
            <Link
              to="/"
              aria-label="ZIPI home"
              className="flex items-start gap-2 rounded-2xl px-4 py-3 transition-colors hover:bg-white/[0.09]"
              style={{
                backgroundColor: 'rgba(255, 255, 255, 0.06)',
                border: '1px solid rgba(255, 255, 255, 0.14)',
              }}
            >
              <div className="flex flex-col items-center md:items-start gap-2">
                <img
                  src="/zipi-mark-transparent.webp"
                  alt="ZIPI"
                  width="56"
                  height="56"
                  loading="lazy"
                  decoding="async"
                  style={{ width: 'auto', height: '56px' }}
                />
                <span className="text-[28px] md:text-[32px] font-bold text-[rgb(245,248,252)]">ZIPI</span>
                <span className="text-[12px] md:text-[13px] font-normal text-[rgb(0,200,232)] mt-0.5 block capitalize tracking-[0.25em]">INNOVATION</span>
              </div>
            </Link>
            <p className="mt-5 max-w-xs text-sm leading-relaxed text-[#94a3b8]">
              Autonomous unmanned aerial vehicles, daylight controllers, and command stations engineered for non-weaponized ISR, precision agriculture, and industrial operations.
            </p>
            <div className="mt-6 flex items-center gap-3 text-xs font-mono text-[#94a3b8]">
              <span className="flex items-center gap-1.5 text-[#60a5fa]">
                <Shield className="h-3.5 w-3.5" />
                <span>DEFENCE ISR</span>
              </span>
              <span>&bull;</span>
              <span className="flex items-center gap-1.5 text-[#4ade80]">
                <Sprout className="h-3.5 w-3.5" />
                <span>PRECISION AG</span>
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-8 min-[420px]:grid-cols-2 md:col-span-8 md:grid-cols-3">
            <FooterColumn title="Specialized Sectors">
              <Link to="/defence" className="text-[#94a3b8] transition hover:text-[#60a5fa] py-0.5">
                Defence &amp; Security
              </Link>
              <Link to="/agriculture" className="text-[#94a3b8] transition hover:text-[#4ade80] py-0.5">
                Precision Agriculture
              </Link>
              <Link to="/products?category=commercial" className="text-[#94a3b8] transition hover:text-[#f1f5f9] py-0.5">
                Commercial &amp; Industrial
              </Link>
              <Link to="/products" className="text-[#94a3b8] transition hover:text-[#f1f5f9] py-0.5">
                Complete Fleet Catalog
              </Link>
            </FooterColumn>

            <FooterColumn title="Hardware Architecture">
              {HARDWARE_CATEGORIES.map((c) => (
                <Link
                  key={c}
                  to={c === 'controllers' ? '/controllers' : `/products?category=${c}`}
                  className="text-[#94a3b8] transition hover:text-cyan-300 py-0.5"
                >
                  {CATEGORY_LABELS[c] || c}
                </Link>
              ))}
              <Link to="/accessories?category=accessories" className="text-[#94a3b8] transition hover:text-cyan-300 py-0.5">
                Accessories &amp; Modules
              </Link>
            </FooterColumn>

            <FooterColumn title="Operations & Support">
              <Link to="/about" className="text-[#94a3b8] transition hover:text-[#f1f5f9] py-0.5">
                About ZIPI Drones &amp; Controls
              </Link>
              <Link to="/contact" className="text-[#94a3b8] transition hover:text-[#f1f5f9] py-0.5">
                Support &amp; Tenders Desk
              </Link>
              <Link to="/checkout" className="text-[#94a3b8] transition hover:text-[#f1f5f9] py-0.5">
                Secure Procurement
              </Link>
              <Link to="/wishlist" className="text-[#94a3b8] transition hover:text-[#f1f5f9] py-0.5">
                Saved Fleet Platforms
              </Link>
            </FooterColumn>
          </div>
        </div>

        {/* Quick Actions Row */}
        <div className="mt-8 flex flex-wrap items-center justify-end gap-4 text-xs font-mono text-[#94a3b8]">
          <button
            type="button"
            onClick={triggerReplay}
            className="flex items-center gap-1.5 text-[#00C8E8] transition hover:text-white hover:underline"
            title="Replay ZIPI Cinematic Intro"
          >
            <span>↺</span>
            <span>Replay Cinematic Intro</span>
          </button>
          <Link
            to="/products"
            className="text-cyan-300 transition hover:text-cyan-200 hover:underline"
          >
            Explore Complete Fleet &rarr;
          </Link>
        </div>

        {/* Bottom Copyright, Phone & Square Social Icon Bar */}
        <div className="mt-4 flex flex-col items-center justify-between gap-4 border-t border-white/10 pt-6 text-xs text-[#94a3b8] lg:flex-row">
          <p className="text-center lg:text-left">
            &copy; {new Date().getFullYear()} ZIPI Innovation Pvt. Ltd. Made in India. Made for the World.
          </p>

          <a
            href="tel:+918260609541"
            className="inline-flex items-center gap-2 font-mono text-[#cbd5e1] transition hover:text-cyan-300"
          >
            <svg viewBox="0 0 24 24" fill="currentColor" className="h-3.5 w-3.5 text-[#94a3b8]" aria-hidden="true">
              <path d="M6.62 10.79a15.05 15.05 0 0 0 6.59 6.59l2.2-2.2a1 1 0 0 1 1.01-.24c1.12.37 2.33.57 3.58.57a1 1 0 0 1 1 1V20a1 1 0 0 1-1 1A17 17 0 0 1 3 4a1 1 0 0 1 1-1h3.5a1 1 0 0 1 1 1c0 1.25.2 2.46.57 3.58a1 1 0 0 1-.25 1.01l-2.2 2.2z" />
            </svg>
            <span>+91 82606 09541</span>
          </a>

          <div className="flex flex-wrap items-center justify-center gap-2" role="group" aria-label="Social media and website links">
            <FooterSocialIcon
              href="https://wa.me/918260609541"
              label="WhatsApp"
              title="WhatsApp (+91 82606 09541)"
            >
              <svg viewBox="0 0 24 24" fill="currentColor" className="h-4 w-4" aria-hidden="true">
                <path d="M12 2a10 10 0 0 0-8.66 15l-1.2 4.38 4.5-1.18A10 10 0 1 0 12 2zm5.2 14.1c-.22.62-1.27 1.18-1.75 1.25-.45.07-1.02.1-1.65-.1-.38-.12-.88-.28-1.52-.56-2.67-1.15-4.42-3.85-4.55-4.03-.13-.18-1.08-1.44-1.08-2.75s.68-1.95.92-2.22c.24-.27.53-.33.7-.33h.5c.16 0 .38-.06.6.45.22.53.75 1.83.82 1.96.07.13.11.29.02.47-.09.18-.13.29-.27.45-.13.16-.28.35-.4.47-.13.13-.27.28-.12.55.16.27.7 1.15 1.5 1.87 1.03.92 1.9 1.2 2.17 1.33.27.13.42.11.58-.07.16-.18.67-.78.85-1.05.18-.27.35-.22.6-.13.24.09 1.55.73 1.82.86.27.13.45.2.51.31.07.11.07.64-.15 1.26z" />
              </svg>
            </FooterSocialIcon>

            <FooterSocialIcon label="Facebook" title="Facebook link to be added">
              <svg viewBox="0 0 24 24" fill="currentColor" className="h-4 w-4" aria-hidden="true">
                <path d="M12 2a10 10 0 0 0-1.56 19.88v-6.99H7.9V12h2.54V9.8c0-2.5 1.49-3.89 3.77-3.89 1.09 0 2.24.2 2.24.2v2.46h-1.26c-1.24 0-1.63.77-1.63 1.56V12h2.78l-.44 2.89h-2.34v6.99A10 10 0 0 0 12 2z" />
              </svg>
            </FooterSocialIcon>

            <FooterSocialIcon label="Instagram" title="Instagram link to be added">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4" aria-hidden="true">
                <rect width="18" height="18" x="3" y="3" rx="5" ry="5" />
                <circle cx="12" cy="12" r="4" />
                <circle cx="17.2" cy="6.8" r="0.9" fill="currentColor" stroke="none" />
              </svg>
            </FooterSocialIcon>

            <FooterSocialIcon label="YouTube" title="YouTube link to be added">
              <svg viewBox="0 0 24 24" fill="currentColor" className="h-4 w-4" aria-hidden="true">
                <path d="M21.58 7.19a2.75 2.75 0 0 0-1.94-1.95C17.93 4.78 12 4.78 12 4.78s-5.93 0-7.64.46a2.75 2.75 0 0 0-1.94 1.95A28.7 28.7 0 0 0 2 12a28.7 28.7 0 0 0 .42 4.81 2.75 2.75 0 0 0 1.94 1.95c1.71.46 7.64.46 7.64.46s5.93 0 7.64-.46a2.75 2.75 0 0 0 1.94-1.95A28.7 28.7 0 0 0 22 12a28.7 28.7 0 0 0-.42-4.81zM10 15.1V8.9l5.2 3.1-5.2 3.1z" />
              </svg>
            </FooterSocialIcon>

            <FooterSocialIcon label="X" title="X link to be added">
              <svg viewBox="0 0 24 24" fill="currentColor" className="h-3.5 w-3.5" aria-hidden="true">
                <path d="M18.24 2H21l-6.02 6.88L22 22h-5.54l-4.34-5.67L7.15 22H4.39l6.44-7.36L2 2h5.68l3.92 5.18L18.24 2zm-.97 18.35h1.53L6.86 3.56H5.22l12.05 16.79z" />
              </svg>
            </FooterSocialIcon>

            <FooterSocialIcon
              href="https://www.linkedin.com/company/zipiinnovationprivatelimited/posts/"
              label="LinkedIn"
              title="LinkedIn — ZIPI Innovation"
            >
              <svg viewBox="0 0 24 24" fill="currentColor" className="h-4 w-4" aria-hidden="true">
                <path d="M19 3a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14zM8.34 10.67H5.67V18h2.67v-7.33zM7 6.5a1.55 1.55 0 1 0 0 3.1 1.55 1.55 0 0 0 0-3.1zM18.33 13.76c0-2.16-1.15-3.16-2.69-3.16a2.34 2.34 0 0 0-2.11 1.16v-1h-2.66V18h2.66v-4.08c0-1.08.2-2.12 1.54-2.12 1.32 0 1.33 1.24 1.33 2.19V18h2.66l-.01-4.24z" />
              </svg>
            </FooterSocialIcon>

            <FooterSocialIcon label="Pinterest" title="Pinterest link to be added">
              <svg viewBox="0 0 24 24" fill="currentColor" className="h-4 w-4" aria-hidden="true">
                <path d="M12 2a10 10 0 0 0-3.64 19.31c-.05-.82-.1-2.08.02-2.98.11-.81.7-5.16.7-5.16s-.18-.36-.18-.89c0-.83.48-1.45 1.08-1.45.51 0 .76.38.76.84 0 .51-.33 1.28-.49 1.99-.14.59.3 1.07.88 1.07 1.06 0 1.87-1.12 1.87-2.73 0-1.43-1.03-2.43-2.49-2.43-1.7 0-2.69 1.27-2.69 2.59 0 .51.2 1.06.44 1.36.05.06.06.11.04.17l-.16.66c-.03.11-.09.13-.21.08-.77-.36-1.25-1.49-1.25-2.4 0-1.95 1.42-3.75 4.09-3.75 2.15 0 3.82 1.53 3.82 3.58 0 2.13-1.35 3.85-3.22 3.85-.63 0-1.22-.33-1.42-.71l-.39 1.48c-.14.54-.52 1.22-.77 1.63A10 10 0 1 0 12 2z" />
              </svg>
            </FooterSocialIcon>

            <FooterSocialIcon
              href="https://zipidrone.com/"
              label="ZIPI Website"
              title="Visit zipidrone.com"
            >
              <img
                src="/zipi-mark-transparent.webp"
                alt=""
                aria-hidden="true"
                width="18"
                height="18"
                className="h-[18px] w-auto object-contain"
              />
            </FooterSocialIcon>
          </div>
        </div>
      </div>
    </footer>
  );
}

function FooterColumn({ title, children }) {
  return (
    <div className="flex flex-col gap-2.5 text-sm">
      <h4 className="mb-1 font-display text-xs font-bold uppercase tracking-[0.2em] text-cyan-300">
        {title}
      </h4>
      {children}
    </div>
  );
}

function FooterSocialIcon({ href, label, title, children }) {
  const baseClass =
    'flex h-9 w-9 items-center justify-center border border-white/15 bg-white/[0.03] text-[#94a3b8] transition';

  if (href) {
    return (
      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={label}
        title={title || label}
        className={`${baseClass} hover:border-cyan-400/60 hover:text-cyan-300 hover:shadow-[0_0_12px_rgba(0,200,232,0.28)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400`}
      >
        {children}
      </a>
    );
  }

  return (
    <button
      type="button"
      disabled
      aria-disabled="true"
      aria-label={`${label} (link to be added)`}
      title={title || `${label} link to be added`}
      className={`${baseClass} cursor-not-allowed opacity-45`}
    >
      {children}
    </button>
  );
}
