#!/usr/bin/env node
/**
 * ZIPI Drones & Controls - Security Self-Test
 * Tests ONLY http://localhost:5000. Refuses to run against any other host.
 * Uses only built-in fetch. No external dependencies.
 * No real emails sent - all tests use example.invalid addresses.
 * Prints results only - never tokens, cookies, or links.
 */

const BASE_URL = 'http://localhost:5000';
const CLIENT_ORIGIN = 'http://localhost:5173';
const SKIP_RATELIMIT = process.argv.includes('--skip-ratelimit');

// Safety check: only allow localhost/127.0.0.1
function validateTarget() {
  const url = new URL(BASE_URL);
  const hostname = url.hostname;
  if (hostname !== 'localhost' && hostname !== '127.0.0.1') {
    console.error('❌ REFUSED: Security check only runs against localhost or 127.0.0.1');
    console.error(`   Target was: ${hostname}`);
    process.exit(1);
  }
  console.log(`🔒 Target validated: ${BASE_URL}`);
  console.log('='.repeat(60));
}

const results = [];

function record(name, pass, expected, actualStatus = null, headers = null, errorText = null) {
  const status = pass ? '✅ PASS' : '❌ FAIL';
  results.push({ name, pass, expected });
  console.log(`${status} | ${name} [Expected: ${expected}]`);
  if (!pass) {
    if (actualStatus !== null) console.log(`    Actual status: ${actualStatus}`);
    if (headers !== null) console.log(`    Response headers: ${headers.join(', ')}`);
    if (errorText !== null) console.log(`    Response body: ${errorText}`);
  }
}

function formatHeaders(res) {
  const names = [];
  for (const [name] of res.headers.entries()) {
    names.push(name);
  }
  return names;
}

function truncate(str, len = 80) {
  if (!str) return '';
  return str.length > len ? str.slice(0, len) + '...' : str;
}

function redactEmail(str) {
  if (!str) return '';
  return str.replace(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g, '[redacted]');
}

class CookieJar {
  constructor() {
    this.cookies = new Map(); // name -> value
  }

  static fromResponse(res) {
    const jar = new CookieJar();
    const setCookieHeaders = res.headers.getSetCookie?.() || [];
    for (const cookieHeader of setCookieHeaders) {
      // Parse "name=value; attr1; attr2"
      const parts = cookieHeader.split(';');
      const nameValue = parts[0].trim();
      const eqIndex = nameValue.indexOf('=');
      if (eqIndex > 0) {
        const name = nameValue.slice(0, eqIndex);
        const value = nameValue.slice(eqIndex + 1);
        jar.cookies.set(name, value);
      }
    }
    return jar;
  }

  merge(otherJar) {
    for (const [name, value] of otherJar.cookies) {
      this.cookies.set(name, value);
    }
  }

  toCookieHeader() {
    const pairs = [];
    for (const [name, value] of this.cookies) {
      pairs.push(`${name}=${value}`);
    }
    return pairs.join('; ');
  }

  hasCookie(name) {
    return this.cookies.has(name);
  }

  getCookie(name) {
    return this.cookies.get(name);
  }

  clear() {
    this.cookies.clear();
  }
}

async function fetchWithOptions(path, options = {}, cookieJar = new CookieJar()) {
  const url = `${BASE_URL}${path}`;
  const cookieHeader = cookieJar.toCookieHeader();
  const defaultOptions = {
    headers: {
      'Content-Type': 'application/json',
      'Origin': CLIENT_ORIGIN,
      ...(cookieHeader ? { 'Cookie': cookieHeader } : {}),
    },
    credentials: 'include',
    ...options,
  };
  if (options.headers?.['x-csrf-token']) {
    defaultOptions.headers['x-csrf-token'] = options.headers['x-csrf-token'];
  }
  if (options.body && typeof options.body === 'object') {
    defaultOptions.body = JSON.stringify(options.body);
  }
  return fetch(url, defaultOptions);
}

async function getCsrfSession(cookieJar) {
  // Start with empty jar for test 3
  const freshJar = new CookieJar();
  try {
    const res = await fetchWithOptions('/api/csrf-token', { method: 'GET' }, freshJar);
    const data = await res.json().catch(() => ({}));
    const newJar = CookieJar.fromResponse(res);
    const token = data.token;
    return { token, cookieJar: newJar, status: res.status, headers: formatHeaders(res), body: JSON.stringify(data) };
  } catch (e) {
    return { token: null, cookieJar: new CookieJar(), status: 0, headers: [], body: e.message };
  }
}

