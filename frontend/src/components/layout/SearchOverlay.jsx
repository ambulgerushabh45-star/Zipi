import { AnimatePresence, motion } from 'framer-motion';
import { Search, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useFocusTrap } from '@/hooks/useFocusTrap';
export default function SearchOverlay({ open, onClose }) {
    const [query, setQuery] = useState('');
    const inputRef = useRef(null);
    const dialogRef = useRef(null);
    const navigate = useNavigate();
    useFocusTrap(open, dialogRef, onClose, { lockScroll: false });
    useEffect(() => {
        if (!open)
            return;
        const t = window.setTimeout(() => inputRef.current?.focus(), 80);
        return () => {
            window.clearTimeout(t);
        };
    }, [open]);
    const submit = (e) => {
        e.preventDefault();
        const q = query.trim();
        onClose();
        setQuery('');
        navigate(q ? `/shop?q=${encodeURIComponent(q)}` : '/shop');
    };
    return (<AnimatePresence>
      {open && (<motion.div className="fixed inset-0 z-[75] flex items-start justify-center overflow-y-auto bg-ink-900/40 px-[max(1rem,env(safe-area-inset-left))] pr-[max(1rem,env(safe-area-inset-right))] pt-[max(7rem,calc(env(safe-area-inset-top)+5rem))] pb-[max(1rem,env(safe-area-inset-bottom))] backdrop-blur-sm" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose}>
          <motion.form ref={dialogRef} onSubmit={submit} onClick={(e) => e.stopPropagation()} initial={{ y: -16, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -16, opacity: 0 }} transition={{ duration: 0.25, ease: 'easeOut' }} className="flex min-w-0 w-full max-w-2xl items-center gap-2 sm:gap-3 rounded-2xl bg-white p-3 sm:p-4 shadow-lift outline-none" role="dialog" aria-modal="true" aria-label="Search drones">
            <Search className="ml-2 h-5 w-5 text-ink-400"/>
            <input ref={inputRef} value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search drones, cameras, accessories..." className="min-w-0 flex-1 bg-transparent py-2 text-[clamp(0.9rem,4vw,1.125rem)] text-ink-900 placeholder:text-ink-400 focus:outline-none md:text-lg"/>
            <button type="button" onClick={onClose} className="flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-full p-2 text-ink-500 hover:bg-ink-100" aria-label="Close search">
              <X className="h-5 w-5"/>
            </button>
          </motion.form>
        </motion.div>)}
    </AnimatePresence>);
}
