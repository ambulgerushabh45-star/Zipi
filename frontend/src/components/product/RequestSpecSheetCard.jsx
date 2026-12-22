import { Link } from 'react-router-dom';
import { FileText } from 'lucide-react';

/**
 * Compact replacement for grids that would otherwise only repeat
 * "To be confirmed" spec boxes. Links into the existing enquiry flow with the
 * product preselected and the topic prefilled.
 */
export default function RequestSpecSheetCard({ product, className = '', onNavigate }) {
  if (!product) return null;
  const topic = `Specification request for ${product.name}`;
  const href = `/contact?type=order&product=${encodeURIComponent(product.id)}&topic=${encodeURIComponent(topic)}`;

  return (
    <div
      className={`zipi-card-glow min-w-0 rounded-2xl border border-cyan-400/25 bg-cyan-400/[0.04] p-4 ${className}`}
    >
      <p className="break-words text-sm font-semibold leading-relaxed text-slate-100">
        Full specifications available on request
      </p>
      <Link
        to={href}
        onClick={onNavigate}
        className="zipi-press mt-3 inline-flex min-h-11 max-w-full items-center justify-center gap-2 rounded-full border border-cyan-400/50 bg-cyan-400/10 px-4 py-2 text-xs font-bold uppercase tracking-wider text-cyan-100 transition hover:border-cyan-300 hover:bg-cyan-400/20 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300"
      >
        <FileText className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span className="min-w-0 break-words text-center">Request spec sheet</span>
      </Link>
    </div>
  );
}
