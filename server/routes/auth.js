import express from 'express';
import rateLimit from 'express-rate-limit';
import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import User from '../models/User.js';
import EmailCode from '../models/EmailCode.js';
import RefreshSession from '../models/RefreshSession.js';
import {
  hashPassword,
  generateCode,
  hashCode,
  verifyCode,
  hashToken,
} from '../utils/auth.js';
import { validateEmailAddress, normaliseEmailForRateLimit } from '../utils/emailTrust.js';

const router = express.Router();

// ============================================================
// CONFIGURATION
// ============================================================
const ACCESS_TOKEN_TTL = '15m';
const REFRESH_TOKEN_TTL_DAYS = 14;
const JWT_ACCESS_SECRET = process.env.JWT_ACCESS_SECRET;
const JWT_REFRESH_SECRET = process.env.JWT_REFRESH_SECRET;
const COOKIE_DOMAIN = process.env.COOKIE_DOMAIN || undefined;
const COOKIE_SECURE = process.env.NODE_ENV === 'production';
const COOKIE_SAME_SITE = 'lax';
const BLOCK_ROLE_EMAILS = String(process.env.BLOCK_ROLE_EMAILS || 'false').toLowerCase() === 'true';

const COMMON_PASSWORDS = new Set([
  'password', 'password123', 'password1', '123456', '123456789', '12345678',
  'qwerty', 'abc123', 'letmein', 'welcome', 'admin', 'admin123', 'passw0rd',
  'monkey', 'dragon', 'master', 'hello', 'freedom', 'whatever', 'zaq1zaq1',
  'trustno1', 'jordan23', 'harley', 'shadow', 'superman', 'michael', 'jennifer',
]);

function assertSecretsConfigured() {
  if (!JWT_ACCESS_SECRET || JWT_ACCESS_SECRET.length < 64) {
    throw new Error('JWT_ACCESS_SECRET must be set and at least 64 chars (32 bytes hex). Generate: node -e "console.log(require(\'crypto\').randomBytes(32).toString(\'hex\'))"');
  }
  if (!JWT_REFRESH_SECRET || JWT_REFRESH_SECRET.length < 64) {
    throw new Error('JWT_REFRESH_SECRET must be set and at least 64 chars (32 bytes hex). Generate: node -e "console.log(require(\'crypto\').randomBytes(32).toString(\'hex\'))"');
  }
}

// ============================================================
// RATE LIMITERS
// ============================================================
function createAuthLimiter(windowMs, limit, message) {
  return rateLimit({
    windowMs,
    limit,
    standardHeaders: true,
    legacyHeaders: false,
    keyGenerator: (req) => {
      const ip = req.ip || 'unknown';
      const email = normaliseEmailForRateLimit(req.body?.email || '');
      return `${ip}:${email || 'no-email'}`;
    },
    message: { error: message },
    skip: () => process.env.NODE_ENV === 'test',
  });
}

const registerLimiter = createAuthLimiter(60 * 60 * 1000, 5, 'Too many registration attempts. Please wait an hour.');
const verifyCodeLimiter = createAuthLimiter(10 * 60 * 1000, 10, 'Too many verification attempts. Please wait 10 minutes.');
const resendCodeLimiter = createAuthLimiter(60 * 60 * 1000, 5, 'Too many code resend requests. Please wait an hour.');
const loginLimiter = createAuthLimiter(15 * 60 * 1000, 20, 'Too many login attempts. Please wait 15 minutes.');
const refreshLimiter = createAuthLimiter(60 * 60 * 1000, 100, 'Too many token refreshes. Please wait an hour.');
const forgotPasswordLimiter = createAuthLimiter(60 * 60 * 1000, 5, 'Too many password reset requests. Please wait an hour.');
const resetPasswordLimiter = createAuthLimiter(10 * 60 * 1000, 10, 'Too many reset attempts. Please wait 10 minutes.');
const changePasswordLimiter = createAuthLimiter(60 * 60 * 1000, 10, 'Too many password changes. Please wait an hour.');
const meLimiter = createAuthLimiter(60 * 1000, 60, 'Too many requests. Please wait a moment.');

