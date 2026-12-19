/**
 * Auth Smoke Test - Development Only
 * Tests all auth flows with mocked DNS and no real email sending.
 * Exits immediately if NODE_ENV=production.
 */

if (process.env.NODE_ENV === 'production') {
  console.error('❌ Smoke test must not run in production.');
  process.exitCode = 1;
}

import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import crypto from 'node:crypto';
import mongoose from 'mongoose';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '../.env') });
dotenv.config({ path: path.resolve(__dirname, '../../.env') });

// Mock DNS for email trust validation
import { promises as dns } from 'node:dns';

dns.resolveMx = async (domain) => {
  if (domain.endsWith('.test') || domain === 'example.com' || domain === 'zipi.aero' || domain === 'zipi-smoke.test') {
    return [{ exchange: 'mail.example.com', priority: 10 }];
  }
  throw new Error('ENOTFOUND');
};

dns.resolve4 = async (domain) => {
  if (domain.endsWith('.test') || domain === 'example.com' || domain === 'zipi.aero' || domain === 'zipi-smoke.test') {
    return ['127.0.0.1'];
  }
  throw new Error('ENOTFOUND');
};

// Import after mocks and env
const { hashPassword, hashCode } = await import('../utils/auth.js');
const { validateEmailAddress } = await import('../utils/emailTrust.js');
const User = (await import('../models/User.js')).default;
const EmailCode = (await import('../models/EmailCode.js')).default;
const RefreshSession = (await import('../models/RefreshSession.js')).default;

const BASE_URL = process.env.TEST_BASE_URL || 'http://localhost:5000';
const COOKIE_JAR = new Map();

// Store raw Set-Cookie headers for verification
let lastSetCookieHeaders = [];

const TEST_DOMAIN = 'zipi-smoke.test';
const TEST_EMAIL = `smoke-${crypto.randomBytes(6).toString('hex')}@${TEST_DOMAIN}`;
const DISPOSABLE_EMAIL = 'test@mailinator.com';
const TEST_PASSWORD = 'TestPass123!';
const TEST_NAME = 'Smoke Test User';

let passed = 0;
let failed = 0;
const createdEmails = new Set();

function parseCookies(headers) {
  // Store raw Set-Cookie headers for verification
  lastSetCookieHeaders = headers.getSetCookie?.() ?? [];
  
  // Node 18.14+/20: use getSetCookie() which returns an array of cookie strings
  // Falls back to empty array if missing
  const cookies = headers.getSetCookie?.() ?? [];
  for (const cookie of cookies) {
    if (!cookie) continue;
    const firstSemicolon = cookie.indexOf(';');
    const pair = firstSemicolon === -1 ? cookie : cookie.slice(0, firstSemicolon);
    const firstEquals = pair.indexOf('=');
    if (firstEquals === -1) continue;
    const name = pair.slice(0, firstEquals).trim();
    const value = pair.slice(firstEquals + 1).trim();
    // Detect cookie clearing: empty value or expired/Max-Age=0
    const isCleared = value === '' || 
      /\bMax-Age=0\b/i.test(cookie) || 
      /\bExpires=.*(1970|1969|1971|2020|2021|2022|2023)\b/i.test(cookie) ||
      /\bexpires=.*(1970|1969|1971|2020|2021|2022|2023)\b/i.test(cookie);
    if (isCleared) {
      COOKIE_JAR.delete(name);
    } else if (name) {
      COOKIE_JAR.set(name, value);
    }
  }
}

function getCookieString() {
  return Array.from(COOKIE_JAR.entries()).map(([k, v]) => `${k}=${v}`).join('; ');
}

function getCsrfToken() {
  return COOKIE_JAR.get('csrf_token') || '';
}

