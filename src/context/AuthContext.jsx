import { createContext, useContext, useEffect, useState, useCallback } from 'react';
import {
  fetchAuthMe,
  submitAuthLogin,
  submitAuthLogout,
  submitAuthRegister,
  submitAuthVerifyEmail,
  submitAuthResendCode,
  submitAuthForgotPassword,
  submitAuthResetPassword,
  submitAuthChangePassword,
} from '@/lib/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const clearError = useCallback(() => setError(null), []);

  const refreshUser = useCallback(async () => {
    try {
      const data = await fetchAuthMe();
      setUser(data.user);
    } catch {
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  const register = async ({ email, password, name, company }) => {
    setError(null);
    try {
      const data = await submitAuthRegister({ email, password, name, company });
      return { success: true, message: data.message };
    } catch (err) {
      const message = err.fields?.email || err.message;
      setError(message);
      return { success: false, message };
    }
  };

  const verifyEmail = async ({ email, code }) => {
    setError(null);
    try {
      const data = await submitAuthVerifyEmail({ email, code });
      // Refresh user to get updated emailVerified status
      await refreshUser();
      return { success: true, message: data.message };
    } catch (err) {
      setError(err.message);
      return { success: false, message: err.message };
    }
  };

  const resendCode = async ({ email, purpose }) => {
    setError(null);
    try {
      const data = await submitAuthResendCode({ email, purpose });
      return { success: true, message: data.message };
    } catch (err) {
      setError(err.message);
      return { success: false, message: err.message };
    }
  };

  const login = async ({ email, password }) => {
    setError(null);
    try {
      const data = await submitAuthLogin({ email, password });
      setUser(data.user);
      return { success: true, message: data.message };
    } catch (err) {
      setError(err.message);
      return { success: false, message: err.message };
    }
  };

  const logout = async () => {
    setError(null);
    try {
      await submitAuthLogout();
      setUser(null);
      return { success: true };
    } catch {
      // Even if logout fails on server, clear local state
      setUser(null);
      return { success: true };
    }
  };

  const forgotPassword = async ({ email }) => {
    setError(null);
    try {
      const data = await submitAuthForgotPassword({ email });
      return { success: true, message: data.message };
    } catch (err) {
      setError(err.message);
      return { success: false, message: err.message };
    }
  };

  const resetPassword = async ({ email, code, password }) => {
    setError(null);
    try {
      const data = await submitAuthResetPassword({ email, code, password });
      return { success: true, message: data.message };
    } catch (err) {
      setError(err.message);
      return { success: false, message: err.message };
    }
  };

  const changePassword = async ({ currentPassword, newPassword }) => {
    setError(null);
    try {
      const data = await submitAuthChangePassword({ currentPassword, newPassword });
      return { success: true, message: data.message };
    } catch (err) {
      setError(err.message);
      return { success: false, message: err.message };
    }
  };

  const value = {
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
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}

export default AuthContext;