// ============================================================
// HELPERS
// ============================================================
function setAccessTokenCookie(res, token) {
  res.cookie('access_token', token, {
    httpOnly: true,
    secure: COOKIE_SECURE,
    sameSite: COOKIE_SAME_SITE,
    domain: COOKIE_DOMAIN,
    maxAge: 15 * 60 * 1000,
    path: '/',
  });
}

function setRefreshTokenCookie(res, token) {
  res.cookie('refresh_token', token, {
    httpOnly: true,
    secure: COOKIE_SECURE,
    sameSite: COOKIE_SAME_SITE,
    domain: COOKIE_DOMAIN,
    maxAge: REFRESH_TOKEN_TTL_DAYS * 24 * 60 * 60 * 1000,
    path: '/api/auth',
  });
}

function clearAuthCookies(res) {
  res.clearCookie('access_token', { httpOnly: true, secure: COOKIE_SECURE, sameSite: COOKIE_SAME_SITE, domain: COOKIE_DOMAIN, path: '/' });
  res.clearCookie('refresh_token', { httpOnly: true, secure: COOKIE_SECURE, sameSite: COOKIE_SAME_SITE, domain: COOKIE_DOMAIN, path: '/api/auth' });
}

function generateAccessToken(user) {
  return jwt.sign(
    { sub: user._id.toString(), email: user.email, role: user.role },
    JWT_ACCESS_SECRET,
    { expiresIn: ACCESS_TOKEN_TTL, issuer: 'zipi-api', audience: 'zipi-client' }
  );
}

function generateRefreshToken() {
  return crypto.randomBytes(48).toString('hex');
}

async function createRefreshSession(userId, tokenHash, userAgent, familyId) {
  const expiresAt = new Date(Date.now() + REFRESH_TOKEN_TTL_DAYS * 24 * 60 * 60 * 1000);
  await RefreshSession.create({ userId, tokenHash, expiresAt, userAgent, familyId });
}

async function revokeRefreshFamily(familyId) {
  await RefreshSession.updateMany({ familyId }, { revokedAt: new Date() });
}

async function revokeAllUserSessions(userId) {
  await RefreshSession.updateMany({ userId, revokedAt: null }, { revokedAt: new Date() });
}

function validatePasswordStrength(password, email, name) {
  if (typeof password !== 'string' || password.length < 10 || password.length > 128) {
    return 'Password must be between 10 and 128 characters.';
  }
  const lowerPassword = password.toLowerCase();
  const lowerEmail = String(email || '').toLowerCase();
  const lowerName = String(name || '').toLowerCase();
  if (lowerPassword === lowerEmail || lowerPassword === lowerName) {
    return 'Password must not match your email or name.';
  }
  if (COMMON_PASSWORDS.has(lowerPassword)) {
    return 'Password is too common. Please choose a stronger one.';
  }
  // Require at least 3 of 4: lowercase, uppercase, digit, special
  const hasLower = /[a-z]/.test(password);
  const hasUpper = /[A-Z]/.test(password);
  const hasDigit = /\d/.test(password);
  const hasSpecial = /[^a-zA-Z0-9]/.test(password);
  const categories = [hasLower, hasUpper, hasDigit, hasSpecial].filter(Boolean).length;
  if (categories < 3) {
    return 'Password must include at least 3 of: lowercase, uppercase, number, special character.';
  }
  return null;
}

