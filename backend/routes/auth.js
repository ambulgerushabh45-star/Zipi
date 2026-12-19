import express from 'express';
import rateLimit from 'express-rate-limit';
import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import User from '../models/User.js';
import EmailCode from '../models/EmailCode.js';
import RefreshSession from '../models/RefreshSession.js';
import { sendVerificationLink, sendPasswordResetLink } from '../utils/mailer.js';
import {
  hashPassword,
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
function createAuthLimiter(windowMs, limit, message, keyGen) {
  return rateLimit({
    windowMs,
    limit,
    standardHeaders: true,
    legacyHeaders: false,
    keyGenerator: keyGen || ((req) => {
      const ip = req.ip || 'unknown';
      const email = normaliseEmailForRateLimit(req.body?.email || '');
      return `${ip}:${email || 'no-email'}`;
    }),
    message: { error: message },
    skip: () => process.env.NODE_ENV === 'test',
  });
}

// Strict auth limiter for login: 10 attempts per 15 min per IP (also per email via keyGenerator)
const loginLimiter = createAuthLimiter(
  15 * 60 * 1000,
  10,
  'Too many login attempts. Please wait 15 minutes.',
  (req) => {
    const ip = req.ip || 'unknown';
    const email = normaliseEmailForRateLimit(req.body?.email || '');
    return `${ip}:${email || 'no-email'}`;
  }
);

// Standard limiters for other auth endpoints
const registerLimiter = createAuthLimiter(60 * 60 * 1000, 5, 'Too many registration attempts. Please wait an hour.');
const verifyLinkLimiter = createAuthLimiter(10 * 60 * 1000, 10, 'Too many verification attempts. Please wait 10 minutes.');
const resendLinkLimiter = createAuthLimiter(60 * 60 * 1000, 5, 'Too many link resend requests. Please wait an hour.');
const refreshLimiter = createAuthLimiter(60 * 60 * 1000, 100, 'Too many token refreshes. Please wait an hour.');
const forgotPasswordLimiter = createAuthLimiter(60 * 60 * 1000, 5, 'Too many password reset requests. Please wait an hour.');
const resetPasswordLimiter = createAuthLimiter(10 * 60 * 1000, 10, 'Too many reset attempts. Please wait 10 minutes.');
const changePasswordLimiter = createAuthLimiter(60 * 60 * 1000, 10, 'Too many password changes. Please wait an hour.');
const meLimiter = createAuthLimiter(60 * 1000, 60, 'Too many requests. Please wait a moment.');

// Helper to validate email/password are strings
function validateStringFields(body, fields) {
  for (const field of fields) {
    const value = body?.[field];
    if (value !== undefined && typeof value !== 'string') {
      return field;
    }
  }
  return null;
}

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

export function validatePasswordStrength(password, email, name) {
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

    // Strict type checking: reject non-string email/password/name before any DB access
    const badField = validateStringFields(req.body, ['email', 'password', 'name', 'company']);
    if (badField) {
      return res.status(400).json({ error: 'Invalid request payload.' });
    }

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

    const normalised = emailValidation.normalised;

    // Check if user exists (but don't reveal)
    const existingUser = await User.findOne({ email: normalised }).select('+passwordHash').lean();

    // Always hash to prevent timing attacks
    const passwordHash = await hashPassword(password);

    let userCreated = false;
    let userExisted = false;
    let userVerified = false;

    if (existingUser) {
      userExisted = true;
      userVerified = existingUser.emailVerified === true;
      // User exists - respond same as if not, but don't create
    } else {
      await User.create({
        email: normalised,
        passwordHash,
        name: name.trim(),
        company: company?.trim() || '',
        role: 'client',
        emailVerified: false,
      });
      userCreated = true;
    }

    // Branch table (dev-only):
    // 1. New user created -> sendVerificationLink
    // 2. Existing verified user -> no mail (anti-enumeration)
    // 3. Existing UNVERIFIED user -> sendVerificationLink (fresh link)
    // 4. Rate limited by registerLimiter -> 429 before reaching here

    let mailResult = { sent: false, cooldown: null, reason: 'unknown' };

    if (userCreated) {
      // New user - send verification link
      mailResult = await sendVerificationLink(normalised, req.ip);
      if (process.env.NODE_ENV !== 'production') {
        if (mailResult.sent) {
          console.log('[register] created new user, mail sent');
        } else if (mailResult.cooldown) {
          console.log('[register] created new user, mail FAILED (cooldown)');
        } else {
          const redacted = String(mailResult.reason || '').replace(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g, '[redacted]').replace(/https?:\/\/[^\s]+/g, '[redacted]');
          console.error(`[register] created new user, mail FAILED (reason=${redacted.slice(0, 100)})`);
        }
      }
    } else if (userExisted && userVerified) {
      // Existing verified account - no mail sent (anti-enumeration)
      if (process.env.NODE_ENV !== 'production') {
        console.log('[register] existing verified account, no mail (anti-enumeration)');
      }
    } else if (userExisted && !userVerified) {
      // Existing UNVERIFIED account - send fresh verification link
      mailResult = await sendVerificationLink(normalised, req.ip);
      if (process.env.NODE_ENV !== 'production') {
        if (mailResult.sent) {
          console.log('[register] existing UNVERIFIED account, new link sent');
        } else if (mailResult.cooldown) {
          console.log(`[register] existing UNVERIFIED account, cooldown active (${mailResult.cooldown}s)`);
        } else {
          const redacted = String(mailResult.reason || '').replace(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g, '[redacted]').replace(/https?:\/\/[^\s]+/g, '[redacted]');
          console.error(`[register] existing UNVERIFIED account, mail FAILED (reason=${redacted.slice(0, 100)})`);
        }
      }
    }

    // Don't fail registration if email sending fails - account is created/verified as appropriate
    // Public response stays identical to prevent enumeration
    return res.status(201).json({ message: 'If the email is valid, a verification link has been sent.' });
  } catch (err) {
    if (process.env.NODE_ENV !== 'production') {
      // Dev-only logging: no secrets, no payload
      const msg = String(err?.message || err);
      const redacted = msg.replace(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g, '[redacted]')
        .replace(/https?:\/\/[^\s]+/g, '[redacted]');
      console.error(`[register] Error: name=${err?.name} code=${err?.code} msg=${redacted.slice(0, 120)}`);
    }
    return res.status(500).json({ error: 'Unable to register right now. Please try again.' });
  }
});

