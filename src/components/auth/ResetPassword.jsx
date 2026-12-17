import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { Loader2, Lock, Eye, EyeOff, AlertCircle, AlertTriangle, CheckCircle2, ShieldCheck } from 'lucide-react';

export default function ResetPassword({ email, onBack, onSuccess }) {
  const [code, setCode] = useState(['', '', '', '', '', '']);
  const [focusedIndex, setFocusedIndex] = useState(0);
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [step, setStep] = useState('code'); // 'code' | 'password' | 'success'
  const inputRefs = useRef(Array(6).fill(null).map(() => useRef(null)));

  const handleCodeChange = (index, value) => {
    if (!/^\d*$/.test(value)) return;
    const nextCode = [...code];
    nextCode[index] = value.slice(-1);
    setCode(nextCode);

    if (value && index < 5) {
      inputRefs.current[index + 1]?.current?.focus();
    } else if (!value && index > 0) {
      inputRefs.current[index - 1]?.current?.focus();
    }

    if (nextCode.every((d) => d !== '')) {
      setTimeout(() => handleCodeSubmit(), 100);
    }
  };

  const handleCodeSubmit = async () => {
    const codeStr = code.join('');
    if (codeStr.length !== 6) return;

    try {
      const response = await fetch('/api/auth/reset-password', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-csrf-token': document.cookie.match(/csrf_token=([^;]+)/)?.[1] || '',
        },
        credentials: 'include',
        body: JSON.stringify({ email, code: codeStr }),
      });

      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Invalid or expired code');

      setStep('password');
      inputRefs.current[0]?.current?.focus();
    } catch (err) {
      setError(err.message || 'Invalid or expired code');
      setCode(['', '', '', '', '', '']);
      inputRefs.current[0]?.current?.focus();
    }
  };

  const validatePassword = () => {
    if (!password) return 'Password is required';
    if (password.length < 10) return 'Password must be at least 10 characters';
    if (password.length > 128) return 'Password too long (max 128 characters)';
    if (password.toLowerCase() === email.toLowerCase()) return 'Password must not match email';
    const commonPasswords = ['password', 'password123', '123456789', 'qwerty123', 'letmein', 'welcome123'];
    if (commonPasswords.includes(password.toLowerCase())) return 'Password is too common';
    return null;
  };

  const handlePasswordSubmit = async (e) => {
    e.preventDefault();
    const err = validatePassword();
    if (err) return setError(err);

    setIsSubmitting(true);
    setError('');

    try {
      const response = await fetch('/api/auth/reset-password', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-csrf-token': document.cookie.match(/csrf_token=([^;]+)/)?.[1] || '',
        },
        credentials: 'include',
        body: JSON.stringify({ email, code: code.join(''), password }),
      });

      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Failed to reset password');

      setStep('success');
    } catch (err) {
      setError(err.message || 'Failed to reset password');
    } finally {
      setIsSubmitting(false);
    }
  }, [email, code, password]);

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -16 }}
      className="space-y-4"
      initial={false}
    >
      {step === 'code' && (
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -16 }}
          className="space-y-4"
        >
          <div className="text-center space-y-2">
            <motion.div
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: 1, scale: 1 }}
              className="mx-auto flex h-16 w-16 items-center justify-center rounded-full border border-cyan-400/50 bg-cyan-950/70 text-cyan-400 shadow-[0_0_30px_rgba(0,229,255,0.4)]"
            >
              <Loader2 className="h-8 w-8 animate-spin" />
            </motion.div>
            <h3 className="font-display text-xl font-bold text-white">
              Enter 6-Digit Code
            </h3>
            <p className="text-xs text-zinc-400 max-w-xs mx-auto">
              A reset code has been sent to <strong className="text-white truncate max-w-[200px] block">{email}</strong>.
            </p>
          </div>

          {error && (
            <motion.div
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              className="flex items-center gap-2 rounded-xl border border-red-500/40 bg-red-500/10 p-3 text-red-400 text-xs"
            >
              <AlertTriangle className="h-4 w-5 shrink-0" />
              <span className="text-sm">{error}</span>
            </motion.div>
          )}

          <div className="flex items-center justify-center gap-2">
            {['', '', '', '', '', ''].map((_, index) => (
              <input
                key={index}
                type="text"
                inputMode="numeric"
                pattern="[0-9]*"
                maxLength={1}
                value={code[index]}
                onChange={(e) => {
                  const val = e.target.value.replace(/\D/g, '').slice(0, 1);
                  const nextCode = [...code];
                  nextCode[index] = val;
                  setCode(nextCode);
                  if (val && index < 5) {
                    document.querySelector(`[data-code-index="${index + 1}"]`)?.focus();
                  }
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Backspace' && !code[index] && index > 0) {
                    document.querySelector(`[data-code-index="${index - 1}"]`)?.focus();
                  }
                }}
                autoComplete="one-time-code"
                data-code-index={index}
                className={`w-10 h-12 sm:w-12 sm:h-14 text-center text-2xl sm:text-3xl font-bold font-mono rounded-xl border-2 transition-all ${
                  document.activeElement === document.querySelector(`[data-code-index="${index}"]`)
                    ? 'border-cyan-400 bg-cyan-500/10 shadow-[0_0_16px_rgba(0,229,255,0.3)]'
                    : code[index]
                      ? 'border-green-500/50 bg-green-500/5'
                      : 'border-white/15 bg-white/5'
                } focus-visible:border-cyan-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400/50`}
                autoComplete="one-time-code"
                onFocus={(e) => e.target.select()}
              />
            ))}
          </div>

          <button
            onClick={handleCodeSubmit}
            disabled={isSubmitting}
            className="w-full mt-4 rounded-full bg-cyan-400 py-3 text-xs font-bold uppercase tracking-wider text-black shadow-[0_0_20px_rgba(0,229,255,0.5)] hover:bg-cyan-300 transition disabled:opacity-50 disabled:cursor-not-allowed"
          >
            Verify Code
          </button>

          <button
            type="button"
            onClick={() => setError('')}
            className="w-full mt-4 rounded-full border border-white/15 bg-white/5 py-2.5 text-xs font-semibold uppercase tracking-wider text-white/70 hover:bg-white/10 hover:text-white transition"
          >
            Back to Sign In
          </button>
        </motion.div>
      )}

      {step === 'password' && (
        <motion.form
          onSubmit={handlePasswordSubmit}
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -16 }}
          className="space-y-4"
        >
          <div className="text-center space-y-2">
            <motion.div
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: 1, scale: 1 }}
              className="mx-auto flex h-16 w-16 items-center justify-center rounded-full border border-green-400/50 bg-green-950/70 text-green-400 shadow-[0_0_30px_rgba(52,211,153,0.4)]"
            >
              <CheckCircle2 className="h-8 w-8" />
            </motion.div>
            <h3 className="font-display text-xl font-bold text-white">
              Set New Passcode
            </h3>
            <p className="text-xs text-zinc-400 max-w-xs mx-auto">
              Your code was verified. Set a new passcode below.
            </p>
          </div>

          {error && (
            <motion.div
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              className="flex items-center gap-2 rounded-xl border border-red-500/40 bg-red-500/10 p-3 text-red-400 text-xs"
            >
              <AlertTriangle className="h-4 w-5 shrink-0" />
              <span className="text-sm">{error}</span>
            </motion.div>
          )}

          <div>
            <label className="block text-zinc-400 mb-1 text-xs">New Passcode</label>
            <div className="relative">
              <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-500" />
              <input
                type={showPassword ? 'text' : 'password'}
                required
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••••••"
                className="w-full rounded-xl border border-white/15 bg-white/5 pl-10 pr-12 py-2.5 text-white focus:outline-none focus:border-cyan-400" />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3.5 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-white"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          {password && (
            <div className="mt-2">
              <div className="flex gap-1 h-1.5" aria-label="Password strength">
                {['weak', 'medium', 'strong'].map((level, i) => (
                  <motion.div
                    key={level}
                    initial={{ width: 0 }}
                    animate={{ width: passwordStrength === level || (passwordStrength === 'strong' && i < 2) || (passwordStrength === 'medium' && i === 0) ? '100%' : 0 }}
                    transition={{ duration: 0.2, delay: i * 0.05 }}
                    className={`h-1.5 rounded-full flex-1 ${i === 0 ? 'bg-red-500' : i === 1 ? 'bg-yellow-500' : 'bg-green-500'}`} />
                ))}
              </motion.div>
              <p className="mt-1 text-xs font-mono text-zinc-400 capitalize">{passwordStrength} password</p>
            </div>
          )}

          <motion.button
            type="submit"
            disabled={isSubmitting}
            whileTap={{ scale: 0.98 }}
            className="w-full rounded-full bg-cyan-400 py-3 text-xs font-bold uppercase tracking-wider text-black shadow-[0_0_20px_rgba(0,229,255,0.5)] hover:bg-cyan-300 transition disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {isSubmitting ? <Loader2 className="mx-auto h-4 w-4 animate-spin" /> : 'Reset Passcode'}
          </motion.button>

          <button
            type="button"
            onClick={() => { setStep('code'); setCode(['', '', '', '', '', '']); }}
            className="w-full mt-4 rounded-full border border-white/15 bg-white/5 py-2.5 text-xs font-semibold uppercase tracking-wider text-white/70 hover:bg-white/10 hover:text-white transition"
          >
            Back to Code Entry
          </button>
        </motion.form>
      )}

      {step === 'success' && (
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          className="text-center space-y-4"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: 1, scale: 1 }}
            className="mx-auto flex h-16 w-16 items-center justify-center rounded-full border border-green-400/50 bg-green-950/70 text-green-400 shadow-[0_0_30px_rgba(52,211,153,0.4)]"
          >
            <CheckCircle2 className="h-10 w-10" />
          </motion.div>
          <h3 className="font-display text-xl font-bold text-white">
            Passcode Reset Complete
          </h3>
          <p className="text-xs text-zinc-400 max-w-xs mx-auto">
            Your passcode has been reset successfully.
          </p>
          <button
            onClick={() => onSuccess?.()}
            className="mt-4 w-full rounded-full bg-cyan-400 py-3 text-xs font-bold uppercase tracking-wider text-black shadow-[0_0_20px_rgba(0,229,255,0.5)] hover:bg-cyan-300 transition"
          >
            Sign In Now
          </button>
        </motion.div>
      )}
    </motion.div>
  );
}

export default ResetPassword;