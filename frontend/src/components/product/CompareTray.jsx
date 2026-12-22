import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Award, Layers, Scale, ShoppingBag, X } from 'lucide-react';
import { Link } from 'react-router-dom';
import { CATEGORY_LABELS, PRODUCTS } from '@/data/products';
import { useShop } from '@/hooks/useShop';
import { useFocusTrap } from '@/hooks/useFocusTrap';
import { formatPrice } from '@/lib/format';
import { getProductCardImage, parseNumericMetric } from '@/lib/productMeta';
import ProductCardImage from './ProductCardImage';

const COMPARE_ROWS = [
  {
    key: 'price',
    label: 'Procurement Price',
    getValue: (p) => formatPrice(p.price, p.currency),
    getScore: (p) => p.price,
    mode: 'min',
  },
  {
    key: 'rating',
    label: 'Operator Rating',
    getValue: (p) =>
      Number.isFinite(p.rating)
        ? `${p.rating.toFixed(2)} ★ (${p.reviewCount})`
        : 'To be confirmed',
    getScore: (p) => (Number.isFinite(p.rating) ? p.rating : null),
    mode: 'max',
  },
  {
    key: 'range',
    label: 'Operational / RF Range',
    getValue: (p) => p.specs?.range || p.specs?.transmissionRange || '—',
    getScore: (p) => parseNumericMetric(p.specs?.range || p.specs?.transmissionRange || ''),
    mode: 'max',
  },
  {
    key: 'endurance',
    label: 'Flight / Battery Endurance',
    getValue: (p) => p.specs?.flightTime || p.specs?.batteryLife || '—',
    getScore: (p) => parseNumericMetric(p.specs?.flightTime || p.specs?.batteryLife || ''),
    mode: 'max',
  },
  {
    key: 'speed',
    label: 'Max Airspeed',
    getValue: (p) => p.specs?.maxSpeed || '—',
    getScore: (p) => parseNumericMetric(p.specs?.maxSpeed || ''),
    mode: 'max',
  },
  {
    key: 'weight',
    label: 'System Weight',
    getValue: (p) => p.specs?.weight || '—',
    getScore: (p) => parseNumericMetric(p.specs?.weight || ''),
    mode: 'min',
  },
  {
    key: 'payload',
    label: 'Payload / Throughput',
    getValue: (p) => p.specs?.payloadCapacity || p.specs?.dataRate || p.specs?.display || '—',
    getScore: () => null,
    mode: null,
  },
  {
    key: 'encryption',
    label: 'Encryption / Link Security',
    getValue: (p) => p.specs?.encryption || '—',
    getScore: () => null,
    mode: null,
  },
  {
    key: 'availability',
    label: 'Availability',
    getValue: (p) => p.stockStatus || (p.isQuoteRequired ? 'RFP / Made to Order' : 'In Stock'),
    getScore: () => null,
    mode: null,
  },
];

function computeBestIds(products, row) {
  if (!row.mode || products.length < 2) return new Set();
  const scored = products
    .map((p) => ({ id: p.id, score: row.getScore(p) }))
    .filter((item) => typeof item.score === 'number' && !Number.isNaN(item.score) && item.score > 0);
  if (scored.length < 2) return new Set();

  const target =
    row.mode === 'min'
      ? Math.min(...scored.map((s) => s.score))
      : Math.max(...scored.map((s) => s.score));

  const allEqual = scored.every((s) => s.score === target);
  if (allEqual) return new Set();

  return new Set(scored.filter((s) => s.score === target).map((s) => s.id));
}

