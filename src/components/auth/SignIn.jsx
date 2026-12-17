import { useState } from 'react';
import { motion } from 'framer-motion';
import { Mail, Lock, Eye, EyeOff, AlertCircle, ShieldCheck } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';

export default function SignIn({ onSwitchToSignUp, onSwitchToForgot }) {
  const { login, error: authError, clearError } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errors, setErrors] = useState({});

  const validate = () => {
    const newErrors = {};
    if (!email.trim()) newErrors.email = 'Email is required';
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) newErrors.email = 'Invalid email format';
    if (!password) newErrors.password = 'Password is required';
    else if (password.length < 10) newErrors.password = 'Password must be at least 10 characters';
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    clearError();
    if (!validate()) return;

    setIsSubmitting(true);
    const result = await login({ email: email.trim(), password });
    setIsSubmitting(false);
    if (!result.success) {
      setErrors({ form: result.message });
    }
  };

  const passwordStrength = password.length >= 10 ? 'strong' : password.length >= 8 ? 'medium' : 'weak';

  return (
    <motion.form
      onSubmit={handleSubmit}
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -16 }}
      className="space-y-4"
      initial={false}
    >
      {(authError || errors.form) && (
        <motion.div
          initial={{ opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          className="flex items-center gap-2 rounded-xl border border-red-500/40 bg-red-500/10 p-3 text-red-400 text-xs"
        >
          <AlertCircle className="h-4 w-5 shrink-0" />
          <span className="text-sm">{authError || errors.form}</span>
        </motion.div>
      )}

      <div>
        <label className="block text-zinc-400 mb-1 text-xs">Operator Email</label>
        <div className="relative">
          <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-500" />
          <input
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              if (errors.email) setErrors((prev) => ({ ...prev, email: undefined }));
            }}
            placeholder="pilot@zipi.aero"
            className={`w-full rounded-xl border border-white/15 bg-white/5 pl-10 pr-4 py-2.5 text-white focus:outline-none focus:border-cyan-400 ${
              errors.email ? 'border-red-500/50' : ''
            }`} />
          {errors.email && (
            <span className="absolute right-3.5 top-1/2 -translate-y-1/2 text-red-400 text-xs">
              {errors.email}
            </span>
          )}
        </div>
      </div>

      <div>
        <label className="block text-zinc-400 mb-1 text-xs">Passcode / Keyphrase</label>
        <div className="relative">
          <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-500" />
          <input
            type={showPassword ? 'text' : 'password'}
            required
            autoComplete="current-password"
            value={password}
            onChange={(e) => {
              setPassword(e.target.value);
              if (errors.password) setErrors((prev) => ({ ...prev, password: undefined }));
            }}
            placeholder="••••••••••••"
            className={`w-full rounded-xl border border-white/15 bg-white/5 pl-10 pr-12 py-2.5 text-white focus:outline-none focus:border-cyan-400 ${
              errors.password ? 'border-red-500/50' : ''
            }`} />
          <button
            type="button"
            onClick={() => setShowPassword(!showPassword)}
            className="absolute right-3.5 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-white"
            aria-label={showPassword ? 'Hide password' : 'Show password'}
          >
            {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </button>
          {errors.password && (
            <span className="absolute right-30 top-1/2 -translate-y-1/2 text-red-400 text-xs">
              {errors.password}
            </span>
          )}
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
                className={`h-1.5 rounded-full flex-1 ${
                  i === 0 ? 'bg-red-500' : i === 1 ? 'bg-yellow-500' : 'bg-green-500'
                }`} />
            ))}
          </div>
          <p className="mt-1 text-xs font-mono text-zinc-400 capitalize">{passwordStrength} password</p>
        </div>
      )}

      <div className="flex items-center justify-between text-[11px] pt-1">
        <span className="flex items-center gap-1.5 text-zinc-400">
          <ShieldCheck className="h-3.5 w-3.5 text-cyan-400" />
          <span>2FA Biometric Encrypted</span>
        </span>
        <button
          type="button"
          onClick={onSwitchToForgot}
          className="text-cyan-400 hover:underline text-xs"
        >
          Forgot passcode?
        </button>
      </div>

      <motion.button
        type="submit"
        disabled={isSubmitting}
        whileTap={{ scale: 0.98 }}
        className="w-full rounded-full bg-cyan-400 py-3 text-xs font-bold uppercase tracking-wider text-black shadow-[0_0_20px_rgba(0,229,255,0.5)] hover:bg-cyan-300 transition disabled:opacity-50 disabled:cursor-not-allowed"
      >
        {isSubmitting ? 'Verifying...' : 'Access Flight Systems'}
      </motion.button>

      <div className="flex items-center justify-between text-[11px] pt-1">
        <span className="flex items-center gap-1.5 text-zinc-400">
          <ShieldCheck className="h-3.5 w-3.5 text-cyan-400" />
          <span>2FA Biometric Encrypted</span>
        </span>
        <button
          type="button"
          onClick={onSwitchToSignUp}
          className="text-cyan-400 hover:underline"
        >
          Need an account?
        </button>
      </div>
    </motion.form>
  );
}