// POST /api/auth/verify-link
router.post('/verify-link', verifyLinkLimiter, async (req, res) => {
  try {
    assertSecretsConfigured();
    const { email, token } = req.body || {};

    if (!email || !token) {
      return res.status(400).json({ error: 'Email and token are required.' });
    }

    const emailValidation = await validateEmailAddress(email);
    if (!emailValidation.valid) {
      return res.status(400).json({ error: emailValidation.reason });
    }

    // Use storage email (preserves +alias) for EmailCode and User lookups
    const normalised = emailValidation.normalised;
    const tokenHash = crypto.createHash('sha256').update(token).digest('hex');

    const codeDoc = await EmailCode.findOne({
      email: normalised,
      purpose: 'verify_email',
      usedAt: null,
      expiresAt: { $gt: new Date() },
    }).sort({ createdAt: -1 }).select('+codeHash');

    if (!codeDoc) {
      return res.status(400).json({ error: 'Invalid or expired link.' });
    }

    if (codeDoc.attempts >= 5) {
      await EmailCode.updateOne({ _id: codeDoc._id }, { usedAt: new Date() });
      return res.status(400).json({ error: 'Too many attempts. Please request a new link.' });
    }

    const isValid = crypto.timingSafeEqual(Buffer.from(codeDoc.codeHash), Buffer.from(tokenHash));
    if (!isValid) {
      codeDoc.attempts += 1;
      await codeDoc.save();
      return res.status(400).json({ error: 'Invalid or expired link.' });
    }

    codeDoc.usedAt = new Date();
    await codeDoc.save();

    const user = await User.findOne({ email: normalised });
    if (!user) {
      return res.status(400).json({ error: 'Invalid or expired link.' });
    }

    if (user.emailVerified) {
      return res.json({ message: 'Email already verified.' });
    }

    user.emailVerified = true;
    await user.save();

    return res.json({ message: 'Email verified successfully.' });
  } catch (err) {
    if (process.env.NODE_ENV !== 'production') {
      console.error('Verify link error:', err);
    }
    return res.status(500).json({ error: 'Unable to verify email right now. Please try again.' });
  }
});

