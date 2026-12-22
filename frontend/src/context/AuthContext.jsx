import { createContext, useContext, useEffect, useState, useCallback, useMemo } from 'react';
import {
  fetchAuthMe,
  submitAuthLogin,
  submitAuthLogout,
  submitAuthRegister,
  submitAuthVerifyLink,
  submitAuthResendLink,
  submitAuthForgotPassword,
  submitAuthResetPassword,
  submitAuthChangePassword,
  hasSessionHint,
  markSessionHint,
  clearSessionHint,
} from '@/lib/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const clearError = useCallback(() => setError(null), []);

  const refreshUser = useCallback(async () => {
    if (!hasSessionHint()) {
      setUser(null);
      setLoading(false);
      return null;
    }
    try {
      const data = await fetchAuthMe();
      setUser(data?.user || null);
      if (!data?.user) clearSessionHint();
      return data?.user || null;
    } catch {
      setUser(null);
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!hasSessionHint()) {
      setUser(null);
      setLoading(false);
      return;
    }
    refreshUser();
  }, [refreshUser]);

  useEffect(() => {
    const handleAuthExpired = () => {
      setUser(null);
    };
    window.addEventListener('zipi:auth-expired', handleAuthExpired);
    return () => window.removeEventListener('zipi:auth-expired', handleAuthExpired);
  }, []);

  const register = useCallback(async ({ email, password, name, company }) => {
    setError(null);
    try {
      const data = await submitAuthRegister({ email, password, name, company });
      return { success: true, message: data?.message || 'If the email is valid, a verification code has been sent.' };
    } catch (err) {
      const message = err.fields?.email || err.message || 'Unable to register right now.';
      setError(message);
      return { success: false, message };
    }
  }, []);

  const verifyEmail = useCallback(async ({ email, token }) => {
    setError(null);
    try {
      const data = await submitAuthVerifyLink({ email, token });
      markSessionHint();
      return { success: true, message: data?.message || 'Email verified successfully.' };
    } catch (err) {
      const message = err.message || 'Invalid or expired link.';
      setError(message);
      return { success: false, message };
    }
  }, []);

  const resendCode = useCallback(async ({ email, purpose }) => {
    setError(null);
    try {
      const data = await submitAuthResendLink({ email, purpose });
      return { success: true, message: data?.message || 'If the email is valid, a new link has been sent.' };
    } catch (err) {
      const message = err.message || 'Unable to resend link right now.';
      setError(message);
      return { success: false, message };
    }
  }, []);

  const login = useCallback(async ({ email, password }) => {
    setError(null);
    try {
      const data = await submitAuthLogin({ email, password });
      markSessionHint();
      const nextUser = data?.user
        ? { ...data.user, emailVerified: data.user.emailVerified ?? true }
        : null;
      setUser(nextUser);
      return { success: true, user: nextUser, message: data?.message || 'Signed in successfully.' };
    } catch (err) {
      const message = err.message || 'Email or password is incorrect.';
      setError(message);
      return { success: false, message, code: err.code || null };
    }
  }, []);

  const logout = useCallback(async () => {
    setError(null);
    try {
      await submitAuthLogout();
    } catch {
      // Clear local session state even if logout call fails
    } finally {
      clearSessionHint();
      setUser(null);
    }
    return { success: true };
  }, []);

  const forgotPassword = useCallback(async ({ email }) => {
    setError(null);
    try {
      const data = await submitAuthForgotPassword({ email });
      return { success: true, message: data?.message || 'If the email is valid, a reset link has been sent.' };
    } catch (err) {
      const message = err.message || 'Unable to process request.';
      setError(message);
      return { success: false, message };
    }
  }, []);

  const resetPassword = useCallback(async ({ email, token, password }) => {
    setError(null);
    try {
      const data = await submitAuthResetPassword({ email, token, password });
      return { success: true, message: data?.message || 'Password reset successfully.' };
    } catch (err) {
      const message = err.message || 'Unable to reset password.';
      setError(message);
      return { success: false, message };
    }
  }, []);

  const changePassword = useCallback(async ({ currentPassword, newPassword }) => {
    setError(null);
    try {
      const data = await submitAuthChangePassword({ currentPassword, newPassword });
      clearSessionHint();
      setUser(null);
      return { success: true, message: data?.message || 'Password changed successfully.' };
    } catch (err) {
      const message = err.message || 'Unable to change password.';
      setError(message);
      return { success: false, message };
    }
  }, []);

  const value = useMemo(
    () => ({
      user,
      role: user?.role || null,
      loading,
      error,
      clearError,
      register,
      verifyEmail,
      resendCode,
      login,
      logout,
      forgotPassword,
      resetPassword,
      changePassword,
      refreshUser,
    }),
    [
      user,
      loading,
      error,
      clearError,
      register,
      verifyEmail,
      resendCode,
      login,
      logout,
      forgotPassword,
      resetPassword,
      changePassword,
      refreshUser,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}

export default AuthContext;
