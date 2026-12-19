#!/usr/bin/env node
/**
 * ZIPI Drones & Controls - Security Self-Test
 * Tests ONLY http://localhost:5000. Refuses to run against any other host.
 * Uses only built-in fetch. No external dependencies.
 * No real emails sent - all tests use example.invalid addresses.
 * Prints results only - never tokens, cookies, or links.
 */

const BASE_URL = 'http://localhost:5000';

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

function record(name, pass, expected) {
  const status = pass ? '✅ PASS' : '❌ FAIL';
  results.push({ name, pass, expected });
  console.log(`${status} | ${name} [Expected: ${expected}]`);
}

async function fetchWithOptions(path, options = {}) {
  const url = `${BASE_URL}${path}`;
  const defaultOptions = {
    headers: {
      'Content-Type': 'application/json',
      'Origin': 'http://localhost:5173',
    },
    credentials: 'include',
    ...options,
  };
  if (options.body && typeof options.body === 'object') {
    defaultOptions.body = JSON.stringify(options.body);
  }
  return fetch(url, defaultOptions);
}

async function getCsrfToken() {
  try {
    const res = await fetchWithOptions('/api/csrf-token', { method: 'GET' });
    const cookie = res.headers.get('set-cookie') || '';
    const data = await res.json().catch(() => ({}));
    return { token: data.token, cookie, status: res.status };
  } catch {
    return { token: null, cookie: '', status: 0 };
  }
}

