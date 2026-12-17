import { useState } from 'react';
import { motion } from 'framer-motion';
import { Mail, AlertCircle, Loader2, ArrowLeft, ShieldCheck } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';

function ForgotPassword({ onBack }) {
  const { forgotPassword } = useAuth();
  const [email, setEmail] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);

  const validate = () => {
    if (!email.trim()) return 'Email is required';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return 'Invalid email format';
    return null;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const err = validate();
    if (err) return setError(err);

    setIsSubmitting(true);
    setError('');

    try {
      const { forgotPassword: forgotFn } = await import('@/context/AuthContext');
      const response = await fetch('/api/auth/forgot-password', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-csrf-token': document.cookie.match(/csrf_token=([^;]+)/)?.[1] || '',
        },
        credentials: 'include',
        body: JSON.stringify({ email: email.trim() }),
      });

      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Failed to send reset code');

      setSuccess(true);
    } catch (err) {
      setError(err.message || 'Failed to send reset code');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -16 }}
      className="space-y-4"
      initial={false}
    >
      <div className="text-center space-y-2">
        <motion.div
          initial={{ opacity: 0, scale: 0.8 }}
          animate={{ opacity: 1, scale: 1 }}
          className="mx-auto flex h-16 w-16 items-center justify-center rounded-full border border-cyan-400/50 bg-cyan-950/70 text-cyan-400 shadow-[0_0_30px_rgba(0,229,255,0.4)]"
        >
          <Mail className="h-8 w-8" />
        </motion.div>
        <h3 className="font-display text-xl font-bold text-white">
          Reset Passcode
        </h3>
        <p className="text-xs text-zinc-400 max-w-xs mx-auto">
          Enter your email to receive a 6-digit reset code.
        </p>
      </div>

      {error && (
        <motion.div
          initial={{ opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          className="flex items-center gap-2 rounded-xl border border-red-500/40 bg-red-500/10 p-3 text-red-400 text-xs"
        >
          <span className="text-sm">{error}</span>
        </motion.div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-zinc-400 mb-1 text-xs">Official Email</label>
          <div className="relative">
            <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-500" />
            <input
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="operator@organization.com"
              className="w-full rounded-xl border border-white/15 bg-white/5 pl-10 pr-4 py-2.5 text-white focus:outline-none focus:border-cyan-400" />
          </div>
        </div>

        <motion.button
          type="submit"
          disabled={isSubmitting}
          whileTap={{ scale: 0.98 }}
          className="w-full rounded-full bg-cyan-400 py-3 text-xs font-bold uppercase tracking-wider text-black shadow-[0_0_20px_rgba(0,229,255,0.5)] hover:bg-cyan-300 transition disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {isSubmitting ? <Loader2 className="mx-auto h-4 w-4 animate-spin" /> : 'Send Reset Code'}
        </motion.button>

        <button
          type="button"
          onClick={onBack}
          className="w-full mt-4 rounded-full border border-white/15 bg-white/5 py-2.5 text-xs font-semibold uppercase tracking-wider text-white/70 hover:bg-white/10 hover:text-white transition"
        >
          Back to Sign In
        </button>
      </form>

      {success && (
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          className="text-center space-y-2"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: 1, scale: 1 }}
            className="mx-auto flex h-16 w-16 items-center justify-center rounded-full border border-green-400/50 bg-green-950/70 text-green-400 shadow-[0_0_30px_rgba(52,211,153,0.4)]"
          >
            <CheckCircle2 className="h-10 w-10" />
          </motion.div>
          <h3 className="font-display text-lg font-bold text-white">
            Reset Code Sent
          </h3>
          <p className="text-xs text-zinc-400 max-w-xs mx-auto">
            A 6-digit reset code has been sent to your email.
          </p>
          <button
            onClick={() => setSuccess(false)}
            className="mt-4 w-full rounded-full border border-white/15 bg-white/5 py-2.5 text-xs font-semibold uppercase tracking-wider text-white/70 hover:bg-white/10 hover:text-white transition"
          >
            Request Another Code
          </button>
        </motion.div>
      )}
    </motion.div>
  );
}

export default ForgotPassword;