async function sendVerificationCode(email, purpose, ip) {
  // Check hourly send limit per email and IP
  const hourAgo = new Date(Date.now() - 60 * 60 * 1000);
  const [emailSends, ipSends] = await Promise.all([
    EmailCode.countDocuments({ email: normaliseEmailForRateLimit(email), purpose, createdAt: { $gte: hourAgo } }),
    EmailCode.countDocuments({ ip, purpose, createdAt: { $gte: hourAgo } }),
  ]);
  if (emailSends >= 5 || ipSends >= 5) {
    return { allowed: false, reason: 'Too many codes sent. Please wait an hour.' };
  }

  // Check resend cooldown
  const recentCode = await EmailCode.findOne({
    email: normaliseEmailForRateLimit(email),
    purpose,
    usedAt: null,
  }).sort({ createdAt: -1 });
  if (recentCode && Date.now() - recentCode.createdAt.getTime() < 60 * 1000) {
    return { allowed: false, reason: 'Please wait 60 seconds before requesting another code.' };
  }

  const code = generateCode();
  const codeHash = hashCode(code);
  const expiresAt = new Date(Date.now() + 10 * 60 * 1000);

  await EmailCode.create({
    email: normaliseEmailForRateLimit(email),
    purpose,
    codeHash,
    expiresAt,
    ip,
  });

  // In production, send via email. For now, log to console for dev.
  console.log(`[DEV] ${purpose} code for ${email}: ${code}`);
  return { allowed: true, code };
}

async function consumeCode(email, purpose, providedCode) {
  const normalised = normaliseEmailForRateLimit(email);
  const codeDoc = await EmailCode.findOne({
    email: normalised,
    purpose,
    usedAt: null,
    expiresAt: { $gt: new Date() },
  }).sort({ createdAt: -1 }).select('+codeHash');

  if (!codeDoc) {
    return { valid: false, reason: 'Invalid or expired code.' };
  }

  if (codeDoc.attempts >= 5) {
    await EmailCode.updateOne({ _id: codeDoc._id }, { usedAt: new Date() });
    return { valid: false, reason: 'Too many attempts. Please request a new code.' };
  }

  const isValid = verifyCode(providedCode, codeDoc.codeHash);
  if (!isValid) {
    codeDoc.attempts += 1;
    await codeDoc.save();
    return { valid: false, reason: 'Invalid or expired code.' };
  }

  codeDoc.usedAt = new Date();
  await codeDoc.save();
  return { valid: true };
}

function dummyHashCompare() {
  // Constant-time dummy bcrypt compare to prevent timing attacks on unknown users
  return bcrypt.compare('dummy', '$2a$12$dummydummydummydummydummydu');
}

// ============================================================
// ROUTES
// ============================================================

// POST /api/auth/register
router.post('/register', registerLimiter, async (req, res) => {
  try {
    assertSecretsConfigured();
    const { email, password, name, company } = req.body || {};

    if (!email || !password || !name) {
      return res.status(400).json({ error: 'Email, password, and name are required.' });
    }

    const emailValidation = await validateEmailAddress(email, { blockRoleEmails: BLOCK_ROLE_EMAILS });
    if (!emailValidation.valid) {
      return res.status(400).json({ error: emailValidation.reason });
    }

    const passwordError = validatePasswordStrength(password, email, name);
    if (passwordError) {
      return res.status(400).json({ error: passwordError });
    }

    // Check if user exists (but don't reveal)
    const existingUser = await User.findOne({ email: emailValidation.normalised }).select('+passwordHash').lean();

    // Always hash to prevent timing attacks
    const passwordHash = await hashPassword(password);

    if (existingUser) {
      // User exists - respond same as if not, but don't create
      console.log(`[auth] Registration attempt for existing email: ${emailValidation.normalised}`);
    } else {
      await User.create({
        email: emailValidation.normalised,
        passwordHash,
        name: name.trim(),
        company: company?.trim() || '',
        role: 'client',
        emailVerified: false,
      });
    }

    // Send verification code (always, to prevent enumeration)
    await sendVerificationCode(emailValidation.normalised, 'verify_email', req.ip);

    return res.status(201).json({ message: 'If the email is valid, a verification code has been sent.' });
  } catch (err) {
    if (process.env.NODE_ENV !== 'production') {
      console.error('Registration error:', err);
    }
    return res.status(500).json({ error: 'Unable to register right now. Please try again.' });
  }
});

