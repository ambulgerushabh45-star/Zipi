/**
 * Debug Cookie Headers - Development Only
 * Registers a test user, logs in with CSRF token, calls logout, and prints
 * all Set-Cookie headers with values replaced by <redacted>.
 * Exits immediately if NODE_ENV=production.
 */

if (process.env.NODE_ENV === 'production') {
  console.error('Debug script must not run in production.');
  process.exitCode = 1;
  process.exit(1);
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
const { hashCode } = await import('../utils/auth.js');
const { validateEmailAddress } = await import('../utils/emailTrust.js');
const User = (await import('../models/User.js')).default;
const EmailCode = (await import('../models/EmailCode.js')).default;
const RefreshSession = (await import('../models/RefreshSession.js')).default;

const BASE_URL = process.env.TEST_BASE_URL || 'http://localhost:5000';
const COOKIE_JAR = new Map();
let lastSetCookieHeaders = [];

const TEST_DOMAIN = 'zipi-smoke.test';
const TEST_EMAIL = `debug-${crypto.randomBytes(6).toString('hex')}@${TEST_DOMAIN}`;
const TEST_PASSWORD = 'TestPass123!';
const TEST_NAME = 'Debug Test User';

function parseCookies(headers) {
  lastSetCookieHeaders = headers.getSetCookie?.() ?? [];
  const cookies = headers.getSetCookie?.() ?? [];
  for (const cookie of cookies) {
    if (!cookie) continue;
    const firstSemicolon = cookie.indexOf(';');
    const pair = firstSemicolon === -1 ? cookie : cookie.slice(0, firstSemicolon);
    const firstEquals = pair.indexOf('=');
    if (firstEquals === -1) continue;
    const name = pair.slice(0, firstEquals).trim();
    const value = pair.slice(firstEquals + 1).trim();
    const isCleared = value === '' ||
      /\bMax-Age=0\b/i.test(cookie) ||
      /\bExpires=.*(1970|1969|1971|2020|2021|2022|2023|2024|2025)\b/i.test(cookie) ||
      /\bexpires=.*(1970|1969|1971|2020|2021|2022|2023|2024|2025)\b/i.test(cookie);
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

function redactCookieValue(cookie) {
  const firstSemicolon = cookie.indexOf(';');
  const pair = firstSemicolon === -1 ? cookie : cookie.slice(0, firstSemicolon);
  const firstEquals = pair.indexOf('=');
  if (firstEquals === -1) return cookie;
  const name = pair.slice(0, firstEquals).trim();
  return cookie.replace(pair, `${name}=<redacted>`);
}

async function request(method, path, body = null, options = {}) {
  const url = `${BASE_URL}${path}`;
  const headers = {
    'Content-Type': 'application/json',
    'Cookie': getCookieString(),
    ...options.headers,
  };
  if (method !== 'GET' && method !== 'HEAD') {
    const csrfToken = COOKIE_JAR.get('csrf_token') || '';
    if (csrfToken) headers['x-csrf-token'] = csrfToken;
  }

  const res = await fetch(`${BASE_URL}${path}`, {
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

async function run() {
  console.log('============================================================');
  console.log('           DEBUG COOKIE HEADERS (development only)          ');
  console.log('============================================================');
  console.log(`Base URL: ${BASE_URL}`);
  console.log(`Test email: ${TEST_EMAIL}`);
  console.log('');

  try {
    await mongoose.connect(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 8000 });
    console.log('Connected to MongoDB');
    console.log('');

    // Register test user
    const testEmail = `debug-${crypto.randomBytes(6).toString('hex')}@zipi-smoke.test`;
    console.log(`\nRegistering test user: ${testEmail}`);

    await request('GET', '/api/health');
    const registerResult = await request('POST', '/api/auth/register', {
      email: testEmail,
      password: 'TestPass123!',
      name: 'Debug User',
    });
    console.log(`   Register status: ${registerResult.status}`);

    // Create known code for verification
    const { hashCode } = await import('../utils/auth.js');
    const knownCode = '123456';
    const knownCodeHash = hashCode(knownCode);
    await EmailCode.deleteMany({ email: testEmail.toLowerCase(), purpose: 'verify_email' });
    await EmailCode.create({
      email: testEmail.toLowerCase(),
      purpose: 'verify_email',
      codeHash: knownCodeHash,
      expiresAt: new Date(Date.now() + 10 * 60 * 1000),
    });

    // Verify email
    console.log(`\nVerifying email with code: ${knownCode}`);
    await request('GET', '/api/health');
    const verifyResult = await request('POST', '/api/auth/verify-email', {
      email: testEmail,
      code: knownCode,
    });
    console.log(`   Verify status: ${verifyResult.status}`);

    // Login - print Set-Cookie headers
    console.log('\nLogging in...');
    await request('GET', '/api/health');
    const loginResult = await request('POST', '/api/auth/login', {
      email: testEmail,
      password: 'TestPass123!',
    });

    console.log('\nLOGIN RESPONSE SET-COOKIE HEADERS:');
    console.log(`   Status: ${loginResult.status}`);
    const loginCookies = loginResult.headers.getSetCookie?.() ?? [];
    if (loginCookies.length === 0) {
      console.log('   (no Set-Cookie headers)');
    } else {
      for (const cookie of loginCookies) {
        console.log(`   ${redactCookieValue(cookie)}`);
      }
    }

    // Logout - print Set-Cookie headers
    console.log('\nLogging out...');
    await request('GET', '/api/health');
    const logoutResult = await request('POST', '/api/auth/logout', {});

    console.log('\nLOGOUT RESPONSE SET-COOKIE HEADERS:');
    console.log(`   Status: ${logoutResult.status}`);
    const logoutCookies = logoutResult.headers.getSetCookie?.() ?? [];
    if (logoutCookies.length === 0) {
      console.log('   (no Set-Cookie headers)');
    } else {
      for (const cookie of logoutCookies) {
        console.log(`   ${redactCookieValue(cookie)}`);
      }
    }

    // Cleanup
    await User.deleteOne({ email: testEmail.toLowerCase() });
    await EmailCode.deleteMany({ email: testEmail.toLowerCase() });
    await RefreshSession.deleteMany({
      userId: {
        $in: (await User.find({ email: testEmail.toLowerCase() }).select('_id')).map(u => u._id)
      }
    });
    console.log('\nCleaned up test user');

  } catch (err) {
    console.error('Debug error:', err);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
}

run();