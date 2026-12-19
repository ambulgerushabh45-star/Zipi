import { useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Loader2, ShieldAlert, Lock } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import AuthModal from './AuthModal';

export function ProtectedRoute({ children, fallback = null }) {
  const { user, loading } = useAuth();
  const [authOpen, setAuthOpen] = useState(false);

  if (loading) {
    return (
      <div className="min-h-[70vh] flex flex-col items-center justify-center gap-4 bg-[#050b14] text-white pt-24 px-4">
        <Loader2 className="h-10 w-10 text-[#00C8E8] animate-spin" />
        <p className="font-mono text-xs uppercase tracking-widest text-[#AAB7C6]">
          Restoring session...
        </p>
      </div>
    );
  }

  if (!user) {
    if (fallback) return fallback;
    return (
      <main className="min-h-screen flex items-center justify-center bg-[#050b14] text-[#F5F8FC] pt-24 px-4">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          className="w-full max-w-md rounded-3xl border border-[#00C8E8]/30 bg-[#080F1B] p-8 text-center shadow-2xl space-y-4"
        >
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full border border-[#00C8E8]/40 bg-[#00C8E8]/10 text-[#00C8E8]">
            <Lock className="h-6 w-6" />
          </div>
          <span className="block font-mono text-[10px] uppercase tracking-widest text-[#00C8E8]">
            AUTHENTICATION REQUIRED
          </span>
          <h1 className="font-display text-2xl font-bold">Sign In to Continue</h1>
          <p className="text-xs text-[#AAB7C6] leading-relaxed">
            Please sign in with a verified operator account to access this section.
          </p>
          <div className="flex flex-col sm:flex-row gap-3 pt-2">
            <button
              type="button"
              onClick={() => setAuthOpen(true)}
              className="flex-1 min-h-[44px] rounded-full bg-[#00C8E8] px-5 py-2.5 text-xs font-extrabold uppercase tracking-wider text-[#080F1B] hover:brightness-110 transition"
            >
              Sign In
            </button>
            <Link
              to="/"
              className="flex-1 min-h-[44px] inline-flex items-center justify-center rounded-full border border-white/15 bg-white/5 px-5 py-2.5 text-xs font-semibold uppercase tracking-wider text-white hover:bg-white/10 transition"
            >
              Home
            </Link>
          </div>
        </motion.div>
        <AuthModal open={authOpen} onClose={() => setAuthOpen(false)} />
      </main>
    );
  }

  if (user.emailVerified === false) {
    return (
      <main className="min-h-screen flex items-center justify-center bg-[#050b14] text-[#F5F8FC] pt-24 px-4">
        <div className="w-full max-w-md rounded-3xl border border-amber-400/40 bg-[#080F1B] p-8 text-center shadow-2xl space-y-4">
          <h1 className="font-display text-2xl font-bold">Email Verification Required</h1>
          <p className="text-xs text-[#AAB7C6]">
            Please verify your email address before accessing protected operator resources.
          </p>
          <button
            type="button"
            onClick={() => setAuthOpen(true)}
            className="min-h-[44px] rounded-full bg-[#00C8E8] px-6 py-2.5 text-xs font-extrabold uppercase tracking-wider text-[#080F1B]"
          >
            Verify Email
          </button>
        </div>
        <AuthModal open={authOpen} onClose={() => setAuthOpen(false)} initialScreen="verify" />
      </main>
    );
  }

  return children;
}

export function AdminRoute({ children }) {
  const { user, role, loading } = useAuth();
  const [authOpen, setAuthOpen] = useState(false);

  if (loading) {
    return (
      <div className="min-h-[70vh] flex flex-col items-center justify-center gap-4 bg-[#050b14] text-white pt-24 px-4">
        <Loader2 className="h-10 w-10 text-[#00C8E8] animate-spin" />
        <p className="font-mono text-xs uppercase tracking-widest text-[#AAB7C6]">
          Verifying credentials...
        </p>
      </div>
    );
  }

  if (!user || role !== 'admin') {
    return (
      <main className="min-h-screen flex items-center justify-center bg-[#050b14] text-[#F5F8FC] pt-24 px-4">
        <motion.div
          initial={{ opacity: 0, scale: 0.96, y: 12 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          className="w-full max-w-md rounded-3xl border border-red-500/40 bg-[#080F1B] p-8 text-center shadow-2xl space-y-4"
        >
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full border border-red-500/40 bg-red-500/15 text-red-400">
            <ShieldAlert className="h-7 w-7" />
          </div>
          <span className="block font-mono text-xs font-bold uppercase tracking-[0.22em] text-red-400">
            403 // FORBIDDEN
          </span>
          <h1 className="font-display text-2xl font-extrabold text-white">
            Restricted Access
          </h1>
          <p className="text-xs leading-relaxed text-[#AAB7C6]">
            {user
              ? 'Your account does not have administrator privileges required for this console.'
              : 'Administrator sign-in is required to access this restricted operations console.'}
          </p>
          <div className="flex flex-col sm:flex-row gap-3 pt-2">
            {!user && (
              <button
                type="button"
                onClick={() => setAuthOpen(true)}
                className="flex-1 min-h-[44px] rounded-full bg-[#00C8E8] px-5 py-2.5 text-xs font-extrabold uppercase tracking-wider text-[#080F1B] hover:brightness-110 transition"
              >
                Admin Sign In
              </button>
            )}
            <Link
              to="/"
              className="flex-1 min-h-[44px] inline-flex items-center justify-center rounded-full border border-white/15 bg-white/5 px-5 py-2.5 text-xs font-semibold uppercase tracking-wider text-white hover:bg-white/10 transition"
            >
              Return Home
            </Link>
          </div>
        </motion.div>
        <AuthModal open={authOpen} onClose={() => setAuthOpen(false)} />
      </main>
    );
  }

  return children;
}

export default ProtectedRoute;