// POST /api/auth/verify-email
router.post('/verify-email', verifyCodeLimiter, async (req, res) => {
  try {
    assertSecretsConfigured();
    const { email, code } = req.body || {};

    if (!email || !code) {
      return res.status(400).json({ error: 'Email and code are required.' });
    }

    const emailValidation = await validateEmailAddress(email);
    if (!emailValidation.valid) {
      return res.status(400).json({ error: emailValidation.reason });
    }

    const result = await consumeCode(emailValidation.normalised, 'verify_email', code);
    if (!result.valid) {
      return res.status(400).json({ error: result.reason });
    }

    const user = await User.findOne({ email: emailValidation.normalised });
    if (!user) {
      return res.status(400).json({ error: 'Invalid or expired code.' });
    }

    if (user.emailVerified) {
      return res.json({ message: 'Email already verified.' });
    }

    user.emailVerified = true;
    await user.save();

    return res.json({ message: 'Email verified successfully.' });
  } catch (err) {
    if (process.env.NODE_ENV !== 'production') {
      console.error('Verify email error:', err);
    }
    return res.status(500).json({ error: 'Unable to verify email right now. Please try again.' });
  }
});

// POST /api/auth/resend-code
router.post('/resend-code', resendCodeLimiter, async (req, res) => {
  try {
    const { email, purpose } = req.body || {};
    const allowedPurposes = ['verify_email', 'reset_password', 'enquiry'];

    if (!email || !purpose || !allowedPurposes.includes(purpose)) {
      return res.status(400).json({ error: 'Valid email and purpose are required.' });
    }

    const emailValidation = await validateEmailAddress(email);
    if (!emailValidation.valid) {
      // Always respond same to prevent enumeration
      return res.json({ message: 'If the email is valid, a new code has been sent.' });
    }

    const user = await User.findOne({ email: emailValidation.normalised });
    // For reset_password, user must exist. For verify_email/enquiry, we don't reveal.
    if (purpose === 'reset_password' && !user) {
      return res.json({ message: 'If the email is valid, a new code has been sent.' });
    }

    await sendVerificationCode(emailValidation.normalised, purpose, req.ip);
    return res.json({ message: 'If the email is valid, a new code has been sent.' });
  } catch (err) {
    if (process.env.NODE_ENV !== 'production') {
      console.error('Resend code error:', err);
    }
    return res.status(500).json({ error: 'Unable to resend code right now. Please try again.' });
  }
});

// POST /api/auth/login
router.post('/login', loginLimiter, async (req, res) => {
  try {
    assertSecretsConfigured();
    const { email, password } = req.body || {};

    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required.' });
    }

    const emailValidation = await validateEmailAddress(email);
    if (!emailValidation.valid) {
      await dummyHashCompare();
      return res.status(401).json({ error: 'Email or password is incorrect.' });
    }

    const user = await User.findOne({ email: emailValidation.normalised }).select('+passwordHash');
    if (!user) {
      await dummyHashCompare();
      return res.status(401).json({ error: 'Email or password is incorrect.' });
    }

    // Check account lock
    if (user.isLocked()) {
      return res.status(429).json({ error: 'Account temporarily locked. Please try again in 15 minutes.' });
    }

    const passwordMatch = await user.comparePassword(password);
    if (!passwordMatch) {
      await user.incrementFailedLogins();
      return res.status(401).json({ error: 'Email or password is incorrect.' });
    }

    // Reset failed logins on success
    await user.resetFailedLogins();

    // Check email verification
    if (!user.emailVerified) {
      return res.status(403).json({ error: 'Please verify your email before signing in.', code: 'EMAIL_NOT_VERIFIED' });
    }

    // Update last login
    user.lastLoginAt = new Date();
    await user.save();

    // Create tokens
    const accessToken = generateAccessToken(user);
    const refreshToken = generateRefreshToken();
    const refreshTokenHash = hashToken(refreshToken);
    const familyId = crypto.randomBytes(16).toString('hex');

    await createRefreshSession(user._id, refreshTokenHash, req.get('user-agent') || '', familyId);

    setAccessTokenCookie(res, accessToken);
    setRefreshTokenCookie(res, refreshToken);

    return res.json({
      user: { id: user._id.toString(), email: user.email, name: user.name, role: user.role },
      message: 'Signed in successfully.',
    });
  } catch (err) {
    if (process.env.NODE_ENV !== 'production') {
      console.error('Login error:', err);
    }
    return res.status(500).json({ error: 'Unable to sign in right now. Please try again.' });
  }
});

