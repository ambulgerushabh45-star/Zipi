import { useState } from 'react';
import { motion } from 'framer-motion';
import { Mail, AlertCircle, Loader2 } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';

export default function ForgotPassword({ onBack, onSuccess }) {
  const { forgotPassword } = useAuth();
  const [email, setEmail] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    const trimmed = email.trim();
    if (!trimmed) {
      setError('Email is required.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
      setError('Please enter a valid email address.');
      return;
    }

    setIsSubmitting(true);
    setError('');
    const res = await forgotPassword({ email: trimmed });
    setIsSubmitting(false);

    if (res.success) {
      onSuccess?.(trimmed);
    } else {
      setError(res.message || 'Unable to process request. Please try again.');
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -12 }}
      className="space-y-4"
    >
      <div className="text-center space-y-2">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full border border-[#00C8E8]/50 bg-[#101B2B] text-[#00C8E8] shadow-[0_0_24px_rgba(0,200,232,0.3)]">
          <Mail className="h-7 w-7" />
        </div>
        <h3 className="font-display text-xl font-bold text-[#F5F8FC]">Reset Password</h3>
        <p className="text-xs text-[#AAB7C6] max-w-xs mx-auto leading-relaxed">
          Enter your email address. If an account exists, we will send a 6-digit reset code.
        </p>
      </div>

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-xl border border-red-500/40 bg-red-500/10 p-3 text-red-300 text-xs"
        >
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-red-400" />
          <span>{error}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        <div>
          <label htmlFor="forgot-email" className="block text-[#AAB7C6] mb-1.5 text-xs font-mono">
            Official Email
          </label>
          <div className="relative">
            <Mail className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-500" />
            <input
              id="forgot-email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                if (error) setError('');
              }}
              placeholder="operator@organization.com"
              className="min-h-[44px] w-full rounded-xl border border-white/15 bg-white/5 pl-10 pr-4 py-2.5 text-sm text-white placeholder-zinc-500 focus:outline-none focus:border-[#00C8E8]"
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={isSubmitting}
          className="w-full min-h-[44px] flex items-center justify-center gap-2 rounded-full bg-[#00C8E8] py-3 text-xs font-extrabold uppercase tracking-wider text-[#080F1B] shadow-[0_0_20px_rgba(0,200,232,0.45)] hover:brightness-110 transition disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
          <span>{isSubmitting ? 'Sending Code...' : 'Send Reset Code'}</span>
        </button>

        <button
          type="button"
          onClick={onBack}
          className="w-full min-h-[44px] rounded-full border border-white/15 bg-white/5 py-2.5 text-xs font-semibold uppercase tracking-wider text-[#AAB7C6] hover:bg-white/10 hover:text-white transition"
        >
          Back to Sign In
        </button>
      </form>
    </motion.div>
  );
}