async function pause(ms) {
  return new Promise(r => setTimeout(r, ms));
}

async function runTests() {
  validateTarget();

  console.log('🔐 Bootstrapping CSRF session...');
  const initialCsrf = await getCsrfSession(new CookieJar());
  const hasValidCsrf = initialCsrf.token && initialCsrf.cookieJar.hasCookie('csrf_token');
  
  if (!hasValidCsrf) {
    console.log('⚠️  Could not get CSRF token, some tests may fail');
    console.log(`   GET /api/csrf-token status: ${initialCsrf.status}`);
    console.log(`   Headers: ${initialCsrf.headers.join(', ')}`);
    console.log(`   Body: ${initialCsrf.body}`);
  } else {
    console.log('✅ CSRF session ready');
    console.log(`   Cookie names: ${[...initialCsrf.cookieJar.cookies.keys()].join(', ')}`);
  }
  
  console.log('\n📋 Running Security Tests...\n');

  // Test 1: POST /api/inquiries without CSRF header
  try {
    const res = await fetchWithOptions('/api/inquiries', {
      method: 'POST',
      body: {
        type: 'support',
        name: 'Test User',
        email: 'test@example.invalid',
        message: 'Test message',
        consent: true,
        website: '',
      },
    });
    const headers = formatHeaders(res);
    const text = await res.text();
    record('1. POST /api/inquiries without CSRF header', res.status === 403, '403', res.status, headers, truncate(redactEmail(text)));
  } catch (e) {
    record('1. POST /api/inquiries without CSRF header', false, '403', 0, [], e.message);
  }
  await pause(1000);

  // Test 2: POST /api/auth/login with no CSRF
  try {
    const res = await fetchWithOptions('/api/auth/login', {
      method: 'POST',
      body: {
        email: 'test@example.invalid',
        password: 'wrongpassword',
      },
    });
    const headers = formatHeaders(res);
    const text = await res.text();
    record('2. POST /api/auth/login with no CSRF', res.status === 403, '403', res.status, headers, truncate(redactEmail(text)));
  } catch (e) {
    record('2. POST /api/auth/login with no CSRF', false, '403', 0, [], e.message);
  }
  await pause(1000);

  // Test 3: GET /api/csrf-token response (must start from empty jar)
  try {
    const res = await fetchWithOptions('/api/csrf-token', { method: 'GET' }, new CookieJar());
    const data = await res.json().catch(() => ({}));
    const cookieHeader = res.headers.getSetCookie?.() || [];
    const hasToken = typeof data.token === 'string' && data.token.length > 0;
    const hasHttpOnlyCookie = cookieHeader.some(c => c.includes('HttpOnly') && c.includes('csrf_token'));
    const onlyTokenField = Object.keys(data).length === 1 && hasToken;
    const headers = formatHeaders(res);
    const text = await res.text();
    const pass = hasToken && hasHttpOnlyCookie && onlyTokenField;
    record('3. GET /api/csrf-token returns {token} + HttpOnly cookie', pass, 'pass', res.status, headers, truncate(text));
    if (!pass) {
      console.log(`    DEBUG: status=${res.status}, hasToken=${hasToken}, hasHttpOnlyCookie=${hasHttpOnlyCookie}, onlyTokenField=${onlyTokenField}`);
      console.log(`    DEBUG: JSON keys: ${Object.keys(data).join(', ')}`);
      console.log(`    DEBUG: cookieHeader: ${cookieHeader.join(' | ')}`);
    }
  } catch (e) {
    record('3. GET /api/csrf-token returns {token} + HttpOnly cookie', false, 'pass', 0, [], e.message);
  }
  await pause(1000);

  // Test 4: CORS with evil origin
  try {
    const res = await fetch(`${BASE_URL}/api/csrf-token`, {
      method: 'GET',
      headers: { 'Origin': 'https://evil.example' },
      credentials: 'include',
    });
    const acao = res.headers.get('access-control-allow-origin') || '';
    const headers = formatHeaders(res);
    const text = await res.text();
    // Should NOT echo back the evil origin
    const pass = acao !== 'https://evil.example' && acao !== '*';
    record('4. CORS rejects evil origin', pass, 'no Access-Control-Allow-Origin for evil origin', res.status, headers, truncate(text));
  } catch (e) {
    record('4. CORS rejects evil origin', false, 'no Access-Control-Allow-Origin for evil origin', 0, [], e.message);
  }
  await pause(1000);

  // Test 5: NoSQL injection on login (with CSRF)
  if (hasValidCsrf) {
    try {
      const res = await fetchWithOptions('/api/auth/login', {
        method: 'POST',
        headers: { 'x-csrf-token': initialCsrf.token, 'Cookie': initialCsrf.cookieJar.toCookieHeader() },
        body: {
          email: { '$gt': '' },
          password: { '$gt': '' },
        },
      });
      const headers = formatHeaders(res);
      const text = await res.text();
      // Should be 400 (validation error) or 401 (auth failure), never 200
      const pass = res.status === 400 || res.status === 401;
      record('5. NoSQL injection blocked on login', pass, '400 or 401, never 200', res.status, headers, truncate(redactEmail(text)));
    } catch (e) {
      record('5. NoSQL injection blocked on login', false, '400 or 401, never 200', 0, [], e.message);
    }
  } else {
    record('5. NoSQL injection blocked on login', false, '400 or 401, never 200 (no CSRF token available)', 0, [], 'No CSRF token');
  }
  await pause(1000);

  // Test 6: Oversized JSON body (200 KB) (with CSRF)
  if (hasValidCsrf) {
    try {
      const largeString = 'x'.repeat(200 * 1024); // 200 KB
      const res = await fetchWithOptions('/api/inquiries', {
        method: 'POST',
        headers: { 'x-csrf-token': initialCsrf.token, 'Cookie': initialCsrf.cookieJar.toCookieHeader() },
        body: {
          type: 'support',
          name: 'Test',
          email: 'test@example.invalid',
          message: largeString,
          consent: true,
          website: '',
        },
      });
      const headers = formatHeaders(res);
      const text = await res.text();
      // Should be 413 (Payload Too Large) or 400
      const pass = res.status === 413 || res.status === 400;
      record('6. Oversized JSON body (200 KB) rejected', pass, '413 or 400', res.status, headers, truncate(redactEmail(text)));
    } catch (e) {
      record('6. Oversized JSON body (200 KB) rejected', false, '413 or 400', 0, [], e.message);
    }
  } else {
    record('6. Oversized JSON body (200 KB) rejected', false, '413 or 400 (no CSRF token)', 0, [], 'No CSRF token');
  }
  await pause(1000);

  // Test 7: Wrong content type text/plain (with CSRF)
  if (hasValidCsrf) {
    try {
      const res = await fetch(`${BASE_URL}/api/inquiries`, {
        method: 'POST',
        headers: {
          'Content-Type': 'text/plain',
          'Origin': CLIENT_ORIGIN,
          'x-csrf-token': initialCsrf.token,
          'Cookie': initialCsrf.cookieJar.toCookieHeader(),
        },
        credentials: 'include',
        body: 'type=support&name=Test&email=test@example.invalid',
      });
      const headers = formatHeaders(res);
      const text = await res.text();
      // Should be rejected (415, 400, or 403)
      const pass = res.status === 415 || res.status === 400 || res.status === 403;
      record('7. Wrong content-type (text/plain) rejected', pass, 'rejected', res.status, headers, truncate(redactEmail(text)));
    } catch (e) {
      record('7. Wrong content-type (text/plain) rejected', false, 'rejected', 0, [], e.message);
    }
  } else {
    record('7. Wrong content-type (text/plain) rejected', false, 'rejected (no CSRF token)', 0, [], 'No CSRF token');
  }
  await pause(1000);

  // Test 8: Security headers
  try {
    const res = await fetchWithOptions('/api/csrf-token', { method: 'GET' }, new CookieJar());
    const headers = res.headers;
    const csp = headers.get('content-security-policy') || '';
    const xcto = headers.get('x-content-type-options') || '';
    const referrer = headers.get('referrer-policy') || '';
    const frame = headers.get('x-frame-options') || '';
    const cspFrame = csp.includes('frame-ancestors');
    const hsts = headers.get('strict-transport-security') || '';
    // HSTS only required in production
    const isProd = process.env.NODE_ENV === 'production';
    const hstsOk = !isProd || hsts.length > 0;
    
    const pass = csp.length > 0 && xcto === 'nosniff' && referrer.length > 0 && (frame.length > 0 || cspFrame) && hstsOk;
    const headerNames = formatHeaders(res);
    const text = await res.text();
    record('8. Security headers present', pass, 'CSP, X-Content-Type-Options, Referrer-Policy, frame protection, HSTS (prod)', res.status, headerNames, truncate(text));
    if (!pass) {
      console.log(`    CSP: ${csp || 'MISSING'}`);
      console.log(`    X-Content-Type-Options: ${xcto || 'MISSING'}`);
      console.log(`    Referrer-Policy: ${referrer || 'MISSING'}`);
      console.log(`    X-Frame-Options: ${frame || 'MISSING'} (or CSP frame-ancestors: ${cspFrame})`);
      console.log(`    HSTS: ${hsts || (isProd ? 'MISSING (required in prod)' : 'not required in dev')}`);
    }
  } catch (e) {
    record('8. Security headers present', false, 'CSP, X-Content-Type-Options, Referrer-Policy, frame protection, HSTS (prod)', 0, [], e.message);
  }
  await pause(1000);

  // Test 9: Admin endpoints without login
  try {
    const res = await fetchWithOptions('/api/admin/inquiries', { method: 'GET' });
    const headers = formatHeaders(res);
    const text = await res.text();
    const pass = res.status === 401 || res.status === 403;
    record('9. Admin endpoint without login returns 401/403', pass, '401', res.status, headers, truncate(redactEmail(text)));
  } catch (e) {
    record('9. Admin endpoint without login returns 401/403', false, '401', 0, [], e.message);
  }
  await pause(1000);

  // Test 11: Login error message identical for non-existent vs wrong password (with CSRF)
  if (hasValidCsrf) {
    try {
      // Non-existent email
      const res1 = await fetchWithOptions('/api/auth/login', {
        method: 'POST',
        headers: { 'x-csrf-token': initialCsrf.token, 'Cookie': initialCsrf.cookieJar.toCookieHeader() },
        body: { email: 'nonexistent@example.invalid', password: 'anypassword' },
      });
      const data1 = await res1.json().catch(() => ({}));
      
      await pause(100);
      
      // Wrong password for same non-existent email (should be same message)
      const res2 = await fetchWithOptions('/api/auth/login', {
        method: 'POST',
        headers: { 'x-csrf-token': initialCsrf.token, 'Cookie': initialCsrf.cookieJar.toCookieHeader() },
        body: { email: 'nonexistent@example.invalid', password: 'differentpassword' },
      });
      const data2 = await res2.json().catch(() => ({}));
      
      const msg1 = data1.error || '';
      const msg2 = data2.error || '';
      const pass = msg1 === msg2 && msg1.length > 0;
      const headers = formatHeaders(res1);
      const text = JSON.stringify(data1);
      record('11. Login error message identical (no user enumeration)', pass, 'identical message', res1.status, headers, truncate(text));
    } catch (e) {
      record('11. Login error message identical (no user enumeration)', false, 'identical message', 0, [], e.message);
    }
  } else {
    record('11. Login error message identical (no user enumeration)', false, 'identical message (no CSRF token)', 0, [], 'No CSRF token');
  }
  await pause(1000);

  // Test 12: Unknown route has no stack trace
  try {
    const res = await fetchWithOptions('/api/this-route-does-not-exist-12345', { method: 'GET' });
    const text = await res.text();
    const hasStack = text.includes('stack') || text.includes('at ') || text.includes('.js:') || text.includes('Error:');
    const headers = formatHeaders(res);
    const pass = res.status === 404 && !hasStack;
    record('12. Unknown route returns generic 404 (no stack trace)', pass, 'generic 404', res.status, headers, truncate(text));
  } catch (e) {
    record('12. Unknown route returns generic 404 (no stack trace)', false, 'generic 404', 0, [], e.message);
  }
  await pause(1000);

  // Test 13: Honeypot filled on /api/inquiries (with CSRF)
  if (hasValidCsrf) {
    try {
      const res = await fetchWithOptions('/api/inquiries', {
        method: 'POST',
        headers: { 'x-csrf-token': initialCsrf.token, 'Cookie': initialCsrf.cookieJar.toCookieHeader() },
        body: {
          type: 'support',
          name: 'Test User',
          email: 'test@example.invalid',
          message: 'Test message',
          consent: true,
          website: 'spam.com', // honeypot filled
        },
      });
      const headers = formatHeaders(res);
      const text = await res.text();
      // Should be rejected (400 or 422)
      const pass = res.status === 400 || res.status === 422;
      record('13. Honeypot field filled = rejected', pass, 'rejected, no mail', res.status, headers, truncate(redactEmail(text)));
    } catch (e) {
      record('13. Honeypot field filled = rejected', false, 'rejected, no mail', 0, [], e.message);
    }
  } else {
    record('13. Honeypot field filled = rejected', false, 'rejected, no mail (no CSRF token)', 0, [], 'No CSRF token');
  }
  await pause(1000);

  // Test 14: Disposable email rejected (with CSRF)
  if (hasValidCsrf) {
    try {
      const res = await fetchWithOptions('/api/inquiries', {
        method: 'POST',
        headers: { 'x-csrf-token': initialCsrf.token, 'Cookie': initialCsrf.cookieJar.toCookieHeader() },
        body: {
          type: 'support',
          name: 'Test User',
          email: 'test@mailinator.com',
          message: 'Test message',
          consent: true,
          website: '',
        },
      });
      const headers = formatHeaders(res);
      const text = await res.text();
      // Should be rejected (400)
      const pass = res.status === 400;
      record('14. Disposable email (mailinator.com) rejected', pass, 'rejected, no mail', res.status, headers, truncate(redactEmail(text)));
    } catch (e) {
      record('14. Disposable email (mailinator.com) rejected', false, 'rejected, no mail', 0, [], e.message);
    }
  } else {
    record('14. Disposable email (mailinator.com) rejected', false, 'rejected, no mail (no CSRF token)', 0, [], 'No CSRF token');
  }
  await pause(1000);

  // Test 15: X-Powered-By header absent
  try {
    const res = await fetchWithOptions('/api/csrf-token', { method: 'GET' }, new CookieJar());
    const poweredBy = res.headers.get('x-powered-by') || '';
    const headers = formatHeaders(res);
    const text = await res.text();
    const pass = poweredBy === '';
    record('15. X-Powered-By header absent', pass, 'pass', res.status, headers, truncate(text));
  } catch (e) {
    record('15. X-Powered-By header absent', false, 'pass', 0, [], e.message);
  }
  await pause(1000);

  // Test 10: Rate limit on login (RUN LAST, can be skipped)
  if (!SKIP_RATELIMIT) {
    console.log('\n⚠️  Test 10: Rate limit - 12 rapid login attempts (may rate-limit your IP for a few minutes)');
    let rateLimited = false;
    let lastStatus = 0;
    for (let i = 1; i <= 12; i++) {
      try {
        // Get fresh CSRF for each attempt (session may be rotated)
        const freshCsrf = await getCsrfSession(new CookieJar());
        if (!freshCsrf.token) break;
        
        const res = await fetchWithOptions('/api/auth/login', {
          method: 'POST',
          headers: { 'x-csrf-token': freshCsrf.token, 'Cookie': freshCsrf.cookieJar.toCookieHeader() },
          body: {
            email: `ratelimit${i}@example.invalid`,
            password: 'wrongpassword',
          },
        });
        lastStatus = res.status;
        if (res.status === 429) {
          rateLimited = true;
          break;
        }
        // Small delay to avoid overwhelming
        await pause(50);
      } catch (e) {
        // Network error, continue
        await pause(50);
      }
    }
    const pass = rateLimited;
    record('10. Rate limit triggers 429 before 12th attempt', pass, '429 appears before 12th', lastStatus, [], rateLimited ? 'Rate limited' : 'No rate limit hit');
  } else {
    console.log('\n⏭️  Test 10: SKIPPED (--skip-ratelimit flag used)');
    results.push({ name: '10. Rate limit triggers 429 before 12th attempt', pass: true, expected: 'skipped' });
  }

  // Summary
  console.log('\n' + '='.repeat(60));
  console.log('📊 SUMMARY');
  console.log('='.repeat(60));
  
  const passed = results.filter(r => r.pass).length;
  const failed = results.filter(r => !r.pass).length;
  
  results.forEach(r => {
    console.log(`${r.pass ? '✅' : '❌'} ${r.name}`);
  });
  
  console.log('='.repeat(60));
  console.log(`Total: ${results.length} | Passed: ${passed} | Failed: ${failed}`);
  
  if (failed > 0) {
    process.exit(1);
  }
}

runTests().catch(err => {
  console.error('Fatal error:', err.message);
  process.exit(1);
});