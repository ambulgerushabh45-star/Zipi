import { useState } from 'react';
import { motion } from 'framer-motion';
import { Mail, Lock, Eye, EyeOff, AlertCircle, ShieldCheck, Loader2 } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';

export default function SignIn({
  onSwitchToSignUp,
  onSwitchToForgot,
  onNeedsVerification,
  onSuccess,
  notice = '',
}) {
  const { login, error: authError, clearError } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errors, setErrors] = useState({});
  const [needsVerifyEmail, setNeedsVerifyEmail] = useState('');

  const validate = () => {
    const newErrors = {};
    if (!email.trim()) newErrors.email = 'Email is required.';
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) newErrors.email = 'Please enter a valid email address.';
    if (!password) newErrors.password = 'Password is required.';
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    clearError();
    setNeedsVerifyEmail('');
    if (!validate()) return;

    setIsSubmitting(true);
    const trimmedEmail = email.trim();
    const result = await login({ email: trimmedEmail, password });
    setIsSubmitting(false);

    if (result.success) {
      onSuccess?.(result.user);
    } else {
      if (result.code === 'EMAIL_NOT_VERIFIED') {
        setNeedsVerifyEmail(trimmedEmail);
      }
      setErrors({ form: result.message });
    }
  };

  const bannerMessage = errors.form || authError;

  return (
    <motion.form
      onSubmit={handleSubmit}
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -12 }}
      className="space-y-4"
      noValidate
    >
      {notice && !bannerMessage && (
        <div
          role="status"
          className="rounded-xl border border-emerald-400/40 bg-emerald-500/10 p-3 text-emerald-300 text-xs"
        >
          {notice}
        </div>
      )}

      {bannerMessage && (
        <div
          role="alert"
          className="space-y-2 rounded-xl border border-red-500/40 bg-red-500/10 p-3 text-red-300 text-xs"
        >
          <div className="flex items-start gap-2">
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-red-400" />
            <span>{bannerMessage}</span>
          </div>
          {needsVerifyEmail && onNeedsVerification && (
            <button
              type="button"
              onClick={() => onNeedsVerification(needsVerifyEmail)}
              className="min-h-[36px] text-left font-mono text-[11px] font-bold text-[#00C8E8] hover:underline"
            >
              Verify email with 6-digit code &rarr;
            </button>
          )}
        </div>
      )}

      <div>
        <label htmlFor="signin-email" className="block text-[#AAB7C6] mb-1.5 text-xs font-mono">
          Operator Email
        </label>
        <div className="relative">
          <Mail className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-500" />
          <input
            id="signin-email"
            type="email"
            required
            autoComplete="email"
            data-autofocus="true"
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              if (errors.email || errors.form) setErrors((prev) => ({ ...prev, email: undefined, form: undefined }));
            }}
            placeholder="pilot@organization.com"
            className={`min-h-[44px] w-full rounded-xl border bg-white/5 pl-10 pr-4 py-2.5 text-sm text-white placeholder-zinc-500 focus:outline-none focus:border-[#00C8E8] ${
              errors.email ? 'border-red-500/60' : 'border-white/15'
            }`}
          />
        </div>
        {errors.email && (
          <p role="alert" className="mt-1 text-xs text-red-400">
            {errors.email}
          </p>
        )}
      </div>

      <div>
        <label htmlFor="signin-password" className="block text-[#AAB7C6] mb-1.5 text-xs font-mono">
          Passcode / Password
        </label>
        <div className="relative">
          <Lock className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-500" />
          <input
            id="signin-password"
            type={showPassword ? 'text' : 'password'}
            required
            autoComplete="current-password"
            value={password}
            onChange={(e) => {
              setPassword(e.target.value);
              if (errors.password || errors.form) setErrors((prev) => ({ ...prev, password: undefined, form: undefined }));
            }}
            placeholder="••••••••••••"
            className={`min-h-[44px] w-full rounded-xl border bg-white/5 pl-10 pr-12 py-2.5 text-sm text-white placeholder-zinc-500 focus:outline-none focus:border-[#00C8E8] ${
              errors.password ? 'border-red-500/60' : 'border-white/15'
            }`}
          />
          <button
            type="button"
            onClick={() => setShowPassword((prev) => !prev)}
            className="absolute right-1.5 top-1/2 -translate-y-1/2 flex h-10 w-10 items-center justify-center rounded-lg text-zinc-400 hover:text-white"
            aria-label={showPassword ? 'Hide password' : 'Show password'}
          >
            {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </button>
        </div>
        {errors.password && (
          <p role="alert" className="mt-1 text-xs text-red-400">
            {errors.password}
          </p>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] pt-1">
        <span className="flex items-center gap-1.5 text-[#AAB7C6]">
          <ShieldCheck className="h-3.5 w-3.5 text-[#00C8E8]" />
          <span>HttpOnly Session + CSRF</span>
        </span>
        <button
          type="button"
          onClick={onSwitchToForgot}
          className="min-h-[44px] px-1 text-[#00C8E8] hover:underline text-xs font-mono"
        >
          Forgot password?
        </button>
      </div>

      <button
        type="submit"
        disabled={isSubmitting}
        className="w-full min-h-[44px] flex items-center justify-center gap-2 rounded-full bg-[#00C8E8] py-3 text-xs font-extrabold uppercase tracking-wider text-[#080F1B] shadow-[0_0_20px_rgba(0,200,232,0.45)] hover:brightness-110 transition disabled:opacity-50 disabled:cursor-not-allowed"
      >
        {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
        <span>{isSubmitting ? 'Signing In...' : 'Sign In'}</span>
      </button>

      <div className="flex items-center justify-between text-xs pt-1 border-t border-white/10">
        <span className="text-[#AAB7C6]">New operator?</span>
        <button
          type="button"
          onClick={onSwitchToSignUp}
          className="min-h-[44px] px-2 font-mono text-[#00C8E8] hover:underline"
        >
          Create account
        </button>
      </div>
    </motion.form>
  );
}
