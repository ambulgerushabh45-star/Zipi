import { useEffect, useState, useRef } from 'react';
import { motion } from 'framer-motion';
import { Loader2, MailCheck, AlertCircle, AlertTriangle } from 'lucide-react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';

export default function VerifyEmailLink() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { verifyEmail, resendCode } = useAuth();

  const email = searchParams.get('email') || '';
  const token = searchParams.get('token') || '';

  const [status, setStatus] = useState('verifying'); // 'verifying' | 'success' | 'error'
  const [message, setMessage] = useState('');
  const [isResending, setIsResending] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);
  const [resendSuccess, setResendSuccess] = useState(false);
  const hasVerifiedRef = useRef(false);

  useEffect(() => {
    if (!email || !token) {
      setStatus('error');
      setMessage('Invalid verification link. Please request a new one.');
      return;
    }

    // Guard against React 18 StrictMode double-invocation in dev
    if (hasVerifiedRef.current) return;
    hasVerifiedRef.current = true;

    const doVerify = async () => {
      try {
        const result = await verifyEmail({ email, token });
        if (result.success) {
          setStatus('success');
          setMessage(result.message || 'Email verified successfully.');
        } else {
          setStatus('error');
          setMessage(result.message || 'Invalid or expired link. Please request a new one.');
        }
      } catch {
        setStatus('error');
        setMessage('Unable to verify email. Please try again.');
      }
    };

    doVerify();
  }, [email, token, verifyEmail]);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = setInterval(() => setResendCooldown((prev) => Math.max(0, prev - 1)), 1000);
    return () => clearInterval(timer);
  }, [resendCooldown]);

  const handleResend = async () => {
    if (resendCooldown > 0 || isResending || !email) return;
    setIsResending(true);
    setMessage('');
    try {
      const result = await resendCode({ email, purpose: 'verify_email' });
      if (result.success) {
        setResendCooldown(60);
        setResendSuccess(true);
        setTimeout(() => setResendSuccess(false), 4000);
      } else {
        setMessage(result.message || 'Unable to resend link.');
      }
    } catch {
      setMessage('Unable to resend link. Please try again.');
    } finally {
      setIsResending(false);
    }
  };

  if (status === 'verifying') {
    return (
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        className="min-h-[calc(100vh-8rem)] flex items-center justify-center px-4 py-12"
      >
        <div className="w-full max-w-md text-center space-y-4">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full border border-[#00C8E8]/50 bg-[#101B2B] text-[#00C8E8] shadow-[0_0_30px_rgba(0,200,232,0.3)]">
            <Loader2 className="h-8 w-8 animate-spin" />
          </div>
          <h2 className="font-display text-xl font-bold text-[#F5F8FC]">Verifying Email</h2>
          <p className="text-xs text-[#AAB7C6] max-w-xs mx-auto">
            Please wait while we verify your email address.
          </p>
        </div>
      </motion.div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      className="min-h-[calc(100vh-8rem)] flex items-center justify-center px-4 py-12"
    >
      <div className="w-full max-w-md space-y-4">
        {status === 'success' ? (
          <>
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full border border-emerald-400/50 bg-emerald-950/60 text-emerald-400 shadow-[0_0_30px_rgba(52,211,153,0.35)]">
              <MailCheck className="h-8 w-8" />
            </div>
            <h2 className="font-display text-xl font-bold text-[#F5F8FC] text-center">Email Verified</h2>
            <p className="text-xs text-[#AAB7C6] text-center max-w-xs mx-auto">
              {message || 'Your email has been verified successfully. You can now sign in.'}
            </p>
            <button
              onClick={() => navigate('/signin')}
              className="w-full min-h-[44px] rounded-full bg-[#00C8E8] py-3 text-xs font-extrabold uppercase tracking-wider text-[#080F1B] shadow-[0_0_20px_rgba(0,200,232,0.45)] hover:brightness-110 transition"
            >
              Sign In
            </button>
          </>
        ) : (
          <>
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full border border-red-500/50 bg-red-950/60 text-red-400 shadow-[0_0_30px_rgba(239,68,68,0.3)]">
              <AlertTriangle className="h-8 w-8" />
            </div>
            <h2 className="font-display text-xl font-bold text-[#F5F8FC] text-center">Verification Failed</h2>
            <p className="text-xs text-[#AAB7C6] text-center max-w-xs mx-auto">{message}</p>

            <div className="space-y-3">
              <button
                onClick={handleResend}
                disabled={resendCooldown > 0 || isResending}
                className="w-full min-h-[44px] rounded-full bg-[#00C8E8] py-3 text-xs font-extrabold uppercase tracking-wider text-[#080F1B] shadow-[0_0_20px_rgba(0,200,232,0.45)] hover:brightness-110 transition disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isResending ? 'Sending...' : resendCooldown > 0 ? `Resend link in ${resendCooldown}s` : 'Resend Verification Link'}
              </button>
              <button
                onClick={() => navigate('/signup')}
                className="w-full min-h-[44px] rounded-full border border-white/15 bg-white/5 py-2.5 text-xs font-semibold uppercase tracking-wider text-[#AAB7C6] hover:bg-white/10 hover:text-white transition"
              >
                Create New Account
              </button>
            </div>
          </>
        )}
      </div>
    </motion.div>
  );
}