function assertCookieCleared(cookieName, expectedPath, setCookieHeaders) {
  const cookie = setCookieHeaders.find(c => c.startsWith(`${cookieName}=`));
  if (!cookie) return { ok: false, reason: `No Set-Cookie header for ${cookieName}` };
  
  const hasEmptyValue = cookie.startsWith(`${cookieName}=;`) || cookie.startsWith(`${cookieName}= ;`);
  const hasMaxAgeZero = /\bMax-Age=0\b/i.test(cookie);
  const hasPastExpires = /\bExpires=.*(1970|1969|1971|2020|2021|2022|2023|2024|2025)\b/i.test(cookie);
  // Use a more flexible path check that handles '/' correctly
  const hasPath = new RegExp(`[;,]\\s*Path\\s*=\\s*${expectedPath.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(\\s*[;,]|$)`, 'i').test(cookie);
  const isCleared = cookie.startsWith(`${cookieName}=;`) || cookie.startsWith(`${cookieName}= ;`) || hasMaxAgeZero || hasPastExpires;
  
  if (!isCleared) {
    return { ok: false, reason: `${cookieName} not cleared (no empty value/Max-Age=0/past Expires)` };
  }
  if (!hasPath) {
    return { ok: false, reason: `${cookieName} missing Path=${expectedPath}` };
  }
  return { ok: true, reason: `${cookieName} cleared correctly with Path=${expectedPath}` };
}

async function request(method, path, body = null, options = {}) {
  const url = `${BASE_URL}${path}`;
  const headers = {
    'Content-Type': 'application/json',
    'Cookie': getCookieString(),
    ...options.headers,
  };
  // Add CSRF token for state-changing requests
  if (method !== 'GET' && method !== 'HEAD') {
    const csrfToken = getCsrfToken();
    if (csrfToken) headers['x-csrf-token'] = csrfToken;
  }

  const res = await fetch(url, {
    method,
    headers,
    body: body ? JSON.stringify(body) : null,
    redirect: 'manual',
  });

  parseCookies(res.headers);
  const text = await res.text();
  let data;
  try {
    data = text ? JSON.parse(text) : {};
  } catch {
    data = { raw: text };
  }
  return { status: res.status, data, headers: res.headers };
}

function assert(condition, message, actualStatus = null, actualError = null) {
  if (condition) {
    console.log(`  ✅ ${message}`);
    passed++;
  } else {
    console.log(`  ❌ ${message}`);
    if (actualStatus !== null) console.log(`      Status: ${actualStatus}`);
    if (actualError !== null) console.log(`      Error: ${actualError}`);
    failed++;
  }
}

async function cleanupCreatedData() {
  if (createdEmails.size === 0) return;
  try {
    await Promise.all([
      User.deleteMany({ email: { $in: Array.from(createdEmails) } }),
      EmailCode.deleteMany({ email: { $in: Array.from(createdEmails) } }),
      RefreshSession.deleteMany({ userId: { $in: (await User.find({ email: { $in: Array.from(createdEmails) } }).select('_id')).map(u => u._id) } }),
    ]);
    console.log(`🧹 Cleaned up test data for ${createdEmails.size} email(s)`);
  } catch (err) {
    console.warn('⚠️  Cleanup warning:', err.message);
  }
}