// POST /api/auth/refresh
router.post('/refresh', refreshLimiter, async (req, res) => {
  try {
    assertSecretsConfigured();
    const refreshToken = req.cookies?.refresh_token;
    if (!refreshToken) {
      clearAuthCookies(res);
      return res.status(401).json({ error: 'No refresh token.' });
    }

    const tokenHash = hashToken(refreshToken);
    // Find session even if revoked, to detect reuse
    const session = await RefreshSession.findOne({ tokenHash }).populate('userId');
    if (!session || session.expiresAt < new Date()) {
      clearAuthCookies(res);
      return res.status(401).json({ error: 'Session expired.' });
    }

    // Check for reuse (token rotation)
    if (session.revokedAt && session.revokedAt < new Date()) {
      // Token already used - revoke entire family (theft detection)
      await revokeRefreshFamily(session.familyId);
      clearAuthCookies(res);
      return res.status(401).json({ error: 'Session invalidated. Please sign in again.' });
    }

    // Rotate: revoke current, create new
    session.revokedAt = new Date();
    await session.save();

    const user = session.userId;
    if (!user || !user.emailVerified) {
      clearAuthCookies(res);
      return res.status(401).json({ error: 'User not found or email not verified.' });
    }

    const newAccessToken = generateAccessToken(user);
    const newRefreshToken = generateRefreshToken();
    const newRefreshTokenHash = hashToken(newRefreshToken);

    await createRefreshSession(user._id, newRefreshTokenHash, req.get('user-agent') || '', session.familyId);

    setAccessTokenCookie(res, newAccessToken);
    setRefreshTokenCookie(res, newRefreshToken);

    return res.json({ ok: true });
  } catch (err) {
    if (process.env.NODE_ENV !== 'production') {
      console.error('Refresh error:', err);
    }
    return res.status(500).json({ error: 'Unable to refresh session. Please try again.' });
  }
});

// POST /api/auth/logout
router.post('/logout', async (req, res) => {
  try {
    const refreshToken = req.cookies?.refresh_token;
    if (refreshToken) {
      const tokenHash = hashToken(refreshToken);
      const session = await RefreshSession.findOne({ tokenHash, revokedAt: null });
      if (session) {
        await revokeRefreshFamily(session.familyId);
      }
    }
    clearAuthCookies(res);
    return res.json({ message: 'Signed out successfully.' });
  } catch (err) {
    if (process.env.NODE_ENV !== 'production') {
      console.error('Logout error:', err);
    }
    clearAuthCookies(res);
    return res.status(500).json({ error: 'Unable to sign out. Please try again.' });
  }
});

// POST /api/auth/forgot-password
router.post('/forgot-password', forgotPasswordLimiter, async (req, res) => {
  try {
    const { email } = req.body || {};
    if (!email) {
      return res.status(400).json({ error: 'Email is required.' });
    }

    const emailValidation = await validateEmailAddress(email);
    if (!emailValidation.valid) {
      return res.json({ message: 'If the email is valid, a reset code has been sent.' });
    }

    const user = await User.findOne({ email: emailValidation.normalised });
    if (!user) {
      return res.json({ message: 'If the email is valid, a reset code has been sent.' });
    }

    await sendVerificationCode(emailValidation.normalised, 'reset_password', req.ip);
    return res.json({ message: 'If the email is valid, a reset code has been sent.' });
  } catch (err) {
    if (process.env.NODE_ENV !== 'production') {
      console.error('Forgot password error:', err);
    }
    return res.status(500).json({ error: 'Unable to process request. Please try again.' });
  }
});

