import { useEffect, useState, useRef } from 'react';
import { motion } from 'framer-motion';
import { Loader2, Lock, Eye, EyeOff, AlertCircle, CheckCircle2, AlertTriangle } from 'lucide-react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';

export default function ResetPasswordLink() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { resetPassword, resendCode } = useAuth();

  const email = searchParams.get('email') || '';
  const token = searchParams.get('token') || '';

  // Remove token from URL after reading it (prevents token leakage on refresh/history)
  useEffect(() => {
    if (token) {
      const url = new URL(window.location.href);
      url.searchParams.delete('token');
      window.history.replaceState({}, '', url.toString());
    }
  }, [token]);

  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isResending, setIsResending] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);
  const [resendSuccess, setResendSuccess] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);
  const hasSubmittedRef = useRef(false); // Guard against StrictMode double calls

  useEffect(() => {
    if (!email || !token) {
      setError('Invalid reset link. Please request a new one.');
    }
  }, [email, token]);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = setInterval(() => setResendCooldown((prev) => Math.max(0, prev - 1)), 1000);
    return () => clearInterval(timer);
  }, [resendCooldown]);

  const validatePassword = () => {
    if (!password) return 'New password is required.';
    if (password.length < 10 || password.length > 128) return 'Password must be between 10 and 128 characters.';
    if (password.toLowerCase() === email.toLowerCase()) return 'Password must not match your email.';
    const commonPasswords = ['password', 'password123', 'password1', '123456', '123456789', '12345678', 'qwerty', 'qwerty123', 'abc123', 'letmein', 'welcome', 'welcome123', 'admin', 'admin123'];
    if (commonPasswords.includes(password.toLowerCase())) return 'Password is too common.';
    const cats = [
      /[a-z]/.test(password),
      /[A-Z]/.test(password),
      /\d/.test(password),
      /[^a-zA-Z0-9]/.test(password),
    ].filter(Boolean).length;
    if (cats < 3) return 'Use at least 3 of: lowercase, uppercase, number, special character.';
    return null;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    // Guard against React StrictMode double invocation in dev
    if (hasSubmittedRef.current) return;
    hasSubmittedRef.current = true;

    const err = validatePassword();
    if (err) {
      hasSubmittedRef.current = false;
      return setError(err);
    }

    setIsSubmitting(true);
    setError('');

    try {
      const result = await resetPassword({ email, token, password });
      if (result.success) {
        setDone(true);
      } else {
        setError(result.message || 'Invalid or expired link.');
        hasSubmittedRef.current = false;
      }
    } catch {
      setError('Unable to reset password. Please try again.');
      hasSubmittedRef.current = false;
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleResend = async () => {
    if (resendCooldown > 0 || isResending || !email) return;
    setIsResending(true);
    setError('');
    try {
      const result = await resendCode({ email, purpose: 'reset_password' });
      if (result.success) {
        setResendCooldown(60);
        setResendSuccess(true);
        setTimeout(() => setResendSuccess(false), 4000);
      } else {
        setError(result.message || 'Unable to resend link.');
      }
    } catch {
      setError('Unable to resend link. Please try again.');
    } finally {
      setIsResending(false);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      className="min-h-[calc(100vh-8rem)] flex items-center justify-center px-4 py-12"
    >
      <motion.form
        onSubmit={handleSubmit}
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -16 }}
        className="w-full max-w-md space-y-4"
        noValidate
      >
        {done ? (
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            className="text-center space-y-4"
          >
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full border border-emerald-400/50 bg-emerald-950/60 text-emerald-400 shadow-[0_0_30px_rgba(52,211,153,0.35)]">
              <CheckCircle2 className="h-8 w-8" />
            </div>
            <h2 className="font-display text-xl font-bold text-[#F5F8FC]">Password Reset Complete</h2>
            <p className="text-xs text-[#AAB7C6] max-w-xs mx-auto">
              Your password has been updated and active sessions cleared. Please sign in with your new password.
            </p>
            <button
              type="button"
              onClick={() => navigate('/signin')}
              className="w-full min-h-[44px] rounded-full bg-[#00C8E8] py-3 text-xs font-extrabold uppercase tracking-wider text-[#080F1B] shadow-[0_0_20px_rgba(0,200,232,0.45)] hover:brightness-110 transition"
            >
              Sign In Now
            </button>
          </motion.div>
        ) : (
          <>
            <div className="text-center space-y-1.5">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full border border-[#00C8E8]/50 bg-[#101B2B] text-[#00C8E8]">
                <Lock className="h-6 w-6" />
              </div>
              <h2 className="font-display text-xl font-bold text-[#F5F8FC]">Set New Password</h2>
              <p className="text-xs text-[#AAB7C6] max-w-xs mx-auto">
                Enter a new password for <strong className="text-white break-all">{email || 'your account'}</strong>.
              </p>
            </div>

            {resendSuccess && (
              <div role="status" className="rounded-xl border border-emerald-400/40 bg-emerald-500/10 p-2.5 text-center text-xs text-emerald-300">
                If the email is valid, a new reset link has been sent.
              </div>
            )}

            {error && (
              <div role="alert" className="flex items-start gap-2 rounded-xl border border-red-500/40 bg-red-500/10 p-3 text-red-300 text-xs">
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-red-400" />
                <span>{error}</span>
              </div>
            )}

            <div>
              <label htmlFor="reset-password" className="block text-[#AAB7C6] mb-1 text-xs font-mono">
                New Password (min 10 chars)
              </label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-500" />
                <input
                  id="reset-password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  autoComplete="new-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••••••"
                  className="min-h-[44px] w-full rounded-xl border border-white/15 bg-white/5 pl-10 pr-12 py-2.5 text-white focus:outline-none focus:border-[#00C8E8]" />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute right-1.5 top-1/2 -translate-y-1/2 flex h-10 w-10 items-center justify-center rounded-lg text-zinc-400 hover:text-white"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full min-h-[44px] flex items-center justify-center gap-2 rounded-full bg-[#00C8E8] py-3 text-xs font-extrabold uppercase tracking-wider text-[#080F1B] shadow-[0_0_20px_rgba(0,200,232,0.45)] hover:brightness-110 transition disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isSubmitting ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Reset Password'}
            </button>

            <div className="flex justify-center">
              <button
                type="button"
                onClick={handleResend}
                disabled={resendCooldown > 0 || isSubmitting || isResending || done}
                className="min-h-[40px] px-3 text-[11px] font-mono text-[#00C8E8] hover:underline disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isResending ? 'Sending...' : resendCooldown > 0 ? `Resend in ${resendCooldown}s` : 'Resend Reset Link'}
              </button>
            </div>

            <button
              type="button"
              onClick={() => navigate('/signin')}
              className="w-full min-h-[44px] rounded-full border border-white/15 bg-white/5 py-2.5 text-xs font-semibold uppercase tracking-wider text-[#AAB7C6] hover:bg-white/10 hover:text-white transition"
            >
              Back to Sign In
            </button>
          </>
        )}
      </motion.form>
    </motion.div>
  );
}