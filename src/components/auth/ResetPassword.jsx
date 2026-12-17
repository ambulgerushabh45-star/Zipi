import { useState, useEffect, useRef, useCallback } from 'react';
import { motion } from 'framer-motion';
import { Loader2, Lock, Eye, EyeOff, AlertCircle, CheckCircle2, KeyRound } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';

const COMMON_PASSWORDS = new Set([
  'password', 'password123', 'password1', '123456', '123456789', '12345678',
  'qwerty', 'qwerty123', 'abc123', 'letmein', 'welcome', 'welcome123', 'admin', 'admin123',
]);

export default function ResetPassword({ email: initialEmail = '', onBack, onSuccess }) {
  const { resetPassword, resendCode } = useAuth();
  const [email, setEmail] = useState(initialEmail);
  const [code, setCode] = useState(['', '', '', '', '', '']);
  const [focusedIndex, setFocusedIndex] = useState(0);
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isResending, setIsResending] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(60);
  const [resendSuccess, setResendSuccess] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);
  const inputRefs = useRef([]);

  useEffect(() => {
    if (resendCooldown <= 0) return undefined;
    const timer = window.setInterval(() => {
      setResendCooldown((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [resendCooldown]);

  useEffect(() => {
    const t = window.setTimeout(() => inputRefs.current[0]?.focus(), 60);
    return () => window.clearTimeout(t);
  }, []);

  const handlePaste = useCallback((e) => {
    e.preventDefault();
    const pasted = e.clipboardData.getData('text').trim().replace(/\D/g, '').slice(0, 6);
    if (!pasted) return;
    const nextCode = ['', '', '', '', '', ''];
    for (let i = 0; i < pasted.length; i += 1) {
      nextCode[i] = pasted[i];
    }
    setCode(nextCode);
    const nextIdx = Math.min(pasted.length, 5);
    setFocusedIndex(nextIdx);
    inputRefs.current[nextIdx]?.focus();
  }, []);

  const handleCodeChange = (index, value) => {
    const clean = value.replace(/\D/g, '');
    if (value && !clean) return;

    const nextCode = [...code];
    nextCode[index] = clean.slice(-1);
    setCode(nextCode);
    if (error) setError('');

    if (clean && index < 5) {
      setFocusedIndex(index + 1);
      inputRefs.current[index + 1]?.focus();
    }
  };

  const handleKeyDown = (index, e) => {
    if (e.key === 'Backspace' && !code[index] && index > 0) {
      setFocusedIndex(index - 1);
      inputRefs.current[index - 1]?.focus();
    } else if (e.key === 'ArrowLeft' && index > 0) {
      e.preventDefault();
      setFocusedIndex(index - 1);
      inputRefs.current[index - 1]?.focus();
    } else if (e.key === 'ArrowRight' && index < 5) {
      e.preventDefault();
      setFocusedIndex(index + 1);
      inputRefs.current[index + 1]?.focus();
    }
  };

  const handleResend = async () => {
    if (resendCooldown > 0 || isResending || !email.trim()) return;
    setIsResending(true);
    setError('');
    const res = await resendCode({ email: email.trim(), purpose: 'reset_password' });
    setIsResending(false);
    if (res.success) {
      setResendCooldown(60);
      setResendSuccess(true);
      window.setTimeout(() => setResendSuccess(false), 4000);
    } else {
      setError(res.message || 'Unable to resend reset code.');
    }
  };

  const validatePassword = () => {
    if (!email.trim()) return 'Email is required.';
    if (code.join('').length !== 6) return 'Please enter the 6-digit reset code.';
    if (!password) return 'New password is required.';
    if (password.length < 10 || password.length > 128) return 'Password must be between 10 and 128 characters.';
    if (password.toLowerCase() === email.trim().toLowerCase()) return 'Password must not match your email.';
    if (COMMON_PASSWORDS.has(password.toLowerCase())) return 'Password is too common.';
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
    const validationErr = validatePassword();
    if (validationErr) {
      setError(validationErr);
      return;
    }

    setIsSubmitting(true);
    setError('');
    const res = await resetPassword({
      email: email.trim(),
      code: code.join(''),
      password,
    });
    setIsSubmitting(false);

    if (res.success) {
      setDone(true);
    } else {
      setError(res.message || 'Invalid or expired reset code.');
    }
  };

  if (done) {
    return (
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        className="text-center space-y-4 py-2"
      >
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full border border-emerald-400/50 bg-emerald-950/60 text-emerald-400 shadow-[0_0_24px_rgba(52,211,153,0.35)]">
          <CheckCircle2 className="h-8 w-8" />
        </div>
        <h3 className="font-display text-xl font-bold text-[#F5F8FC]">Password Reset Complete</h3>
        <p className="text-xs text-[#AAB7C6] max-w-xs mx-auto">
          Your password has been updated and active sessions cleared. Please sign in with your new password.
        </p>
        <button
          type="button"
          onClick={() => onSuccess?.()}
          className="w-full min-h-[44px] rounded-full bg-[#00C8E8] py-3 text-xs font-extrabold uppercase tracking-wider text-[#080F1B] shadow-[0_0_20px_rgba(0,200,232,0.45)] hover:brightness-110 transition"
        >
          Sign In Now
        </button>
      </motion.div>
    );
  }

  return (
    <motion.form
      onSubmit={handleSubmit}
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -12 }}
      className="space-y-4"
      noValidate
    >
      <div className="text-center space-y-1.5">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full border border-[#00C8E8]/50 bg-[#101B2B] text-[#00C8E8]">
          <KeyRound className="h-6 w-6" />
        </div>
        <h3 className="font-display text-xl font-bold text-[#F5F8FC]">Set New Password</h3>
        <p className="text-xs text-[#AAB7C6] max-w-xs mx-auto">
          Enter the 6-digit code sent to <strong className="text-white break-all">{email || 'your email'}</strong> and choose a new password.
        </p>
      </div>

      {resendSuccess && (
        <div
          role="status"
          className="rounded-xl border border-emerald-400/40 bg-emerald-500/10 p-2.5 text-center text-xs text-emerald-300"
        >
          If the email is valid, a new reset code has been sent.
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-xl border border-red-500/40 bg-red-500/10 p-3 text-red-300 text-xs"
        >
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-red-400" />
          <span>{error}</span>
        </div>
      )}

      {!initialEmail && (
        <div>
          <label htmlFor="reset-email" className="block text-[#AAB7C6] mb-1 text-xs font-mono">
            Account Email
          </label>
          <input
            id="reset-email"
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="operator@organization.com"
            className="min-h-[44px] w-full rounded-xl border border-white/15 bg-white/5 px-4 py-2.5 text-sm text-white focus:outline-none focus:border-[#00C8E8]"
          />
        </div>
      )}

      <div>
        <span className="block text-[#AAB7C6] mb-1.5 text-xs font-mono text-center">
          6-Digit Reset Code
        </span>
        <div className="flex items-center justify-center gap-1.5 sm:gap-2">
          {code.map((digit, index) => (
            <input
              key={index}
              ref={(el) => {
                inputRefs.current[index] = el;
              }}
              type="text"
              inputMode="numeric"
              pattern="[0-9]*"
              maxLength={1}
              value={digit}
              aria-label={`Reset code digit ${index + 1} of 6`}
              autoComplete={index === 0 ? 'one-time-code' : 'off'}
              onChange={(e) => handleCodeChange(index, e.target.value)}
              onKeyDown={(e) => handleKeyDown(index, e)}
              onPaste={handlePaste}
              onFocus={(e) => {
                setFocusedIndex(index);
                e.target.select();
              }}
              className={`w-10 h-11 sm:w-11 sm:h-12 text-center text-xl font-bold font-mono rounded-xl border-2 text-white transition-all outline-none ${
                focusedIndex === index
                  ? 'border-[#00C8E8] bg-[#00C8E8]/10'
                  : digit
                    ? 'border-emerald-400/50 bg-emerald-500/5'
                    : 'border-white/15 bg-white/5'
              } focus-visible:ring-2 focus-visible:ring-[#00C8E8]/50`}
            />
          ))}
        </div>
        <div className="flex justify-center mt-1">
          <button
            type="button"
            onClick={handleResend}
            disabled={resendCooldown > 0 || isSubmitting || isResending}
            className="min-h-[40px] px-3 text-[11px] font-mono text-[#00C8E8] hover:underline disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {isResending
              ? 'Sending code...'
              : resendCooldown > 0
                ? `Resend in ${resendCooldown}s`
                : 'Resend reset code'}
          </button>
        </div>
      </div>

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
            onChange={(e) => {
              setPassword(e.target.value);
              if (error) setError('');
            }}
            placeholder="••••••••••••"
            className="min-h-[44px] w-full rounded-xl border border-white/15 bg-white/5 pl-10 pr-12 py-2.5 text-sm text-white placeholder-zinc-500 focus:outline-none focus:border-[#00C8E8]"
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
      </div>

      <button
        type="submit"
        disabled={isSubmitting}
        className="w-full min-h-[44px] flex items-center justify-center gap-2 rounded-full bg-[#00C8E8] py-3 text-xs font-extrabold uppercase tracking-wider text-[#080F1B] shadow-[0_0_20px_rgba(0,200,232,0.45)] hover:brightness-110 transition disabled:opacity-50 disabled:cursor-not-allowed"
      >
        {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
        <span>{isSubmitting ? 'Updating Password...' : 'Reset Password'}</span>
      </button>

      {onBack && (
        <button
          type="button"
          onClick={onBack}
          className="w-full min-h-[44px] rounded-full border border-white/15 bg-white/5 py-2.5 text-xs font-semibold uppercase tracking-wider text-[#AAB7C6] hover:bg-white/10 hover:text-white transition"
        >
          Back to Sign In
        </button>
      )}
    </motion.form>
  );
}