export default function CompareTray() {
  const { compare, removeFromCompare, addToCart } = useShop();
  const [modalOpen, setModalOpen] = useState(false);
  const modalRef = useRef(null);

  useFocusTrap(modalOpen, modalRef, () => setModalOpen(false));

  useEffect(() => {
    const handleOpen = () => setModalOpen(true);
    window.addEventListener('zipi:open-compare', handleOpen);
    return () => window.removeEventListener('zipi:open-compare', handleOpen);
  }, []);

  const comparedProducts = useMemo(
    () => (compare || []).map((id) => PRODUCTS.find((p) => p.id === id)).filter(Boolean),
    [compare]
  );

  useEffect(() => {
    if (comparedProducts.length === 0 && modalOpen) {
      setModalOpen(false);
    }
  }, [comparedProducts.length, modalOpen]);

  return (
    <>
      {/* Sticky Bottom Compare Bar */}
      <AnimatePresence>
        {comparedProducts.length > 0 && !modalOpen && (
          <motion.div
            initial={{ y: 90, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 90, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 320, damping: 28 }}
            className="fixed bottom-[calc(1rem+env(safe-area-inset-bottom))] left-1/2 z-40 w-[calc(100%-2rem)] max-w-4xl -translate-x-1/2 rounded-2xl border border-[#00C8E8]/45 bg-[#080F1B]/95 p-3.5 shadow-[0_20px_50px_rgba(0,0,0,0.75)] backdrop-blur-xl"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex min-w-0 flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-widest text-[#00C8E8] mr-1">
                  <Scale className="h-3.5 w-3.5" />
                  <span>Compare ({comparedProducts.length}/3)</span>
                </span>
                {comparedProducts.map((p) => (
                  <div
                    key={p.id}
                    className="flex min-w-0 max-w-full items-center gap-2 rounded-full border border-white/15 bg-[#101B2B] pl-1.5 pr-2 py-1 text-xs text-[#F5F8FC]"
                  >
                    <span className="relative block h-5 w-5 overflow-hidden rounded-full bg-[#080F1B]">
                      <ProductCardImage src={getProductCardImage(p)} alt="" compact />
                    </span>
                    <span className="min-w-0 max-w-[130px] truncate font-semibold">{p.name}</span>
                    <button
                      type="button"
                      onClick={() => removeFromCompare(p.id)}
                      className="rounded-full p-0.5 text-[#AAB7C6] hover:text-red-400 transition"
                      aria-label={`Remove ${p.name} from compare`}
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </div>
                ))}
              </div>

              <div className="ml-auto flex max-w-full flex-wrap items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => compare.forEach((cid) => removeFromCompare(cid))}
                  className="whitespace-nowrap rounded-full border border-white/15 px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#AAB7C6] hover:text-white transition"
                >
                  Clear
                </button>
                <button
                  type="button"
                  onClick={() => setModalOpen(true)}
                  className="flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full bg-gradient-to-r from-[#00C8E8] to-[#55A8FF] px-4 py-1.5 text-xs font-extrabold uppercase tracking-wider text-[#080F1B] shadow-[0_0_20px_rgba(0,200,232,0.4)] hover:brightness-110 transition"
                >
                  <Layers className="h-3.5 w-3.5" />
                  <span>Compare Side-by-Side</span>
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Side-by-Side Comparison Modal */}
      <AnimatePresence>
        {modalOpen && (
          <div className="fixed inset-0 z-[95] flex items-end justify-center p-0 sm:items-center sm:p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setModalOpen(false)}
              className="absolute inset-0 bg-black/80 backdrop-blur-md"
            />
            <motion.div
              ref={modalRef}
              role="dialog"
              aria-modal="true"
              aria-label="Compare Fleet Hardware"
              initial={{ opacity: 0, scale: 0.95, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 12 }}
              className="relative max-h-[90dvh] w-full max-w-5xl overflow-y-auto rounded-t-3xl border border-[#00C8E8]/35 bg-[#080F1B] p-4 pb-[max(1rem,env(safe-area-inset-bottom))] text-[#F5F8FC] shadow-2xl outline-none sm:rounded-3xl sm:p-8"
            >
              <div className="flex items-center justify-between border-b border-white/10 pb-4">
                <div>
                  <span className="text-xs font-mono uppercase tracking-widest text-[#00C8E8]">
                    SIDE-BY-SIDE TECHNICAL MATRIX // BEST VALUE HIGHLIGHTED
                  </span>
                  <h3 className="mt-1 text-2xl font-bold font-display">Compare Fleet Hardware</h3>
                </div>
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  aria-label="Close comparison matrix"
                  className="rounded-full bg-white/10 p-2 hover:bg-white/20 text-white focus-visible:ring-2 focus-visible:ring-[#00C8E8] outline-none"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <div className="mt-6 overflow-x-auto">
                <table className="w-full text-left text-xs font-mono border-collapse">
                  <thead>
                    <tr className="border-b border-white/10">
                      <th className="py-3 px-4 text-[#AAB7C6] uppercase w-1/4">Specification</th>
                      {comparedProducts.map((p) => (
                        <th key={p.id} className="py-3 px-4 text-white font-bold align-top">
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex items-center gap-2.5">
                              <span className="relative block h-10 w-10 overflow-hidden rounded-lg border border-white/10 bg-[#101B2B]">
                                <ProductCardImage src={getProductCardImage(p)} alt={p.imageAlt || p.name} compact />
                              </span>
                              <div>
                                <Link
                                  to={`/product/${p.id}`}
                                  onClick={() => setModalOpen(false)}
                                  className="font-display text-sm font-bold text-white hover:text-[#00C8E8] block"
                                >
                                  {p.name}
                                </Link>
                                <span className="text-[10px] text-[#00C8E8] uppercase">
                                  {CATEGORY_LABELS[p.category] || p.hardwareType}
                                </span>
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => removeFromCompare(p.id)}
                              aria-label={`Remove ${p.name} from comparison`}
                              className="text-zinc-500 hover:text-red-400 p-1"
                            >
                              <X className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5">
                    {COMPARE_ROWS.map((row) => {
                      const bestIds = computeBestIds(comparedProducts, row);
                      return (
                        <tr key={row.key} className="hover:bg-white/[0.02]">
                          <td className="py-3.5 px-4 text-[#AAB7C6]">{row.label}</td>
                          {comparedProducts.map((p) => {
                            const isBest = bestIds.has(p.id);
                            return (
                              <td
                                key={p.id}
                                className={`py-3.5 px-4 ${
                                  isBest
                                    ? 'bg-[#00C8E8]/10 text-[#00C8E8] font-bold'
                                    : 'text-[#F5F8FC]'
                                }`}
                              >
                                <div className="flex items-center gap-2">
                                  <span>{row.getValue(p)}</span>
                                  {isBest && (
                                    <span className="inline-flex items-center gap-1 rounded border border-[#00C8E8]/50 bg-[#00C8E8]/20 px-1.5 py-0.5 text-[9px] font-bold uppercase text-[#00C8E8]">
                                      <Award className="h-2.5 w-2.5" />
                                      Best
                                    </span>
                                  )}
                                </div>
                              </td>
                            );
                          })}
                        </tr>
                      );
                    })}
                    <tr>
                      <td className="py-4 px-4 text-[#AAB7C6]">Actions</td>
                      {comparedProducts.map((p) => (
                        <td key={p.id} className="py-4 px-4">
                          <div className="flex flex-wrap items-center gap-2">
                            {p.enquiryOnly ? (
                              <Link
                                to={`/contact?type=order&product=${p.id}`}
                                onClick={() => setModalOpen(false)}
                                className="inline-flex items-center gap-1.5 rounded-full border border-[#00C8E8]/60 bg-[#00C8E8]/15 px-3.5 py-1.5 text-[11px] font-bold uppercase text-[#00C8E8] hover:bg-[#00C8E8] hover:text-[#080F1B] transition"
                              >
                                <ShoppingBag className="h-3 w-3" />
                                Send Enquiry
                              </Link>
                            ) : (
                              <button
                                type="button"
                                onClick={() => {
                                  addToCart(p.id, p.colors?.[0]?.name || 'Standard', 1);
                                  setModalOpen(false);
                                }}
                                className="inline-flex items-center gap-1.5 rounded-full bg-[#00C8E8] px-3.5 py-1.5 text-[11px] font-extrabold uppercase text-[#080F1B] hover:brightness-110 transition"
                              >
                                <ShoppingBag className="h-3 w-3" />
                                Add
                              </button>
                            )}
                            <Link
                              to={`/product/${p.id}`}
                              onClick={() => setModalOpen(false)}
                              className="rounded-full border border-white/20 px-3 py-1.5 text-[11px] uppercase text-[#F5F8FC] hover:border-[#00C8E8] hover:text-[#00C8E8] transition"
                            >
                              Inspect
                            </Link>
                          </div>
                        </td>
                      ))}
                    </tr>
                  </tbody>
                </table>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}