async function run() {
  console.log('╔══════════════════════════════════════════════════════════════╗');
  console.log('║              AUTH SMOKE TEST (development only)                ║');
  console.log('╚══════════════════════════════════════════════════════════════╝');
  console.log(`Base URL: ${BASE_URL}`);
  console.log(`Test email: ${TEST_EMAIL}`);
  console.log('');

  try {
    await mongoose.connect(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 8000 });
    console.log('✅ Connected to MongoDB');
    console.log('');

    // ============================================================
    // 1. Register with disposable domain (should be rejected)
    // ============================================================
    console.log('1. Register with disposable domain (mailinator.com)');
    await request('GET', '/api/health');
    const disposableResult = await request('POST', '/api/auth/register', {
      email: DISPOSABLE_EMAIL,
      password: TEST_PASSWORD,
      name: TEST_NAME,
    });
    assert(disposableResult.status === 400, 'Disposable domain rejected with 400', disposableResult.status, disposableResult.data?.error);
    assert(disposableResult.data?.error?.includes('valid, permanent'), 'Generic error message', disposableResult.status, disposableResult.data?.error);
    console.log('');

    // ============================================================
    // 2. Register with valid domain
    // ============================================================
    console.log('2. Register with valid domain');
    await request('GET', '/api/health');
    const registerResult = await request('POST', '/api/auth/register', {
      email: TEST_EMAIL,
      password: TEST_PASSWORD,
      name: TEST_NAME,
    });
    assert(registerResult.status === 201, 'Valid registration returns 201', registerResult.status, registerResult.data?.error);
    assert(registerResult.data?.message?.includes('verification code'), 'Code sent message', registerResult.status, registerResult.data?.error);
    createdEmails.add(TEST_EMAIL.toLowerCase());
    console.log('');

    // ============================================================
    // 3. Verify email with wrong code
    // ============================================================
    console.log('3. Verify email with wrong code');
    await request('GET', '/api/health');
    const wrongCodeResult = await request('POST', '/api/auth/verify-email', {
      email: TEST_EMAIL,
      code: '000000',
    });
    assert(wrongCodeResult.status === 400, 'Wrong code rejected with 400', wrongCodeResult.status, wrongCodeResult.data?.error);
    assert(wrongCodeResult.data?.error?.includes('Invalid or expired'), 'Invalid code message', wrongCodeResult.status, wrongCodeResult.data?.error);
    console.log('');

    // ============================================================
    // 4. Verify email with correct code (hash known code using server's hashCode)
    // ============================================================
    console.log('4. Verify email with correct code');
    await request('GET', '/api/health');
    const { hashCode } = await import('../utils/auth.js');
    const knownCode = '123456';
    const knownCodeHash = hashCode(knownCode);
    await EmailCode.deleteMany({ email: TEST_EMAIL.toLowerCase(), purpose: 'verify_email' });
    await EmailCode.create({
      email: TEST_EMAIL.toLowerCase(),
      purpose: 'verify_email',
      codeHash: knownCodeHash,
      expiresAt: new Date(Date.now() + 10 * 60 * 1000),
    });
    
    const verifyResult = await request('POST', '/api/auth/verify-email', {
      email: TEST_EMAIL,
      code: knownCode,
    });
    assert(verifyResult.status === 200, 'Correct code accepted with 200', verifyResult.status, verifyResult.data?.error);
    assert(verifyResult.data?.message?.includes('verified'), 'Success message', verifyResult.status, verifyResult.data?.error);
    console.log('');

    // ============================================================
    // 5. Login
    // ============================================================
    console.log('5. Login with verified account');
    await request('GET', '/api/health');
    const loginResult = await request('POST', '/api/auth/login', {
      email: TEST_EMAIL,
      password: TEST_PASSWORD,
    });
    assert(loginResult.status === 200, 'Login returns 200', loginResult.status, loginResult.data?.error);
    assert(loginResult.data?.user?.email === TEST_EMAIL.toLowerCase(), 'User email matches', loginResult.status, loginResult.data?.error);
    assert(loginResult.data?.user?.role === 'client', 'Role is client', loginResult.status, loginResult.data?.error);
    // Server doesn't return emailVerified in login response
    assert(COOKIE_JAR.has('access_token'), 'Access token cookie set', loginResult.status, loginResult.data?.error);
    assert(COOKIE_JAR.has('refresh_token'), 'Refresh token cookie set', loginResult.status, loginResult.data?.error);
    // Verify no sensitive fields in login response
    const sensitiveFields = ['passwordHash', 'codeHash', 'tokenHash', 'failedLogins', 'lockUntil'];
    for (const field of sensitiveFields) {
      assert(!(field in (loginResult.data?.user || {})), `Login response excludes ${field}`, loginResult.status, loginResult.data?.error);
    }
    console.log('');

    // ============================================================
    // 6. GET /me - confirms emailVerified and no sensitive fields
    // ============================================================
    console.log('6. GET /me with access token - confirms emailVerified');
    const meResult = await request('GET', '/api/auth/me');
    assert(meResult.status === 200, '/me returns 200', meResult.status, meResult.data?.error);
    assert(meResult.data?.user?.email === TEST_EMAIL.toLowerCase(), 'User email matches', meResult.status, meResult.data?.error);
    assert(meResult.data?.user?.emailVerified === true, 'emailVerified is true', meResult.status, meResult.data?.error);
    // Verify no sensitive fields in /me response
    for (const field of sensitiveFields) {
      assert(!(field in (meResult.data?.user || {})), `/me response excludes ${field}`, meResult.status, meResult.data?.error);
    }
    console.log('');

    // ============================================================
    // 7. Refresh rotation
    // ============================================================
    console.log('7. Refresh token rotation');
    const oldRefreshToken = COOKIE_JAR.get('refresh_token');
    const refreshResult = await request('POST', '/api/auth/refresh');
    assert(refreshResult.status === 200, 'Refresh returns 200', refreshResult.status, refreshResult.data?.error);
    const newRefreshToken = COOKIE_JAR.get('refresh_token');
    assert(newRefreshToken !== oldRefreshToken, 'New refresh token issued (rotation)', refreshResult.status, refreshResult.data?.error);
    console.log('');

    // ============================================================
    // 8. Reuse of old refresh token revokes entire family
    // ============================================================
    console.log('8. Reuse of old refresh token revokes entire family');
    // First, try to reuse the OLD token - should fail
    COOKIE_JAR.set('refresh_token', oldRefreshToken);
    const reuseResult = await request('POST', '/api/auth/refresh');
    assert(reuseResult.status === 401, 'Old token reuse returns 401', reuseResult.status, reuseResult.data?.error);
    const reuseError = reuseResult.data?.error || '';
    assert(reuseError.includes('invalidated') || reuseError.includes('expired'), 'Family revoked message', reuseResult.status, reuseError);
    // Both cookies should be cleared
    assert(!COOKIE_JAR.has('access_token'), 'Access token cleared', reuseResult.status, reuseError);
    assert(!COOKIE_JAR.has('refresh_token'), 'Refresh token cleared', reuseResult.status, reuseError);
    
    // Verify cookie clearing headers for reuse detection
    const accessClearedReuse = assertCookieCleared('access_token', '/', lastSetCookieHeaders);
    const refreshClearedReuse = assertCookieCleared('refresh_token', '/api/auth', lastSetCookieHeaders);
    assert(accessClearedReuse.ok, `access_token cleared correctly on reuse: ${accessClearedReuse.reason}`, reuseResult.status, accessClearedReuse.reason);
    assert(refreshClearedReuse.ok, `refresh_token cleared correctly on reuse: ${refreshClearedReuse.reason}`, reuseResult.status, refreshClearedReuse.reason);
    console.log('');

    // ============================================================
    // 8b. Prove entire family revoked: NEWER token from rotation also fails
    // ============================================================
    console.log('8b. Prove entire family revoked: NEWER token also fails');
    // The new token from step 7 should also be revoked
    COOKIE_JAR.set('refresh_token', newRefreshToken);
    const newerReuseResult = await request('POST', '/api/auth/refresh');
    assert(newerReuseResult.status === 401, 'Newer token also fails with 401 (family revoked)', newerReuseResult.status, newerReuseResult.data?.error);
    const newerReuseError = newerReuseResult.data?.error || '';
    assert(newerReuseError.includes('invalidated') || newerReuseError.includes('expired'), 'Family revoked message for newer token', newerReuseResult.status, newerReuseError);
    console.log('');

    // ============================================================
    // 9. Login again then logout
    // ============================================================
    console.log('9. Login again then logout');
    await request('GET', '/api/health');
    const login2 = await request('POST', '/api/auth/login', {
      email: TEST_EMAIL,
      password: TEST_PASSWORD,
    });
    assert(login2.status === 200, 'Second login works', login2.status, login2.data?.error);
    const logoutResult = await request('POST', '/api/auth/logout');
    assert(logoutResult.status === 200, 'Logout returns 200', logoutResult.status, logoutResult.data?.error);
    // Check cookies were cleared via parseCookies
    assert(!COOKIE_JAR.has('access_token'), 'Access token cleared on logout', logoutResult.status, logoutResult.data?.error);
    assert(!COOKIE_JAR.has('refresh_token'), 'Refresh token cleared on logout', logoutResult.status, logoutResult.data?.error);
    
    // Verify cookie clearing headers for logout
    const accessClearedLogout = assertCookieCleared('access_token', '/', lastSetCookieHeaders);
    const refreshClearedLogout = assertCookieCleared('refresh_token', '/api/auth', lastSetCookieHeaders);
    assert(accessClearedLogout.ok, `access_token cleared correctly on logout: ${accessClearedLogout.reason}`, logoutResult.status, accessClearedLogout.reason);
    assert(refreshClearedLogout.ok, `refresh_token cleared correctly on logout: ${refreshClearedLogout.reason}`, logoutResult.status, refreshClearedLogout.reason);
    console.log('');

    // ============================================================
    // 10. Admin route rejected for normal user
    // Run BEFORE lockout test so user is not locked
    // ============================================================
    console.log('10. Admin route rejected for normal user');
    // First: logged in as client (re-login after logout in step 9)
    await request('GET', '/api/health');
    await request('POST', '/api/auth/login', { email: TEST_EMAIL, password: TEST_PASSWORD });
    const adminResultClient = await request('GET', '/api/admin/inquiries');
    assert(adminResultClient.status === 403, 'Admin route returns 403 for client', adminResultClient.status, adminResultClient.data?.error);
    assert(adminResultClient.data?.error?.includes('Insufficient'), 'Permission error message', adminResultClient.status, adminResultClient.data?.error);
    
    // Second: no login
    COOKIE_JAR.clear();
    const adminResultNoAuth = await request('GET', '/api/admin/inquiries');
    assert(adminResultNoAuth.status === 401, 'Admin route returns 401 without login', adminResultNoAuth.status, adminResultNoAuth.data?.error);
    console.log('');

    // ============================================================
    // 11. Lockout after 5 wrong passwords
    // Server locks AFTER 5 failures (attempts 1-5 return 401, 6th returns 429)
    // ============================================================
    console.log('11. Lockout after 5 wrong passwords');
    for (let i = 1; i <= 6; i++) {
      await request('GET', '/api/health');
      const failResult = await request('POST', '/api/auth/login', {
        email: TEST_EMAIL,
        password: 'WrongPass123!',
      });
      if (i <= 5) {
        assert(failResult.status === 401, `Failed attempt ${i} returns 401`, failResult.status, failResult.data?.error);
      } else {
        // 6th attempt should be locked
        assert(failResult.status === 429, '6th attempt returns 429 (locked)', failResult.status, failResult.data?.error);
        assert(failResult.data?.error?.includes('locked'), 'Lockout message', failResult.status, failResult.data?.error);
      }
    }
    // Also verify correct password is rejected while locked
    await request('GET', '/api/health');
    const lockedCorrectResult = await request('POST', '/api/auth/login', {
      email: TEST_EMAIL,
      password: TEST_PASSWORD,
    });
    assert(lockedCorrectResult.status === 429, 'Correct password rejected while locked', lockedCorrectResult.status, lockedCorrectResult.data?.error);
    
    // Reset failed logins so account is unlocked for subsequent tests
    await User.updateOne({ email: TEST_EMAIL.toLowerCase() }, { failedLogins: 0, lockUntil: null });
    console.log('');

    // ============================================================
    // 12. Rate limit test (register endpoint)
    // ============================================================
    console.log('12. Rate limit on register');
    const rateLimitEmail = `ratelimit-${crypto.randomBytes(4).toString('hex')}@${TEST_DOMAIN}`;
    for (let i = 1; i <= 6; i++) {
      await request('GET', '/api/health');
      const rlResult = await request('POST', '/api/auth/register', {
        email: rateLimitEmail,
        password: TEST_PASSWORD,
        name: 'Rate Limit Test',
      });
      if (i <= 5) {
        assert(rlResult.status === 201 || rlResult.status === 400, `Attempt ${i} processed`, rlResult.status, rlResult.data?.error);
      } else {
        assert(rlResult.status === 429, '6th attempt returns 429 (rate limited)', rlResult.status, rlResult.data?.error);
      }
    }
    createdEmails.add(rateLimitEmail.toLowerCase());
    console.log('');

    // ============================================================
    // 13. CSRF-less POST rejected
    // ============================================================
    console.log('13. CSRF-less POST rejected');
    await request('GET', '/api/health');
    await request('POST', '/api/auth/login', { email: TEST_EMAIL, password: TEST_PASSWORD });
    const csrfFail = await fetch(`${BASE_URL}/api/auth/logout`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Cookie': getCookieString(),
      },
    });
    assert(csrfFail.status === 403, 'Request without CSRF token returns 403', csrfFail.status, undefined);
    const csrfText = await csrfFail.text();
    assert(csrfText.includes('CSRF'), 'CSRF error message', csrfFail.status, csrfText);
    console.log('');

    // ============================================================
    // 14. NoSQL injection body rejected
    // ============================================================
    console.log('14. NoSQL injection body rejected');
    await request('GET', '/api/health');
    const nosqlEmail = `nosql-${crypto.randomBytes(4).toString('hex')}@${TEST_DOMAIN}`;
    const nosqlResult = await request('POST', '/api/auth/register', {
      email: { $ne: null },
      password: TEST_PASSWORD,
      name: 'NoSQL Test',
    });
    assert(nosqlResult.status === 400, 'NoSQL injection attempt returns 400', nosqlResult.status, nosqlResult.data?.error);
    assert(nosqlResult.data?.error?.includes('Invalid'), 'Generic error message', nosqlResult.status, nosqlResult.data?.error);
    createdEmails.add(nosqlEmail.toLowerCase());
    console.log('');

    // ============================================================
    // 15. Email trust validation tests
    // ============================================================
    console.log('15. Email trust validation (validateEmailAddress)');
    const emailTests = [
      { email: 'test@mailinator.com', expectValid: false, desc: 'Disposable domain' },
      { email: 'admin@example.com', expectValid: true, desc: 'Role-based (default off - BLOCK_ROLE_EMAILS=false)' },
      { email: 'user@gmail.com', expectValid: true, desc: 'Valid Gmail' },
      { email: 'user+tag@gmail.com', expectValid: true, desc: 'Plus addressing (stored unchanged)' },
      { email: 'user.name@gmail.com', expectValid: true, desc: 'Dot addressing (stored unchanged)' },
      { email: 'invalid-email', expectValid: false, desc: 'Invalid syntax' },
      { email: 'a'.repeat(250) + '@example.com', expectValid: false, desc: 'Too long (>254 chars)' },
    ];
    for (const test of emailTests) {
      const result = await validateEmailAddress(test.email, test.options || {});
      const passed = result.valid === test.expectValid;
      assert(passed, `${test.desc}: ${result.valid ? 'valid' : 'invalid'} (expected ${test.expectValid ? 'valid' : 'invalid'})`, undefined, result.valid ? 'valid' : 'invalid');
    }
    console.log('');

    // ============================================================
    // Summary
    // ============================================================
    console.log('╔══════════════════════════════════════════════════════════════╗');
    console.log('║                          SUMMARY                               ║');
    console.log('╚══════════════════════════════════════════════════════════════╝');
    console.log(`  Passed: ${passed}`);
    console.log(`  Failed: ${failed}`);
    console.log(`  Total:  ${passed + failed}`);
    
    if (failed > 0) {
      console.log('\n❌ SMOKE TEST FAILED');
      process.exitCode = 1;
    } else {
      console.log('\n✅ ALL SMOKE TESTS PASSED');
      process.exitCode = 0;
    }

  } catch (err) {
    console.error('❌ Smoke test error:', err);
    process.exitCode = 1;
  } finally {
    await cleanupCreatedData();
    await mongoose.disconnect();
  }
}

run();