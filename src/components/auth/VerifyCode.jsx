import { useState, useEffect, useRef, useCallback } from 'react';
import { motion } from 'framer-motion';
import { Loader2, RotateCcw, AlertCircle, CheckCircle2 } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';

export default function VerifyCode({ email, purpose = 'verify_email', onSuccess, onBack }) {
  const { verifyEmail, resendCode } = useAuth();
  const [code, setCode] = useState(['', '', '', '', '', '']);
  const [focusedIndex, setFocusedIndex] = useState(0);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [resendCooldown, setResendCooldown] = useState(0);
  const [resendSuccess, setResendSuccess] = useState(false);
  const inputRefs = useRef(Array(6).fill(null).map(() => useRef(null)));

  // Handle paste event
  const handlePaste = useCallback((e) => {
    e.preventDefault();
    const pasted = e.clipboardData.getData('text').trim().replace(/\D/g, '').slice(0, 6);
    if (pasted.length > 0) {
      const digits = pasted.split('');
      digits.forEach((digit, i) => {
        if (i < 6) setCode((prev) => {
          const next = [...prev];
          next[i] = digit;
          return next;
        });
      });
      // Focus next empty or last
      const nextIndex = Math.min(pasted.length, 5);
      setFocusedIndex(nextIndex);
      inputRefs.current[nextIndex]?.current?.focus();
    }
  }, []);

  const handleChange = (index, value) => {
    if (!/^\d*$/.test(value)) return;
    const nextCode = [...code];
    nextCode[index] = value.slice(-1);
    setCode(nextCode);

    if (value && index < 5) {
      setFocusedIndex(index + 1);
      inputRefs.current[index + 1]?.current?.focus();
    } else if (!value && index > 0) {
      setFocusedIndex(index - 1);
      inputRefs.current[index - 1]?.current?.focus();
    }

    // Auto-submit when all filled
    if (nextCode.every((d) => d !== '')) {
      setTimeout(() => handleSubmit(), 100);
    }
  };

  const handleKeyDown = (index, e) => {
    if (e.key === 'Backspace' && !code[index] && index > 0) {
      setFocusedIndex(index - 1);
      inputRefs.current[index - 1]?.current?.focus();
    } else if (e.key === 'ArrowLeft' && index > 0) {
      setFocusedIndex(index - 1);
      inputRefs.current[index - 1]?.current?.focus();
    } else if (e.key === 'ArrowRight' && index < 5) {
      setFocusedIndex(index + 1);
      inputRefs.current[index + 1]?.current?.focus();
    }
  };

  const handleSubmit = useCallback(async () => {
    const codeStr = code.join('');
    if (codeStr.length !== 6) return;

    setIsSubmitting(true);
    setError('');

    try {
      const response = await fetch('/api/auth/verify-email', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-csrf-token': document.cookie.match(/csrf_token=([^;]+)/)?.[1] || '',
        },
        credentials: 'include',
        body: JSON.stringify({ email, code: codeStr }),
      });

      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Verification failed');

      onSuccess?.();
    } catch (err) {
      setError(err.message || 'Invalid or expired code');
      // Clear code on error
      setCode(['', '', '', '', '', '']);
      setFocusedIndex(0);
      inputRefs.current[0]?.current?.focus();
    } finally {
      setIsSubmitting(false);
    }
  }, [email, purpose, code, onSuccess]);

  const handleResend = useCallback(async () => {
    if (resendCooldown > 0) return;

    try {
      const response = await fetch('/api/auth/resend-code', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-csrf-token': document.cookie.match(/csrf_token=([^;]+)/)?.[1] || '',
        },
        credentials: 'include',
        body: JSON.stringify({ email, purpose }),
      });

      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Failed to resend code');

      setResendCooldown(60);
      setResendSuccess(true);
      setTimeout(() => setResendSuccess(false), 3000);
    } catch (err) {
      setError(err.message || 'Failed to resend code');
    }
  }, [email, purpose]);

  // Countdown timer
  useEffect(() => {
    if (resendCooldown > 0) {
      const timer = setInterval(() => {
        setResendCooldown((prev) => prev - 1);
      }, 1000);
      return () => clearInterval(timer);
    }
  }, [resendCooldown]);

  // Auto-focus first input
  useEffect(() => {
    inputRefs.current[0]?.current?.focus();
  }, []);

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
          <Loader2 className="h-8 w-8 animate-spin" />
        </motion.div>
        <h3 className="font-display text-xl font-bold text-white">
          Enter 6-Digit Code
        </h3>
        <p className="text-xs text-zinc-400 max-w-xs mx-auto">
          A verification code has been sent to <strong className="text-white truncate max-w-[200px] block">{email}</strong>.
        </p>
        {resendSuccess && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            className="text-xs text-green-400"
          >
            New code sent successfully
          </motion.div>
        )}
      </div>

      {error && (
        <motion.div
          initial={{ opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          className="flex items-center gap-2 rounded-xl border border-red-500/40 bg-red-500/10 p-3 text-red-400 text-xs"
        >
          <AlertCircle className="h-4 w-5 shrink-0" />
          <span className="text-sm">{error}</span>
        </motion.div>
      )}

      <div className="flex items-center justify-center gap-2">
        {code.map((digit, index) => (
          <motion.input
            key={index}
            ref={inputRefs.current[index]}
            type="text"
            inputMode="numeric"
            pattern="[0-9]*"
            maxLength={1}
            value={code[index]}
            onChange={(e) => handleChange(index, e.target.value)}
            onKeyDown={(e) => handleKeyDown(index, e)}
            onPaste={handlePaste}
            onFocus={() => setFocusedIndex(index)}
            autoComplete="one-time-code"
            className={`w-10 h-12 sm:w-12 sm:h-14 text-center text-2xl sm:text-3xl font-bold font-mono rounded-xl border-2 transition-all ${
              focusedIndex === index
                ? 'border-cyan-400 bg-cyan-500/10 shadow-[0_0_16px_rgba(0,229,255,0.3)]'
                : code[index]
                  ? 'border-green-500/50 bg-green-500/5'
                  : 'border-white/15 bg-white/5'
            } focus-visible:border-cyan-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400/50`}
            onFocus={(e) => e.target.select()}
          />
        ))}
      </motion.div>

      <div className="flex items-center justify-center gap-4 pt-2">
        <button
          onClick={handleResend}
          disabled={resendCooldown > 0 || isSubmitting}
          className="text-xs font-mono text-cyan-400 hover:underline disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {resendCooldown > 0
            ? `Resend in ${resendCooldown}s`
            : isSubmitting
              ? <Loader2 className="inline h-3 w-3 animate-spin" />
              : 'Resend Code'}
        </button>
      </div>

      {resendSuccess && (
        <motion.div
          initial={{ opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          className="text-xs text-green-400 text-center"
        >
          New code sent successfully
        </motion.div>
      )}

      <button
        type="button"
        onClick={onBack}
        className="w-full mt-4 rounded-full border border-white/15 bg-white/5 py-2.5 text-xs font-semibold uppercase tracking-wider text-white/70 hover:bg-white/10 hover:text-white transition"
      >
        Back to Sign In
      </button>
    </motion.div>
  );
}

export default VerifyCode;