import { useState, useEffect, useRef, useCallback } from 'react';
import { motion } from 'framer-motion';
import { Loader2, AlertCircle, MailCheck } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { submitEnquiryVerification } from '@/lib/api';

export default function VerifyCode({
  email,
  purpose = 'verify_email',
  onSuccess,
  onBack,
  onVerifyCode,
  backLabel = 'Back to Sign In',
  initialCooldown = 60,
}) {
  const { verifyEmail, resendCode } = useAuth();
  const [code, setCode] = useState(['', '', '', '', '', '']);
  const [focusedIndex, setFocusedIndex] = useState(0);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isResending, setIsResending] = useState(false);
  const [error, setError] = useState('');
  const [resendCooldown, setResendCooldown] = useState(initialCooldown);
  const [resendSuccess, setResendSuccess] = useState(false);
  const inputRefs = useRef([]);
  const submittingRef = useRef(false);

  const submitCode = useCallback(
    async (digits) => {
      const codeStr = digits.join('');
      if (codeStr.length !== 6 || submittingRef.current) return;

      submittingRef.current = true;
      setIsSubmitting(true);
      setError('');

      try {
        if (onVerifyCode) {
          await onVerifyCode(codeStr);
        } else if (purpose === 'enquiry') {
          await submitEnquiryVerification({ email, code: codeStr, purpose: 'enquiry' });
        } else {
          const res = await verifyEmail({ email, code: codeStr });
          if (!res.success) {
            throw new Error(res.message || 'Invalid or expired code.');
          }
        }
        onSuccess?.(codeStr);
      } catch (err) {
        setError(err?.message || 'Invalid or expired code.');
        setCode(['', '', '', '', '', '']);
        setFocusedIndex(0);
        inputRefs.current[0]?.focus();
      } finally {
        submittingRef.current = false;
        setIsSubmitting(false);
      }
    },
    [email, purpose, verifyEmail, onVerifyCode, onSuccess]
  );

  const handlePaste = useCallback(
    (e) => {
      e.preventDefault();
      const pasted = e.clipboardData.getData('text').trim().replace(/\D/g, '').slice(0, 6);
      if (!pasted) return;
      const nextCode = ['', '', '', '', '', ''];
      for (let i = 0; i < pasted.length; i += 1) {
        nextCode[i] = pasted[i];
      }
      setCode(nextCode);
      const nextIndex = Math.min(pasted.length, 5);
      setFocusedIndex(nextIndex);
      inputRefs.current[nextIndex]?.focus();
      if (pasted.length === 6) {
        submitCode(nextCode);
      }
    },
    [submitCode]
  );

  const handleChange = (index, value) => {
    const clean = value.replace(/\D/g, '');
    if (value && !clean) return;

    if (clean.length > 1) {
      const nextCode = [...code];
      const chars = clean.slice(0, 6 - index).split('');
      chars.forEach((ch, offset) => {
        nextCode[index + offset] = ch;
      });
      setCode(nextCode);
      const focusIdx = Math.min(index + chars.length, 5);
      setFocusedIndex(focusIdx);
      inputRefs.current[focusIdx]?.focus();
      if (nextCode.every((d) => d !== '')) {
        submitCode(nextCode);
      }
      return;
    }

    const nextCode = [...code];
    nextCode[index] = clean;
    setCode(nextCode);
    if (error) setError('');

    if (clean && index < 5) {
      setFocusedIndex(index + 1);
      inputRefs.current[index + 1]?.focus();
    }

    if (nextCode.every((d) => d !== '')) {
      submitCode(nextCode);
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
    if (resendCooldown > 0 || isResending) return;
    setIsResending(true);
    setError('');
    setResendSuccess(false);

    const res = await resendCode({ email, purpose });
    setIsResending(false);

    if (res.success) {
      setResendCooldown(60);
      setResendSuccess(true);
      window.setTimeout(() => setResendSuccess(false), 4000);
    } else {
      setError(res.message || 'Unable to resend code right now.');
    }
  };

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

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -12 }}
      className="space-y-4"
    >
      <div className="text-center space-y-2">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full border border-[#00C8E8]/50 bg-[#101B2B] text-[#00C8E8] shadow-[0_0_24px_rgba(0,200,232,0.3)]">
          <MailCheck className="h-7 w-7" />
        </div>
        <h3 className="font-display text-xl font-bold text-[#F5F8FC]">
          Enter 6-Digit Verification Code
        </h3>
        <p className="text-xs text-[#AAB7C6] max-w-xs mx-auto leading-relaxed">
          If the address is valid, a 6-digit code was sent to{' '}
          <strong className="text-white break-all">{email}</strong>.
        </p>
      </div>

      {resendSuccess && (
        <div
          role="status"
          className="rounded-xl border border-emerald-400/40 bg-emerald-500/10 p-2.5 text-center text-xs text-emerald-300"
        >
          If the email is valid, a new code has been sent.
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

      <div
        className="flex items-center justify-center gap-1.5 sm:gap-2"
        role="group"
        aria-label="6-digit verification code"
      >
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
            aria-label={`Verification digit ${index + 1} of 6`}
            autoComplete={index === 0 ? 'one-time-code' : 'off'}
            onChange={(e) => handleChange(index, e.target.value)}
            onKeyDown={(e) => handleKeyDown(index, e)}
            onPaste={handlePaste}
            onFocus={(e) => {
              setFocusedIndex(index);
              e.target.select();
            }}
            className={`w-10 h-12 sm:w-11 sm:h-13 text-center text-xl sm:text-2xl font-bold font-mono rounded-xl border-2 text-white transition-all outline-none ${
              focusedIndex === index
                ? 'border-[#00C8E8] bg-[#00C8E8]/10 shadow-[0_0_16px_rgba(0,200,232,0.3)]'
                : digit
                  ? 'border-emerald-400/50 bg-emerald-500/5'
                  : 'border-white/15 bg-white/5'
            } focus-visible:ring-2 focus-visible:ring-[#00C8E8]/50`}
          />
        ))}
      </div>

      <button
        type="button"
        disabled={isSubmitting || code.some((d) => !d)}
        onClick={() => submitCode(code)}
        className="w-full min-h-[44px] flex items-center justify-center gap-2 rounded-full bg-[#00C8E8] py-3 text-xs font-extrabold uppercase tracking-wider text-[#080F1B] shadow-[0_0_20px_rgba(0,200,232,0.4)] hover:brightness-110 transition disabled:opacity-50 disabled:cursor-not-allowed"
      >
        {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
        <span>{isSubmitting ? 'Verifying...' : 'Verify Code'}</span>
      </button>

      <div className="flex items-center justify-center">
        <button
          type="button"
          onClick={handleResend}
          disabled={resendCooldown > 0 || isSubmitting || isResending}
          className="min-h-[44px] px-4 text-xs font-mono text-[#00C8E8] hover:underline disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {isResending
            ? 'Sending code...'
            : resendCooldown > 0
              ? `Resend code in ${resendCooldown}s`
              : 'Resend 6-digit code'}
        </button>
      </div>

      {onBack && (
        <button
          type="button"
          onClick={onBack}
          className="w-full min-h-[44px] rounded-full border border-white/15 bg-white/5 py-2.5 text-xs font-semibold uppercase tracking-wider text-[#AAB7C6] hover:bg-white/10 hover:text-white transition"
        >
          {backLabel}
        </button>
      )}
    </motion.div>
  );
}
