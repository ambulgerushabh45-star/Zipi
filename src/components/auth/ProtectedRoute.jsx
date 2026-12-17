import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';
import { motion } from 'framer-motion';
import { Loader2 } from 'lucide-react';

export function ProtectedRoute({ children, fallback = null }) {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm"
      >
        <div className="flex flex-col items-center gap-4 text-white">
          <Loader2 className="h-10 w-10 text-cyan-400 animate-spin" />
          <p className="text-sm text-zinc-400">Restoring session...</p>
        </div>
      </motion.div>
    );
  }

  if (!user) {
    return fallback || <Navigate to="/contact?redirect=account" replace />;
  }

  if (!user.emailVerified) {
    return <Navigate to="/contact?redirect=verify" replace />;
  }

  return children;
}

export function AdminRoute({ children }) {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm"
      >
        <div className="flex flex-col items-center gap-4 text-white">
          <div className="h-10 w-10 border-4 border-cyan-400 border-t-transparent rounded-full animate-spin" />
          <p className="text-sm text-zinc-400">Verifying credentials...</p>
        </div>
      </motion.div>
    );
  }

  if (!user || user.role !== 'admin') {
    return (
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm"
      >
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 16 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          className="relative w-full max-w-md rounded-3xl border border-red-500/40 bg-neutral-900 p-8 text-white shadow-2xl"
        >
          <div className="flex items-center gap-3 mb-4">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-red-500/20 text-red-400 border border-red-500/40">
              <span className="text-2xl">🚫</span>
            </div>
            <div>
              <span className="text-[10px] font-mono uppercase tracking-widest text-red-400">
                ACCESS DENIED
              </span>
              <h3 className="text-xl font-bold font-display text-white">
                Restricted Access
              </h3>
            </div>
          </div>
          <p className="text-center text-zinc-400 mt-4">
            This section requires administrator privileges.
          </p>
          <div className="mt-6 text-center">
            <button
              onClick={() => window.history.back()}
              className="rounded-full border border-white/20 bg-white/5 px-6 py-2 text-xs font-semibold uppercase tracking-wider text-white hover:bg-white/10"
            >
              Return to Dashboard
            </button>
          </div>
        </motion.div>
      </motion.div>
    );
  }

  return children;
}

export default ProtectedRoute;