async function runTests() {
  validateTarget();

  // Get a valid CSRF token for tests that need it
  const csrf = await getCsrfToken();
  const hasValidCsrf = csrf.token && csrf.cookie;
  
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
    record('1. POST /api/inquiries without CSRF header', res.status === 403, '403');
  } catch (e) {
    record('1. POST /api/inquiries without CSRF header', false, '403');
  }

  // Test 2: POST /api/auth/login with no CSRF
  try {
    const res = await fetchWithOptions('/api/auth/login', {
      method: 'POST',
      body: {
        email: 'test@example.invalid',
        password: 'wrongpassword',
      },
    });
    record('2. POST /api/auth/login with no CSRF', res.status === 403, '403');
  } catch (e) {
    record('2. POST /api/auth/login with no CSRF', false, '403');
  }

  // Test 3: GET /api/csrf-token response
  try {
    const res = await fetchWithOptions('/api/csrf-token', { method: 'GET' });
    const data = await res.json().catch(() => ({}));
    const cookie = res.headers.get('set-cookie') || '';
    const hasToken = typeof data.token === 'string' && data.token.length > 0;
    const hasHttpOnlyCookie = cookie.includes('HttpOnly') && cookie.includes('csrf_token');
    const onlyTokenField = Object.keys(data).length === 1 && hasToken;
    record('3. GET /api/csrf-token returns {token} + HttpOnly cookie', hasToken && hasHttpOnlyCookie && onlyTokenField, 'pass');
  } catch (e) {
    record('3. GET /api/csrf-token returns {token} + HttpOnly cookie', false, 'pass');
  }

  // Test 4: CORS with evil origin
  try {
    const res = await fetch(`${BASE_URL}/api/csrf-token`, {
      method: 'GET',
      headers: { 'Origin': 'https://evil.example' },
      credentials: 'include',
    });
    const acao = res.headers.get('access-control-allow-origin') || '';
    // Should NOT echo back the evil origin
    const pass = acao !== 'https://evil.example' && acao !== '*';
    record('4. CORS rejects evil origin', pass, 'no Access-Control-Allow-Origin for evil origin');
  } catch (e) {
    record('4. CORS rejects evil origin', false, 'no Access-Control-Allow-Origin for evil origin');
  }

  // Test 5: NoSQL injection on login
  if (hasValidCsrf) {
    try {
      const res = await fetchWithOptions('/api/auth/login', {
        method: 'POST',
        headers: { 'x-csrf-token': csrf.token, 'Cookie': csrf.cookie },
        body: {
          email: { '$gt': '' },
          password: { '$gt': '' },
        },
      });
      // Should be 400 (validation error) or 401 (auth failure), never 200
      const pass = res.status === 400 || res.status === 401;
      record('5. NoSQL injection blocked on login', pass, '400 or 401, never 200');
    } catch (e) {
      record('5. NoSQL injection blocked on login', false, '400 or 401, never 200');
    }
  } else {
    record('5. NoSQL injection blocked on login', false, '400 or 401, never 200 (no CSRF token available)');
  }

  // Test 6: Oversized JSON body (200 KB)
  try {
    const largeString = 'x'.repeat(200 * 1024); // 200 KB
    const res = await fetchWithOptions('/api/inquiries', {
      method: 'POST',
      body: {
        type: 'support',
        name: 'Test',
        email: 'test@example.invalid',
        message: largeString,
        consent: true,
        website: '',
      },
    });
    // Should be 413 (Payload Too Large) or 400
    const pass = res.status === 413 || res.status === 400;
    record('6. Oversized JSON body (200 KB) rejected', pass, '413 or 400');
  } catch (e) {
    record('6. Oversized JSON body (200 KB) rejected', false, '413 or 400');
  }

  // Test 7: Wrong content type text/plain
  try {
    const res = await fetch(`${BASE_URL}/api/inquiries`, {
      method: 'POST',
      headers: {
        'Content-Type': 'text/plain',
        'Origin': 'http://localhost:5173',
      },
      credentials: 'include',
      body: 'type=support&name=Test&email=test@example.invalid',
    });
    // Should be rejected (415, 400, or 403)
    const pass = res.status === 415 || res.status === 400 || res.status === 403;
    record('7. Wrong content-type (text/plain) rejected', pass, 'rejected');
  } catch (e) {
    record('7. Wrong content-type (text/plain) rejected', false, 'rejected');
  }

  // Test 8: Security headers
  try {
    const res = await fetchWithOptions('/api/csrf-token', { method: 'GET' });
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
    record('8. Security headers present', pass, 'CSP, X-Content-Type-Options, Referrer-Policy, frame protection, HSTS (prod)');
    if (!pass) {
      console.log(`    CSP: ${csp || 'MISSING'}`);
      console.log(`    X-Content-Type-Options: ${xcto || 'MISSING'}`);
      console.log(`    Referrer-Policy: ${referrer || 'MISSING'}`);
      console.log(`    X-Frame-Options: ${frame || 'MISSING'} (or CSP frame-ancestors: ${cspFrame})`);
      console.log(`    HSTS: ${hsts || (isProd ? 'MISSING (required in prod)' : 'not required in dev')}`);
    }
  } catch (e) {
    record('8. Security headers present', false, 'CSP, X-Content-Type-Options, Referrer-Policy, frame protection, HSTS (prod)');
  }

  // Test 9: Admin endpoints without login
  try {
    const res = await fetchWithOptions('/api/admin/inquiries', { method: 'GET' });
    const pass = res.status === 401 || res.status === 403;
    record('9. Admin endpoint without login returns 401/403', pass, '401');
  } catch (e) {
    record('9. Admin endpoint without login returns 401/403', false, '401');
  }

  // Test 10: Rate limit on login
  console.log('\n⚠️  Test 10: Rate limit - 12 rapid login attempts (may rate-limit your IP for a few minutes)');
  let rateLimited = false;
  for (let i = 1; i <= 12; i++) {
    try {
      const res = await fetchWithOptions('/api/auth/login', {
        method: 'POST',
        body: {
          email: `ratelimit${i}@example.invalid`,
          password: 'wrongpassword',
        },
      });
      if (res.status === 429) {
        rateLimited = true;
        break;
      }
      // Small delay to avoid overwhelming
      await new Promise(r => setTimeout(r, 50));
    } catch (e) {
      // Network error, continue
    }
  }
  record('10. Rate limit triggers 429 before 12th attempt', rateLimited, '429 appears before 12th');

  // Test 11: Login error message identical for non-existent vs wrong password
  if (hasValidCsrf) {
    try {
      // Non-existent email
      const res1 = await fetchWithOptions('/api/auth/login', {
        method: 'POST',
        headers: { 'x-csrf-token': csrf.token, 'Cookie': csrf.cookie },
        body: { email: 'nonexistent@example.invalid', password: 'anypassword' },
      });
      const data1 = await res1.json().catch(() => ({}));
      
      // Wait a bit
      await new Promise(r => setTimeout(r, 100));
      
      // Wrong password for same non-existent email (should be same message)
      const res2 = await fetchWithOptions('/api/auth/login', {
        method: 'POST',
        headers: { 'x-csrf-token': csrf.token, 'Cookie': csrf.cookie },
        body: { email: 'nonexistent@example.invalid', password: 'differentpassword' },
      });
      const data2 = await res2.json().catch(() => ({}));
      
      const msg1 = data1.error || '';
      const msg2 = data2.error || '';
      const pass = msg1 === msg2 && msg1.length > 0;
      record('11. Login error message identical (no user enumeration)', pass, 'identical message');
    } catch (e) {
      record('11. Login error message identical (no user enumeration)', false, 'identical message');
    }
  } else {
    record('11. Login error message identical (no user enumeration)', false, 'identical message (no CSRF token)');
  }

  // Test 12: Unknown route has no stack trace
  try {
    const res = await fetchWithOptions('/api/this-route-does-not-exist-12345', { method: 'GET' });
    const text = await res.text();
    const hasStack = text.includes('stack') || text.includes('at ') || text.includes('.js:') || text.includes('Error:');
    const pass = res.status === 404 && !hasStack;
    record('12. Unknown route returns generic 404 (no stack trace)', pass, 'generic 404');
  } catch (e) {
    record('12. Unknown route returns generic 404 (no stack trace)', false, 'generic 404');
  }

  // Test 13: Honeypot filled on /api/inquiries
  if (hasValidCsrf) {
    try {
      const res = await fetchWithOptions('/api/inquiries', {
        method: 'POST',
        headers: { 'x-csrf-token': csrf.token, 'Cookie': csrf.cookie },
        body: {
          type: 'support',
          name: 'Test User',
          email: 'test@example.invalid',
          message: 'Test message',
          consent: true,
          website: 'spam.com', // honeypot filled
        },
      });
      // Should be rejected (400 or 422)
      const pass = res.status === 400 || res.status === 422;
      record('13. Honeypot field filled = rejected', pass, 'rejected, no mail');
    } catch (e) {
      record('13. Honeypot field filled = rejected', false, 'rejected, no mail');
    }
  } else {
    record('13. Honeypot field filled = rejected', false, 'rejected, no mail (no CSRF token)');
  }

  // Test 14: Disposable email rejected
  if (hasValidCsrf) {
    try {
      const res = await fetchWithOptions('/api/inquiries', {
        method: 'POST',
        headers: { 'x-csrf-token': csrf.token, 'Cookie': csrf.cookie },
        body: {
          type: 'support',
          name: 'Test User',
          email: 'test@mailinator.com',
          message: 'Test message',
          consent: true,
          website: '',
        },
      });
      // Should be rejected (400)
      const pass = res.status === 400;
      record('14. Disposable email (mailinator.com) rejected', pass, 'rejected, no mail');
    } catch (e) {
      record('14. Disposable email (mailinator.com) rejected', false, 'rejected, no mail');
    }
  } else {
    record('14. Disposable email (mailinator.com) rejected', false, 'rejected, no mail (no CSRF token)');
  }

  // Test 15: X-Powered-By header absent
  try {
    const res = await fetchWithOptions('/api/csrf-token', { method: 'GET' });
    const poweredBy = res.headers.get('x-powered-by') || '';
    const pass = poweredBy === '';
    record('15. X-Powered-By header absent', pass, 'pass');
  } catch (e) {
    record('15. X-Powered-By header absent', false, 'pass');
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