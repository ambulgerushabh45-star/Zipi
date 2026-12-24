import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { FileText, Send, X, CheckCircle2, Building2, User, Mail, Phone, AlertCircle, Loader2 } from 'lucide-react';
import { useFocusTrap } from '@/hooks/useFocusTrap';
import { useAuth } from '@/context/AuthContext';
import { submitInquiry } from '@/lib/api';
import { getProductCardImage, shouldFrameStudioPhoto } from '@/lib/productMeta';
import useImageBackdrop from '@/hooks/useImageBackdrop';
import useCutout from '@/hooks/useCutout';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export default function QuoteModal({ product, open, onClose }) {
  const modalRef = useRef(null);
  const { user } = useAuth();
  const isVerifiedUser = Boolean(user?.email && user?.emailVerified !== false);

  useFocusTrap(Boolean(open && product), modalRef, onClose);

  const [submitted, setSubmitted] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [quoteId, setQuoteId] = useState('');
  const [formError, setFormError] = useState('');
  const [formData, setFormData] = useState({
    name: '',
    organization: '',
    email: '',
    phone: '',
    quantity: '1-2 Units',
    timeline: 'Immediate (< 30 Days)',
    notes: '',
    website: '', // honeypot
  });

  useEffect(() => {
    if (isVerifiedUser) {
      setFormData((prev) => ({
        ...prev,
        email: user.email,
        name: prev.name || user.name || '',
      }));
    }
  }, [isVerifiedUser, user?.email, user?.name]);

  const validateForm = () => {
    if (!formData.name.trim() || formData.name.trim().length < 2) {
      return product?.enquiryOnly
        ? 'Name must be at least 2 characters.'
        : 'Requester name must be at least 2 characters.';
    }
    if (!formData.organization.trim() || formData.organization.trim().length < 2) {
      return product?.enquiryOnly
        ? 'Organization / company name is required (min 2 characters).'
        : 'Organization / Agency name is required (min 2 characters).';
    }
    const emailVal = (isVerifiedUser ? user.email : formData.email).trim();
    if (!EMAIL_REGEX.test(emailVal) || emailVal.length > 160) {
      return 'Please enter a valid email address.';
    }
    const digits = (formData.phone.match(/\d/g) || []).length;
    if (digits < 8) {
      return 'Contact phone number must contain at least 8 digits.';
    }
    return null;
  };

  const finalizeSubmit = async () => {
    setIsSubmitting(true);
    setFormError('');
    try {
      const emailVal = (isVerifiedUser ? user.email : formData.email).trim();
      const qtyMap = {
        '1-2 Units': 2,
        '3-5 Fleet': 5,
        '6-20 Enterprise': 10,
        '20+ Sovereign': 20,
      };
      const defaultMsg = product.enquiryOnly
        ? `Product enquiry for ${product.name} (${formData.quantity}, timeline: ${formData.timeline}).`
        : `Formal quotation request for ${product.name} (${formData.quantity}, deployment timeline: ${formData.timeline}).`;
      const message = formData.notes.trim().length >= 10
        ? formData.notes.trim().slice(0, 600)
        : defaultMsg;

      const interest =
        product.hardwareType === 'controller'
          ? 'controllers'
          : product.hardwareType === 'gcs'
            ? 'gcs'
            : product.hardwareType === 'avionics'
              ? 'avionics'
              : 'uav-drones';

      const res = await submitInquiry({
        type: product.enquiryOnly ? 'order' : 'rfp',
        name: formData.name.trim(),
        email: emailVal,
        phone: formData.phone.trim(),
        company: formData.organization.trim(),
        region: '',
        interests: [interest],
        quantity: qtyMap[formData.quantity] || 1,
        sector: product.missionTag === 'agriculture' ? 'agriculture' : 'defence',
        timeline: 'Within 1 month',
        product: product.id,
        productName: product.name,
        productSku: product.id,
        message,
        consent: true,
        website: formData.website || '',
      });

      setQuoteId(res?.ref || `ZP-${Math.floor(100000 + Math.random() * 900000)}`);
      setSubmitted(true);
    } catch (err) {
      setFormError(
        err?.message ||
          (product.enquiryOnly
            ? 'Unable to send enquiry right now.'
            : 'Unable to submit quotation request right now.')
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isSubmitting || submitted) return;

    // Honeypot check
    if (formData.website.trim().length > 0) {
      setQuoteId(`ZP-${Math.floor(100000 + Math.random() * 900000)}`);
      setSubmitted(true);
      return;
    }

    const err = validateForm();
    if (err) {
      setFormError(err);
      return;
    }

    setFormError('');
    await finalizeSubmit();
  };

  const handleReset = () => {
    setSubmitted(false);
    setFormError('');
    onClose();
  };

  // Single preview used by every card surface; the enquiry thumbnail follows
  // it so the modal shows the same photo as the catalog cards. Hooks run
  // unconditionally (before the early return below).
  const thumbSrc = product ? getProductCardImage(product) || product.image || '' : '';
  // White studio photos get the framed studio card so the thumbnail never
  // reads as a raw white box inside the dark modal, then swap for their
  // runtime cutout — the same cached cutout the catalog cards use — so they
  // sit straight on the dark modal; a failed quality check keeps the card.
  const thumbBackdrop = useImageBackdrop(thumbSrc);
  const thumbFramed = shouldFrameStudioPhoto(thumbSrc, undefined, thumbBackdrop);
  const thumbCutout = useCutout(thumbSrc, thumbFramed);
  const thumbShowingCutout = thumbFramed && Boolean(thumbCutout.url);
  const thumbShownSrc = thumbShowingCutout ? thumbCutout.url : thumbSrc;

  if (!product) return null;
  const isEnquiryOnly = Boolean(product.enquiryOnly);

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[95] flex items-end justify-center p-0 sm:items-center sm:p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="absolute inset-0 bg-black/80 backdrop-blur-md"
          />

          <motion.div
            ref={modalRef}
            role="dialog"
            aria-modal="true"
            aria-label={isEnquiryOnly ? `Send an enquiry for ${product.name}` : `Request quotation for ${product.name}`}
            initial={{ opacity: 0, scale: 0.95, y: 16 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 16 }}
            className="relative w-full max-w-2xl overflow-y-auto rounded-t-3xl border border-cyan-500/30 bg-neutral-950 p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] text-white shadow-[0_0_50px_rgba(0,229,255,0.25)] max-h-[90dvh] outline-none sm:rounded-3xl sm:p-8"
          >
            <button
              type="button"
              onClick={handleReset}
              className="absolute right-5 top-5 flex h-11 w-11 items-center justify-center rounded-full text-zinc-400 hover:bg-white/10 hover:text-white transition"
              aria-label="Close quote modal"
            >
              <X className="h-5 w-5" />
            </button>

            {submitted ? (
              <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} className="py-8 text-center">
                <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full border border-cyan-400/50 bg-cyan-950/70 text-cyan-400 shadow-[0_0_30px_rgba(0,229,255,0.4)]">
                  <CheckCircle2 className="h-9 w-9" />
                </div>

                <span className="mt-5 inline-block rounded-full border border-cyan-500/40 bg-cyan-950/50 px-3 py-1 font-mono text-xs uppercase tracking-widest text-cyan-300">
                  {isEnquiryOnly
                    ? `Enquiry Sent // Reference ${quoteId}`
                    : `RFP Transmitted // Ticket ${quoteId}`}
                </span>

                <h3 className="mt-3 font-display text-2xl font-bold text-white">
                  {isEnquiryOnly ? 'Enquiry Received' : 'Quotation Request Received'}
                </h3>

                <p className="mx-auto mt-3 max-w-md text-sm text-zinc-300 leading-relaxed font-light">
                  {isEnquiryOnly ? (
                    <>
                      Thank you, <strong className="text-white">{formData.name}</strong>. Your enquiry for the{' '}
                      <strong className="text-cyan-300">{product.name}</strong> ({formData.quantity}) has been recorded.
                    </>
                  ) : (
                    <>
                      Thank you, <strong className="text-white">{formData.name}</strong>. Our ZIPI Drones &amp; Controls procurement specialists have received your request for the{' '}
                      <strong className="text-cyan-300">{product.name}</strong> ({formData.quantity}).
                    </>
                  )}
                </p>

                <div className="mx-auto mt-6 max-w-md rounded-2xl border border-white/10 bg-white/5 p-4 text-left font-mono text-xs text-zinc-400">
                  <div className="flex justify-between py-1 border-b border-white/5">
                    <span>Target Organization:</span>
                    <span className="text-white">{formData.organization}</span>
                  </div>
                  <div className="flex justify-between py-1 border-b border-white/5">
                    <span>Contact Channel:</span>
                    <span className="text-white">{formData.email}</span>
                  </div>
                  <div className="flex justify-between py-1">
                    <span>Response Window:</span>
                    <span className={isEnquiryOnly ? 'text-white' : 'text-cyan-400'}>
                      {isEnquiryOnly ? 'To be confirmed' : '< 4 Business Hours'}
                    </span>
                  </div>
                </div>

                <div className="mt-8 flex justify-center">
                  <button
                    type="button"
                    onClick={handleReset}
                    className="min-h-[44px] rounded-full border border-cyan-400 bg-cyan-400/20 px-8 py-3 text-xs font-bold uppercase tracking-wider text-cyan-300 hover:bg-cyan-400 hover:text-black transition"
                  >
                    Return to Hardware Fleet
                  </button>
                </div>
              </motion.div>
            ) : (
              <div>
                <div className="flex items-center gap-2 mb-3 pr-10">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-cyan-500/40 bg-cyan-950/60 text-cyan-400">
                    <FileText className="h-5 w-5" />
                  </div>
                  <div>
                    <span className="text-[10px] font-mono uppercase tracking-[0.25em] text-cyan-400">
                      {isEnquiryOnly ? 'Product Enquiry' : 'Enterprise & Defence Procurement'}
                    </span>
                    <h3 className="text-xl sm:text-2xl font-bold font-display text-white">
                      {isEnquiryOnly ? 'Send Product Enquiry' : 'Request Formal Quotation'}
                    </h3>
                  </div>
                </div>

                <div className="mt-4 flex items-center gap-4 rounded-2xl border border-white/10 bg-white/[0.04] p-3.5">
                  <img
                    src={thumbShownSrc}
                    alt={product.name}
                    className={`shrink-0 ${
                      thumbShowingCutout
                        ? 'h-16 w-16 rounded-xl border border-white/10 bg-neutral-900 object-contain zipi-cutout-in'
                        : thumbFramed
                          ? 'zipi-studio-card zipi-studio-card--sm h-16 w-16 object-contain'
                          : 'h-16 w-16 rounded-xl border border-white/10 bg-neutral-900 object-cover'
                    }`}
                  />
                  <div className="min-w-0">
                    <span className="text-[10px] font-mono uppercase tracking-widest text-cyan-300">
                      SKU: {product.id.toUpperCase()}
                    </span>
                    <h4 className="font-display font-bold text-base text-white truncate">{product.name}</h4>
                    <p className="text-xs text-zinc-400 line-clamp-1">{product.tagline}</p>
                  </div>
                </div>

                {formError && (
                  <div role="alert" className="mt-4 flex items-start gap-2 rounded-xl border border-red-500/40 bg-red-500/10 p-3 text-xs text-red-300">
                    <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-red-400" />
                    <span>{formError}</span>
                  </div>
                )}

                <form onSubmit={handleSubmit} noValidate className="mt-5 space-y-4">
                  {/* Hidden honeypot */}
                  <div
                    aria-hidden="true"
                    className="pointer-events-none fixed -left-[9999px] h-0 w-0 overflow-hidden opacity-0"
                  >
                    <label htmlFor="quote-website">Website</label>
                    <input
                      id="quote-website"
                      name="website"
                      type="text"
                      tabIndex={-1}
                      autoComplete="off"
                      value={formData.website}
                      onChange={(e) => setFormData({ ...formData, website: e.target.value })}
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label htmlFor="quote-name" className="block text-[11px] font-mono uppercase tracking-wider text-zinc-400 mb-1.5">
                        {isEnquiryOnly ? 'Full Name *' : 'Officer / Requester Name *'}
                      </label>
                      <div className="relative">
                        <User className="pointer-events-none absolute left-3 top-3.5 h-4 w-4 text-zinc-500" />
                        <input
                          id="quote-name"
                          type="text"
                          required
                          autoComplete="name"
                          value={formData.name}
                          onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                          placeholder="e.g. Alex Vance"
                          className="min-h-[44px] w-full rounded-xl border border-white/15 bg-white/5 py-2.5 pl-10 pr-4 text-sm text-white placeholder-zinc-500 focus:border-cyan-400 focus:outline-none focus:ring-1 focus:ring-cyan-400"
                        />
                      </div>
                    </div>

                    <div>
                      <label htmlFor="quote-org" className="block text-[11px] font-mono uppercase tracking-wider text-zinc-400 mb-1.5">
                        {isEnquiryOnly ? 'Organization / Company *' : 'Organization / Agency *'}
                      </label>
                      <div className="relative">
                        <Building2 className="pointer-events-none absolute left-3 top-3.5 h-4 w-4 text-zinc-500" />
                        <input
                          id="quote-org"
                          type="text"
                          required
                          autoComplete="organization"
                          value={formData.organization}
                          onChange={(e) => setFormData({ ...formData, organization: e.target.value })}
                          placeholder={isEnquiryOnly ? 'e.g. Company or team name' : 'e.g. Tactical Defense Command'}
                          className="min-h-[44px] w-full rounded-xl border border-white/15 bg-white/5 py-2.5 pl-10 pr-4 text-sm text-white placeholder-zinc-500 focus:border-cyan-400 focus:outline-none focus:ring-1 focus:ring-cyan-400"
                        />
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label htmlFor="quote-email" className="block text-[11px] font-mono uppercase tracking-wider text-zinc-400 mb-1.5">
                        {isEnquiryOnly ? 'Email *' : 'Official Email *'}
                      </label>
                      <div className="relative">
                        <Mail className="pointer-events-none absolute left-3 top-3.5 h-4 w-4 text-zinc-500" />
                        <input
                          id="quote-email"
                          type="email"
                          required
                          autoComplete="email"
                          readOnly={isVerifiedUser}
                          aria-readonly={isVerifiedUser ? 'true' : undefined}
                          value={formData.email}
                          onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                          placeholder="name@organization.com"
                          className={`min-h-[44px] w-full rounded-xl border border-white/15 bg-white/5 py-2.5 pl-10 pr-4 text-sm text-white placeholder-zinc-500 focus:border-cyan-400 focus:outline-none focus:ring-1 focus:ring-cyan-400 ${
                            isVerifiedUser ? 'opacity-80 cursor-not-allowed' : ''
                          }`}
                        />
                      </div>
                      {isVerifiedUser && (
                        <p className="mt-1 font-mono text-[10px] text-emerald-300">
                          Verified account email prefilled
                        </p>
                      )}
                    </div>

                    <div>
                      <label htmlFor="quote-phone" className="block text-[11px] font-mono uppercase tracking-wider text-zinc-400 mb-1.5">
                        {isEnquiryOnly ? 'Contact Number *' : 'Secure Contact Number *'}
                      </label>
                      <div className="relative">
                        <Phone className="pointer-events-none absolute left-3 top-3.5 h-4 w-4 text-zinc-500" />
                        <input
                          id="quote-phone"
                          type="tel"
                          required
                          autoComplete="tel"
                          value={formData.phone}
                          onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                          placeholder={isEnquiryOnly ? 'Enter contact number' : '+1 (555) 019-2834'}
                          className="min-h-[44px] w-full rounded-xl border border-white/15 bg-white/5 py-2.5 pl-10 pr-4 text-sm text-white placeholder-zinc-500 focus:border-cyan-400 focus:outline-none focus:ring-1 focus:ring-cyan-400"
                        />
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label htmlFor="quote-qty" className="block text-[11px] font-mono uppercase tracking-wider text-zinc-400 mb-1.5">
                        {isEnquiryOnly ? 'Quantity' : 'Procurement Quantity'}
                      </label>
                      <select
                        id="quote-qty"
                        value={formData.quantity}
                        onChange={(e) => setFormData({ ...formData, quantity: e.target.value })}
                        className="min-h-[44px] w-full rounded-xl border border-white/15 bg-neutral-900 py-2.5 px-3 text-sm text-white focus:border-cyan-400 focus:outline-none focus:ring-1 focus:ring-cyan-400"
                      >
                        {isEnquiryOnly ? (
                          <>
                            <option value="1-2 Units">1 - 2 Units</option>
                            <option value="3-5 Fleet">3 - 5 Units</option>
                            <option value="6-20 Enterprise">6 - 20 Units</option>
                            <option value="20+ Sovereign">20+ Units</option>
                          </>
                        ) : (
                          <>
                            <option value="1-2 Units">1 - 2 Units (Evaluation / Pilot)</option>
                            <option value="3-5 Fleet">3 - 5 Units (Squadron / Field Crew)</option>
                            <option value="6-20 Enterprise">6 - 20 Units (Enterprise Scale)</option>
                            <option value="20+ Sovereign">20+ Units (Sovereign / Agency Fleet)</option>
                          </>
                        )}
                      </select>
                    </div>

                    <div>
                      <label htmlFor="quote-timeline" className="block text-[11px] font-mono uppercase tracking-wider text-zinc-400 mb-1.5">
                        {isEnquiryOnly ? 'Timeline' : 'Deployment Timeline'}
                      </label>
                      <select
                        id="quote-timeline"
                        value={formData.timeline}
                        onChange={(e) => setFormData({ ...formData, timeline: e.target.value })}
                        className="min-h-[44px] w-full rounded-xl border border-white/15 bg-neutral-900 py-2.5 px-3 text-sm text-white focus:border-cyan-400 focus:outline-none focus:ring-1 focus:ring-cyan-400"
                      >
                        <option value="Immediate (< 30 Days)">Immediate (&lt; 30 Days)</option>
                        <option value="30-90 Days">30 - 90 Days Deployment</option>
                        <option value="Next Fiscal Quarter">Next Fiscal Quarter</option>
                        <option value="RFP / Budget Planning">RFP / Budget Planning</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <label htmlFor="quote-notes" className="block text-[11px] font-mono uppercase tracking-wider text-zinc-400 mb-1.5">
                      {isEnquiryOnly ? 'Enquiry Details' : 'Mission Scope & Custom Integration Requirements'}
                    </label>
                    <textarea
                      id="quote-notes"
                      rows={3}
                      value={formData.notes}
                      onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                      placeholder={
                        isEnquiryOnly
                          ? 'Share any questions you have about this product...'
                          : 'Specify mission operational ceiling, encryption protocols, ground control preferences, or payload integrations...'
                      }
                      className="w-full rounded-xl border border-white/15 bg-white/5 p-3 text-sm text-white placeholder-zinc-500 focus:border-cyan-400 focus:outline-none focus:ring-1 focus:ring-cyan-400"
                    />
                  </div>

                  <div className="pt-2 space-y-2.5">
                    <button
                      type="submit"
                      disabled={isSubmitting || submitted}
                      className="min-h-[44px] w-full flex items-center justify-center gap-2 rounded-xl bg-cyan-400 py-3.5 text-xs font-bold uppercase tracking-[0.2em] text-black hover:bg-cyan-300 transition-all duration-300 hover:shadow-[0_0_30px_rgba(0,229,255,0.6)] disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      {isSubmitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                      <span>
                        {isSubmitting
                          ? 'Processing...'
                          : isEnquiryOnly
                            ? 'Send Enquiry'
                            : 'Transmit Quotation Request'}
                      </span>
                    </button>
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-zinc-400">
                      <Link to={`/contact?type=order&product=${product.id}`} onClick={onClose} className="text-cyan-300 hover:underline">
                        {isEnquiryOnly ? 'Open full enquiry form →' : 'Open full Order Enquiry →'}
                      </Link>
                      {!isEnquiryOnly && (
                        <Link to={`/contact?type=dealer&product=${product.id}`} onClick={onClose} className="text-sky-300 hover:underline">
                          Dealer / Partner Enquiry →
                        </Link>
                      )}
                    </div>
                  </div>
                </form>
              </div>
            )}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
