import { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { Mail, Lock, User, Building2, Eye, EyeOff, AlertCircle, Loader2 } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';

const COMMON_PASSWORDS = new Set([
  'password', 'password123', 'password1', '123456', '123456789', '12345678',
  'qwerty', 'qwerty123', 'abc123', 'letmein', 'welcome', 'welcome123', 'admin', 'admin123',
]);

function checkPasswordStrength(password, email, name) {
  if (!password) return 'Password is required.';
  if (password.length < 10 || password.length > 128) {
    return 'Password must be between 10 and 128 characters.';
  }
  const lower = password.toLowerCase();
  if (lower === String(email || '').trim().toLowerCase() || lower === String(name || '').trim().toLowerCase()) {
    return 'Password must not match your email or name.';
  }
  if (COMMON_PASSWORDS.has(lower)) {
    return 'Password is too common. Please choose a stronger one.';
  }
  const categories = [
    /[a-z]/.test(password),
    /[A-Z]/.test(password),
    /\d/.test(password),
    /[^a-zA-Z0-9]/.test(password),
  ].filter(Boolean).length;
  if (categories < 3) {
    return 'Use at least 3 of: lowercase, uppercase, number, special character.';
  }
  return null;
}

export default function SignUp({ onSwitchToSignIn, onSuccess }) {
  const { register, error: authError, clearError } = useAuth();
  const nameInputRef = useRef(null);
  const [formData, setFormData] = useState({
    name: '',
    company: '',
    email: '',
    password: '',
  });
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errors, setErrors] = useState({});
  const [showVerifyScreen, setShowVerifyScreen] = useState(false);
  const [registeredEmail, setRegisteredEmail] = useState('');

  useEffect(() => {
    const t = window.setTimeout(() => nameInputRef.current?.focus(), 60);
    return () => window.clearTimeout(t);
  }, []);

  const validate = () => {
    const newErrors = {};
    if (!formData.name.trim() || formData.name.trim().length < 2) {
      newErrors.name = 'Name must be at least 2 characters.';
    }
    if (formData.company && formData.company.length > 140) {
      newErrors.company = 'Organization name cannot exceed 140 characters.';
    }
    if (!formData.email.trim()) {
      newErrors.email = 'Email is required.';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email.trim())) {
      newErrors.email = 'Please use a valid, permanent email address.';
    }
    const pwdErr = checkPasswordStrength(formData.password, formData.email, formData.name);
    if (pwdErr) newErrors.password = pwdErr;

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleChange = (field, value) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
    if (errors[field] || errors.form) {
      setErrors((prev) => ({ ...prev, [field]: undefined, form: undefined }));
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    clearError();
    if (!validate()) return;

    setIsSubmitting(true);
    const trimmedEmail = formData.email.trim();
    const result = await register({
      email: trimmedEmail,
      password: formData.password,
      name: formData.name.trim(),
      company: formData.company.trim(),
    });
    setIsSubmitting(false);

    if (result.success) {
      setRegisteredEmail(trimmedEmail);
      setShowVerifyScreen(true);
    } else {
      setErrors((prev) => ({ ...prev, form: result.message }));
    }
  };

  const handleVerifyScreenClose = () => {
    setShowVerifyScreen(false);
    setRegisteredEmail('');
    onSuccess?.(registeredEmail);
  };

  const bannerMessage = errors.form || authError;
  const pwdCats = [
    /[a-z]/.test(formData.password),
    /[A-Z]/.test(formData.password),
    /\d/.test(formData.password),
    /[^a-zA-Z0-9]/.test(formData.password),
  ].filter(Boolean).length;
  const strengthLevel =
    formData.password.length >= 10 && pwdCats >= 3
      ? 'strong'
      : formData.password.length >= 8
        ? 'medium'
        : 'weak';

  if (showVerifyScreen) {
    return (
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -12 }}
        className="space-y-4"
      >
        <div className="text-center space-y-2">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full border border-[#00C8E8]/50 bg-[#101B2B] text-[#00C8E8] shadow-[0_0_30px_rgba(0,200,232,0.3)]">
            <Loader2 className="h-8 w-8 animate-spin" />
          </div>
          <h2 className="font-display text-xl font-bold text-[#F5F8FC]">Check Your Inbox</h2>
          <p className="text-xs text-[#AAB7C6] max-w-xs mx-auto leading-relaxed">
            A verification link has been sent to <strong className="text-white break-all">{registeredEmail}</strong>.
            Please click the link to verify your email address.
          </p>
        </div>

        <button
          type="button"
          onClick={handleVerifyScreenClose}
          className="w-full min-h-[44px] rounded-full bg-[#00C8E8] py-3 text-xs font-extrabold uppercase tracking-wider text-[#080F1B] shadow-[0_0_20px_rgba(0,200,232,0.45)] hover:brightness-110 transition"
        >
          Continue to Sign In
        </button>

        <button
          type="button"
          onClick={onSwitchToSignIn}
          className="w-full min-h-[44px] rounded-full border border-white/15 bg-white/5 py-2.5 text-xs font-semibold uppercase tracking-wider text-[#AAB7C6] hover:bg-white/10 hover:text-white transition"
        >
          Back to Sign In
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
      className="space-y-3.5"
      noValidate
    >
      {bannerMessage && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-xl border border-red-500/40 bg-red-500/10 p-3 text-red-300 text-xs"
        >
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-red-400" />
          <span>{bannerMessage}</span>
        </div>
      )}

      <div>
        <label htmlFor="signup-name" className="block text-[#AAB7C6] mb-1 text-xs font-mono">
          Full Name *
        </label>
        <div className="relative">
          <User className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-500" />
          <input
            ref={nameInputRef}
            id="signup-name"
            type="text"
            required
            autoComplete="name"
            data-autofocus="true"
            value={formData.name}
            onChange={(e) => handleChange('name', e.target.value)}
            placeholder="Alex Vance"
            className={`min-h-[44px] w-full rounded-xl border bg-white/5 pl-10 pr-4 py-2.5 text-sm text-white placeholder-zinc-500 focus:outline-none focus:border-[#00C8E8] ${
              errors.name ? 'border-red-500/60' : 'border-white/15'
            }`}
          />
        </div>
        {errors.name && <p role="alert" className="mt-1 text-xs text-red-400">{errors.name}</p>}
      </div>

      <div>
        <label htmlFor="signup-company" className="block text-[#AAB7C6] mb-1 text-xs font-mono">
          Organization / Agency
        </label>
        <div className="relative">
          <Building2 className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-500" />
          <input
            id="signup-company"
            type="text"
            autoComplete="organization"
            value={formData.company}
            onChange={(e) => handleChange('company', e.target.value)}
            placeholder="Organization name (optional)"
            className={`min-h-[44px] w-full rounded-xl border bg-white/5 py-2.5 pl-10 pr-4 text-sm text-white placeholder-zinc-500 focus:outline-none focus:border-[#00C8E8] ${
              errors.company ? 'border-red-500/60' : 'border-white/15'
            }`}
          />
        </div>
        {errors.company && <p role="alert" className="mt-1 text-xs text-red-400">{errors.company}</p>}
      </div>

      <div>
        <label htmlFor="signup-email" className="block text-[#AAB7C6] mb-1 text-xs font-mono">
          Official Email *
        </label>
        <div className="relative">
          <Mail className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-500" />
          <input
            id="signup-email"
            type="email"
            required
            autoComplete="email"
            value={formData.email}
            onChange={(e) => handleChange('email', e.target.value)}
            placeholder="name@organization.com"
            className={`min-h-[44px] w-full rounded-xl border bg-white/5 pl-10 pr-4 py-2.5 text-sm text-white placeholder-zinc-500 focus:outline-none focus:border-[#00C8E8] ${
              errors.email ? 'border-red-500/60' : 'border-white/15'
            }`}
          />
        </div>
        {errors.email && <p role="alert" className="mt-1 text-xs text-red-400">{errors.email}</p>}
      </div>

      <div>
        <label htmlFor="signup-password" className="block text-[#AAB7C6] mb-1 text-xs font-mono">
          Password (min 10 chars) *
        </label>
        <div className="relative">
          <Lock className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-500" />
          <input
            id="signup-password"
            type={showPassword ? 'text' : 'password'}
            required
            autoComplete="new-password"
            value={formData.password}
            onChange={(e) => handleChange('password', e.target.value)}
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
        {errors.password && <p role="alert" className="mt-1 text-xs text-red-400">{errors.password}</p>}

        {formData.password && (
          <div className="mt-2">
            <div className="flex gap-1 h-1.5" aria-label="Password strength">
              <span className="h-1.5 flex-1 rounded-full bg-red-500" />
              <span className={`h-1.5 flex-1 rounded-full ${strengthLevel === 'medium' || strengthLevel === 'strong' ? 'bg-amber-400' : 'bg-white/10'}`} />
              <span className={`h-1.5 flex-1 rounded-full ${strengthLevel === 'strong' ? 'bg-emerald-400' : 'bg-white/10'}`} />
            </div>
            <p className="mt-1 text-[11px] font-mono text-[#AAB7C6]">
              Strength: <span className="capitalize text-white">{strengthLevel}</span>
            </p>
          </div>
        )}
      </div>

      <button
        type="submit"
        disabled={isSubmitting}
        className="w-full min-h-[44px] flex items-center justify-center gap-2 rounded-full bg-[#00C8E8] py-3 text-xs font-extrabold uppercase tracking-wider text-[#080F1B] shadow-[0_0_20px_rgba(0,200,232,0.45)] hover:brightness-110 transition disabled:opacity-50 disabled:cursor-not-allowed"
      >
        {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
        <span>{isSubmitting ? 'Creating Account...' : 'Create Operator Account'}</span>
      </button>

      <div className="flex items-center justify-between text-xs pt-1 border-t border-white/10">
        <span className="text-[#AAB7C6]">Already registered?</span>
        <button
          type="button"
          onClick={onSwitchToSignIn}
          className="min-h-[44px] px-2 font-mono text-[#00C8E8] hover:underline"
        >
          Sign in
        </button>
      </div>
    </motion.form>
  );
}
