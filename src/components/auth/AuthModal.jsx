import { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { CheckCircle2, Lock, LogOut, ShieldCheck, User, X, Loader2 } from 'lucide-react';
import { useFocusTrap } from '@/hooks/useFocusTrap';
import { useAuth } from '@/context/AuthContext';
import SignIn from './SignIn';
import SignUp from './SignUp';
import VerifyCode from './VerifyCode';
import ForgotPassword from './ForgotPassword';
import ResetPassword from './ResetPassword';

export default function AuthModal({ open, onClose, initialScreen = 'signin' }) {
  const modalRef = useRef(null);
  const { user, role, logout, changePassword } = useAuth();
  const [screen, setScreen] = useState(initialScreen);
  const [verifyEmail, setVerifyEmail] = useState('');
  const [resetEmail, setResetEmail] = useState('');
  const [signInNotice, setSignInNotice] = useState('');

  // Change password state for signed-in Account view
  const [showChangePwd, setShowChangePwd] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [pwdStatus, setPwdStatus] = useState({ error: '', success: '', loading: false });

  useFocusTrap(open, modalRef, onClose);

  useEffect(() => {
    if (open) {
      setScreen(initialScreen);
      setSignInNotice('');
      setShowChangePwd(false);
      setPwdStatus({ error: '', success: '', loading: false });
    }
  }, [open, initialScreen]);

  const handleClose = () => {
    onClose?.();
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    setPwdStatus({ error: '', success: '', loading: true });
    const res = await changePassword({ currentPassword, newPassword });
    if (res.success) {
      setCurrentPassword('');
      setNewPassword('');
      setShowChangePwd(false);
      setSignInNotice('Password updated. Please sign in with your new password.');
      setScreen('signin');
      setPwdStatus({ error: '', success: res.message, loading: false });
    } else {
      setPwdStatus({ error: res.message || 'Unable to change password.', success: '', loading: false });
    }
  };

  const dialogLabel = user
    ? 'Operator Account'
    : screen === 'signup'
      ? 'Create Operator Account'
      : screen === 'verify'
        ? 'Verify Email'
        : screen === 'forgot'
          ? 'Forgot Password'
          : screen === 'reset'
            ? 'Reset Password'
            : 'Operator Sign In';

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center p-3 sm:p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={handleClose}
            className="absolute inset-0 bg-black/75 backdrop-blur-sm"
          />

          <motion.div
            ref={modalRef}
            role="dialog"
            aria-modal="true"
            aria-label={dialogLabel}
            initial={{ opacity: 0, scale: 0.95, y: 16 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 16 }}
            className="relative w-full max-w-md max-h-[90dvh] overflow-y-auto rounded-3xl border border-[#AAB7C6]/25 bg-[#080F1B] p-5 sm:p-7 text-[#F5F8FC] shadow-[0_0_50px_rgba(0,200,232,0.18)] outline-none"
          >
            <button
              type="button"
              onClick={handleClose}
              className="absolute right-3.5 top-3.5 flex h-11 w-11 items-center justify-center rounded-full text-[#AAB7C6] hover:bg-white/10 hover:text-white transition"
              aria-label="Close modal"
            >
              <X className="h-5 w-5" />
            </button>

            <div className="flex items-center gap-3 mb-5 pr-10">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#00C8E8]/15 text-[#00C8E8] border border-[#00C8E8]/40">
                <User className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <span className="block text-[10px] font-mono uppercase tracking-widest text-[#00C8E8]">
                  ZIPI FLEET PORTAL
                </span>
                <h2 className="text-lg sm:text-xl font-bold font-display text-[#F5F8FC] truncate">
                  {dialogLabel}
                </h2>
              </div>
            </div>

            {user ? (
              <div className="space-y-4">
                <div className="rounded-2xl border border-white/10 bg-[#101B2B] p-4 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-display text-base font-bold text-white truncate">
                      {user.name}
                    </span>
                    <span className="rounded-full border border-[#00C8E8]/40 bg-[#00C8E8]/15 px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase text-[#00C8E8]">
                      {role === 'admin' ? 'ADMIN' : 'OPERATOR'}
                    </span>
                  </div>
                  <p className="font-mono text-xs text-[#AAB7C6] break-all">{user.email}</p>
                  <div className="flex items-center gap-1.5 text-xs text-emerald-300 font-mono pt-1">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    <span>{user.emailVerified ? 'Email Verified' : 'Verification Pending'}</span>
                  </div>
                </div>

                {!showChangePwd ? (
                  <button
                    type="button"
                    onClick={() => setShowChangePwd(true)}
                    className="w-full min-h-[44px] flex items-center justify-center gap-2 rounded-full border border-white/15 bg-white/5 px-4 py-2.5 text-xs font-semibold uppercase tracking-wider text-[#F5F8FC] hover:border-[#00C8E8] hover:text-[#00C8E8] transition"
                  >
                    <Lock className="h-4 w-4" />
                    <span>Change Password</span>
                  </button>
                ) : (
                  <form onSubmit={handleChangePassword} className="space-y-3 rounded-2xl border border-white/10 bg-white/[0.03] p-4">
                    <div>
                      <label htmlFor="acct-curr-pwd" className="block text-[11px] font-mono text-[#AAB7C6] mb-1">
                        Current Password
                      </label>
                      <input
                        id="acct-curr-pwd"
                        type="password"
                        required
                        autoComplete="current-password"
                        value={currentPassword}
                        onChange={(e) => setCurrentPassword(e.target.value)}
                        className="min-h-[44px] w-full rounded-xl border border-white/15 bg-[#080F1B] px-3 py-2 text-sm text-white focus:border-[#00C8E8] outline-none"
                      />
                    </div>
                    <div>
                      <label htmlFor="acct-new-pwd" className="block text-[11px] font-mono text-[#AAB7C6] mb-1">
                        New Password (min 10 chars)
                      </label>
                      <input
                        id="acct-new-pwd"
                        type="password"
                        required
                        autoComplete="new-password"
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        className="min-h-[44px] w-full rounded-xl border border-white/15 bg-[#080F1B] px-3 py-2 text-sm text-white focus:border-[#00C8E8] outline-none"
                      />
                    </div>
                    {pwdStatus.error && (
                      <p role="alert" className="text-xs text-red-400">
                        {pwdStatus.error}
                      </p>
                    )}
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => setShowChangePwd(false)}
                        className="flex-1 min-h-[44px] rounded-full border border-white/15 text-xs uppercase text-[#AAB7C6] hover:text-white"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        disabled={pwdStatus.loading}
                        className="flex-1 min-h-[44px] flex items-center justify-center gap-1.5 rounded-full bg-[#00C8E8] text-xs font-extrabold uppercase text-[#080F1B] disabled:opacity-50"
                      >
                        {pwdStatus.loading && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                        <span>Update</span>
                      </button>
                    </div>
                  </form>
                )}

                <div className="flex items-center justify-between text-[11px] font-mono text-[#AAB7C6] px-1">
                  <span className="flex items-center gap-1.5">
                    <ShieldCheck className="h-3.5 w-3.5 text-[#00C8E8]" />
                    <span>HttpOnly Cookie Session</span>
                  </span>
                </div>

                <button
                  type="button"
                  onClick={async () => {
                    await logout();
                    handleClose();
                  }}
                  className="w-full min-h-[44px] flex items-center justify-center gap-2 rounded-full border border-red-500/40 bg-red-500/10 py-3 text-xs font-bold uppercase tracking-wider text-red-300 hover:bg-red-500/20 transition"
                >
                  <LogOut className="h-4 w-4" />
                  <span>Sign Out</span>
                </button>
              </div>
            ) : (
              <AnimatePresence mode="wait">
                {screen === 'signin' && (
                  <SignIn
                    key="signin"
                    notice={signInNotice}
                    onSwitchToSignUp={() => {
                      setSignInNotice('');
                      setScreen('signup');
                    }}
                    onSwitchToForgot={() => {
                      setSignInNotice('');
                      setScreen('forgot');
                    }}
                    onNeedsVerification={(targetEmail) => {
                      setVerifyEmail(targetEmail);
                      setScreen('verify');
                    }}
                    onSuccess={handleClose}
                  />
                )}
                {screen === 'signup' && (
                  <SignUp
                    key="signup"
                    onSwitchToSignIn={() => setScreen('signin')}
                    onSuccess={(registeredEmail) => {
                      setVerifyEmail(registeredEmail);
                      setScreen('verify');
                    }}
                  />
                )}
                {screen === 'verify' && (
                  <VerifyCode
                    key="verify"
                    email={verifyEmail}
                    purpose="verify_email"
                    onSuccess={() => {
                      setSignInNotice('Email verified. Please sign in to continue.');
                      setScreen('signin');
                    }}
                    onBack={() => setScreen('signin')}
                  />
                )}
                {screen === 'forgot' && (
                  <ForgotPassword
                    key="forgot"
                    onBack={() => setScreen('signin')}
                    onSuccess={(targetEmail) => {
                      setResetEmail(targetEmail);
                      setScreen('reset');
                    }}
                  />
                )}
                {screen === 'reset' && (
                  <ResetPassword
                    key="reset"
                    email={resetEmail}
                    onBack={() => setScreen('signin')}
                    onSuccess={() => {
                      setSignInNotice('Password reset complete. Sign in with your new password.');
                      setScreen('signin');
                    }}
                  />
                )}
              </AnimatePresence>
            )}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
