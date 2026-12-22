import { useParams, useNavigate } from 'react-router-dom';
import { useEffect } from 'react';
import { useState } from 'react';
import { motion } from 'framer-motion';
import { Link, useLocation } from 'react-router-dom';
import { MailCheck, AlertTriangle, Mail, CheckCircle } from 'lucide-react';

export default function VerifyEmailLink() {
  const { type } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const [status, setStatus] = useState('idle');
  const [message, setMessage] = useState('');
  const [resendSuccess, setResendSuccess] = useState(false);
  const [isResending, setIsResending] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);


  useEffect(() => {
    // Handle verification link type
    if (type === 'verify') {
      setStatus('success');
      setMessage('Your email has been verified successfully. You can now sign in.');
    }
  }, [type]);

  const handleResend = async (e) => {
    e.preventDefault();
    setIsResending(true);
    setResendCooldown(10);
    try {
      const response = await fetch('/api/auth/resend-verification', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ email: location.state?.email }),
      });
      const data = await response.json();
      if (data.success) {
        setResendSuccess(true);
        setStatus('success');
        setMessage('Verification email sent. Please check your inbox.');
      } else {
        setStatus('error');
        setMessage(data.message || 'Failed to resend verification link.');
      }
    } catch {
      setStatus('error');
      setMessage('Error resending verification link. Please try again.');
    } finally {
      setIsResending(false);
      if (resendCooldown > 0) {
        const interval = setInterval(() => {
          setResendCooldown((prev) => {
            if (prev <= 1) {
              clearInterval(interval);
              return 0;
            }
            return prev - 1;
          });
        }, 1000);
      }
    }
  };

  if (status === 'success') {
    return (
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        className="min-h-[calc(100vh-8rem)] flex items-center justify-center px-4 py-12"
      >
        <div className="w-full max-w-md space-y-4">
          <div>
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full border border-emerald-400/50 bg-emerald-950/60 text-emerald-400 shadow-[0_0_30px_rgba(52,211,153,0.35)]">
              <MailCheck className="h-8 w-8" />
            </div>
            <h2 className="font-display text-xl font-bold text-[#F5F8FC] text-center">New Link Sent</h2>
            <p role="status" className="text-xs text-[#AAB7C6] text-center max-w-xs mx-auto">
              A new verification link has been sent to your email address. Please check your inbox.
            </p>
          </div>
          {resendSuccess && (
            <p role="status" className="text-xs text-[#AAB7C6] text-center max-w-xs mx-auto mt-2">
              Verification email sent
            </p>
          )}
        </div>
      </motion.div>
    );
  }

  if (status === 'error') {
    return (
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        className="min-h-[calc(100vh-8rem)] flex items-center justify-center px-4 py-12"
      >
        <div className="w-full max-w-md space-y-4">
          <div>
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full border border-red-500/50 bg-red-950/60 text-red-400 shadow-[0_0_30px_rgba(239,68,68,0.3)]">
              <AlertTriangle className="h-8 w-8" />
            </div>
            <h2 className="font-display text-xl font-bold text-[#F5F8FC] text-center">Verification Failed</h2>
            <p className="text-xs text-[#AAB7C6] text-center max-w-xs mx-auto">{message}</p>
          </div>
          {resendSuccess && (
            <p role="status" className="text-xs text-[#AAB7C6] text-center max-w-xs mx-auto mt-2">
              Verification email sent
            </p>
          )}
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
        </div>
      </motion.div>
    );
  }

  // idle state - show initial form
  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      className="min-h-[calc(100vh-8rem)] flex items-center justify-center px-4 py-12"
    >
      <div className="w-full max-w-md space-y-4">
        <p className="text-center text-[#94a3b8]">Check your email for verification link</p>
      </div>
    </motion.div>
  );
}