// POST /api/auth/reset-password
router.post('/reset-password', resetPasswordLimiter, async (req, res) => {
  try {
    assertSecretsConfigured();
    const { email, code, password } = req.body || {};

    if (!email || !code || !password) {
      return res.status(400).json({ error: 'Email, code, and new password are required.' });
    }

    const emailValidation = await validateEmailAddress(email);
    if (!emailValidation.valid) {
      return res.status(400).json({ error: emailValidation.reason });
    }

    const user = await User.findOne({ email: emailValidation.normalised });
    if (!user) {
      return res.status(400).json({ error: 'Invalid or expired code.' });
    }

    const passwordError = validatePasswordStrength(password, user.email, user.name);
    if (passwordError) {
      return res.status(400).json({ error: passwordError });
    }

    const result = await consumeCode(emailValidation.normalised, 'reset_password', code);
    if (!result.valid) {
      return res.status(400).json({ error: result.reason });
    }

    user.passwordHash = await hashPassword(password);
    await user.save();

    // Revoke ALL refresh sessions
    await revokeAllUserSessions(user._id);

    clearAuthCookies(res);
    return res.json({ message: 'Password reset successfully. Please sign in again.' });
  } catch (err) {
    if (process.env.NODE_ENV !== 'production') {
      console.error('Reset password error:', err);
    }
    return res.status(500).json({ error: 'Unable to reset password. Please try again.' });
  }
});

// POST /api/auth/change-password (requires authentication)
router.post('/change-password', changePasswordLimiter, async (req, res) => {
  try {
    assertSecretsConfigured();
    const accessToken = req.cookies?.access_token;
    if (!accessToken) {
      return res.status(401).json({ error: 'Not authenticated.' });
    }

    let payload;
    try {
      payload = jwt.verify(accessToken, JWT_ACCESS_SECRET, { issuer: 'zipi-api', audience: 'zipi-client' });
    } catch {
      return res.status(401).json({ error: 'Invalid or expired access token.' });
    }

    const { currentPassword, newPassword } = req.body || {};
    if (!currentPassword || !newPassword) {
      return res.status(400).json({ error: 'Current and new password are required.' });
    }

    const user = await User.findById(payload.sub).select('+passwordHash');
    if (!user) {
      return res.status(401).json({ error: 'User not found.' });
    }

    const match = await user.comparePassword(currentPassword);
    if (!match) {
      return res.status(401).json({ error: 'Current password is incorrect.' });
    }

    const passwordError = validatePasswordStrength(newPassword, user.email, user.name);
    if (passwordError) {
      return res.status(400).json({ error: passwordError });
    }

    user.passwordHash = await hashPassword(newPassword);
    await user.save();

    // Revoke ALL refresh sessions
    await revokeAllUserSessions(user._id);

    clearAuthCookies(res);
    return res.json({ message: 'Password changed successfully. Please sign in again.' });
  } catch (err) {
    if (process.env.NODE_ENV !== 'production') {
      console.error('Change password error:', err);
    }
    return res.status(500).json({ error: 'Unable to change password. Please try again.' });
  }
});

// GET /api/auth/me
router.get('/me', meLimiter, async (req, res) => {
  try {
    const accessToken = req.cookies?.access_token;
    if (!accessToken) {
      return res.status(401).json({ error: 'Not authenticated.' });
    }

    let payload;
    try {
      payload = jwt.verify(accessToken, JWT_ACCESS_SECRET, { issuer: 'zipi-api', audience: 'zipi-client' });
    } catch {
      return res.status(401).json({ error: 'Invalid or expired access token.' });
    }

    const user = await User.findById(payload.sub).select('-passwordHash');
    if (!user) {
      return res.status(401).json({ error: 'User not found.' });
    }

    return res.json({
      user: { id: user._id.toString(), email: user.email, name: user.name, role: user.role, emailVerified: user.emailVerified },
    });
  } catch (err) {
    if (process.env.NODE_ENV !== 'production') {
      console.error('Me error:', err);
    }
    return res.status(500).json({ error: 'Unable to fetch user. Please try again.' });
  }
});

export default router;