// POST /api/auth/resend-link
router.post('/resend-link', resendLinkLimiter, async (req, res) => {
  try {
    const { email, purpose } = req.body || {};
    const allowedPurposes = ['verify_email', 'reset_password'];

    if (!email || !purpose || !allowedPurposes.includes(purpose)) {
      return res.status(400).json({ error: 'Valid email and purpose are required.' });
    }

    const emailValidation = await validateEmailAddress(email);
    if (!emailValidation.valid) {
      // Always respond same to prevent enumeration
      return res.json({ message: 'If the email is valid, a new link has been sent.' });
    }

    const user = await User.findOne({ email: emailValidation.normalised });
    // For reset_password, user must exist. For verify_email, we don't reveal.
    if (purpose === 'reset_password' && !user) {
      return res.json({ message: 'If the email is valid, a new link has been sent.' });
    }

    if (purpose === 'verify_email') {
      await sendVerificationLink(emailValidation.normalised, req.ip);
    } else {
      await sendPasswordResetLink(emailValidation.normalised, req.ip);
    }
    return res.json({ message: 'If the email is valid, a new link has been sent.' });
  } catch (err) {
    if (process.env.NODE_ENV !== 'production') {
      console.error('Resend link error:', err);
    }
    return res.status(500).json({ error: 'Unable to resend link right now. Please try again.' });
  }
});

// POST /api/auth/login
router.post('/login', loginLimiter, async (req, res) => {
  try {
    assertSecretsConfigured();
    const { email, password } = req.body || {};

    // Strict type checking: reject non-string email/password before any DB access
    const badField = validateStringFields(req.body, ['email', 'password']);
    if (badField) {
      await dummyHashCompare(); // Constant time
      return res.status(400).json({ error: 'Invalid request payload.' });
    }

    if (!email || !password) {
      await dummyHashCompare(); // Constant time
      return res.status(401).json({ error: 'Email or password is incorrect.' });
    }

    const emailValidation = await validateEmailAddress(email);
    if (!emailValidation.valid) {
      await dummyHashCompare(); // Constant time
      return res.status(401).json({ error: 'Email or password is incorrect.' });
    }

    const user = await User.findOne({ email: emailValidation.normalised }).select('+passwordHash');
    if (!user) {
      await dummyHashCompare(); // Constant time for non-existent users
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

    // Strict type checking
    const badField = validateStringFields(req.body, ['email']);
    if (badField) {
      return res.status(400).json({ error: 'Invalid request payload.' });
    }

    if (!email) {
      return res.status(400).json({ error: 'Email is required.' });
    }

    const emailValidation = await validateEmailAddress(email);
    if (!emailValidation.valid) {
      return res.json({ message: 'If the email is valid, a reset link has been sent.' });
    }

    const user = await User.findOne({ email: emailValidation.normalised });
    if (!user) {
      return res.json({ message: 'If the email is valid, a reset link has been sent.' });
    }

    await sendPasswordResetLink(emailValidation.normalised, req.ip);
    return res.json({ message: 'If the email is valid, a reset link has been sent.' });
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
    const { email, token, password } = req.body || {};

    // Strict type checking
    const badField = validateStringFields(req.body, ['email', 'token', 'password']);
    if (badField) {
      return res.status(400).json({ error: 'Invalid request payload.' });
    }

    if (!email || !token || !password) {
      return res.status(400).json({ error: 'Email, token, and new password are required.' });
    }

    const emailValidation = await validateEmailAddress(email);
    if (!emailValidation.valid) {
      return res.status(400).json({ error: emailValidation.reason });
    }

    // Use storage email (preserves +alias) for EmailCode and User lookups
    const normalised = emailValidation.normalised;
    const tokenHash = crypto.createHash('sha256').update(token).digest('hex');

    const codeDoc = await EmailCode.findOne({
      email: normalised,
      purpose: 'reset_password',
      usedAt: null,
      expiresAt: { $gt: new Date() },
    }).sort({ createdAt: -1 }).select('+codeHash');

    if (!codeDoc) {
      return res.status(400).json({ error: 'Invalid or expired link.' });
    }

    if (codeDoc.attempts >= 5) {
      await EmailCode.updateOne({ _id: codeDoc._id }, { usedAt: new Date() });
      return res.status(400).json({ error: 'Too many attempts. Please request a new link.' });
    }

    const isValid = crypto.timingSafeEqual(Buffer.from(codeDoc.codeHash), Buffer.from(tokenHash));
    if (!isValid) {
      codeDoc.attempts += 1;
      await codeDoc.save();
      return res.status(400).json({ error: 'Invalid or expired link.' });
    }

    const user = await User.findOne({ email: normalised });
    if (!user) {
      return res.status(400).json({ error: 'Invalid or expired link.' });
    }

    const passwordError = validatePasswordStrength(password, user.email, user.name);
    if (passwordError) {
      return res.status(400).json({ error: passwordError });
    }

    codeDoc.usedAt = new Date();
    await codeDoc.save();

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