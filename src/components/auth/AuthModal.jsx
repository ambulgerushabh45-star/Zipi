import { useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X } from 'lucide-react';
import { useFocusTrap } from '@/hooks/useFocusTrap';
import SignIn from './SignIn';
import SignUp from './SignUp';
import VerifyCode from './VerifyCode';
import ForgotPassword from './ForgotPassword';
import ResetPassword from './ResetPassword';

function AuthModal({ open, onClose }) {
  const modalRef = useRef(null);
  useFocusTrap(open, modalRef, onClose);
  const [screen, setScreen] = useState('signin'); // 'signin', 'signup', 'verify', 'forgot', 'reset'
  const [verifyEmail, setVerifyEmail] = useState('');
  const [verifyPurpose, setVerifyPurpose] = useState('verify_email');
  const [resetEmail, setResetEmail] = useState('');

  const handleClose = () => {
    onClose();
    // Reset to signin when closing
    setTimeout(() => setScreen('signin'), 200);
  };

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={handleClose}
            className="absolute inset-0 bg-black/70 backdrop-blur-sm"
          />

          <motion.div
            ref={modalRef}
            role="dialog"
            aria-modal="true"
            aria-label={
              screen === 'signin' ? 'Operator Sign In' :
              screen === 'signup' ? 'Register Operator Account' :
              screen === 'verify' ? 'Enter Verification Code' :
              screen === 'forgot' ? 'Reset Passcode' :
              'Reset Passcode'
            }
            initial={{ opacity: 0, scale: 0.95, y: 16 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 16 }}
            className="relative w-full max-w-md rounded-3xl border border-white/20 bg-neutral-900 p-8 text-white shadow-2xl outline-none"
          >
            <button
              onClick={handleClose}
              className="absolute right-4 top-4 rounded-full p-2 text-zinc-400 hover:bg-white/10 hover:text-white"
              aria-label="Close"
            >
              <X className="h-5 w-5" />
            </button>

            <AnimatePresence mode="wait">
              {screen === 'signin' && (
                <SignIn
                  key="signin"
                  onSwitchToSignUp={() => setScreen('signup')}
                  onSwitchToForgot={() => setScreen('forgot')}
                />
              )}
              {screen === 'signup' && (
                <SignUp
                  key="signup"
                  onSwitchToSignIn={() => setScreen('signin')}
                />
              )}
              {screen === 'verify' && (
                <VerifyCode
                  key="verify"
                  email={verifyEmail}
                  purpose={verifyPurpose}
                  onSuccess={() => setScreen('signin')}
                  onBack={() => setScreen('signin')}
                />
              )}
              {screen === 'forgot' && (
                <ForgotPassword
                  key="forgot"
                  onBack={() => setScreen('signin')}
                  onSuccess={(email) => {
                    setVerifyEmail(email);
                    setScreen('verify');
                  }}
                />
              )}
              {screen === 'reset' && (
                <ResetPassword
                  key="reset"
                  email={resetEmail}
                  onBack={() => setScreen('signin')}
                  onSuccess={() => setScreen('signin')}
                />
              )}
            </AnimatePresence>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

export default AuthModal;