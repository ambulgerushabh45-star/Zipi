import crypto from 'node:crypto';

const CSRF_HEADER = 'x-csrf-token';
const CSRF_COOKIE = 'csrf_token';
const CSRF_COOKIE_OPTIONS = {
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'lax',
  path: '/',
  maxAge: 60 * 60 * 1000, // 1 hour
};

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

/**
 * Generates a CSRF token and sets it as a cookie.
 * Also exposes it via a custom header for SPA consumption.
 */
export function csrfTokenMiddleware(req, res, next) {
  // Generate token if not present
  let token = req.cookies?.[CSRF_COOKIE];
  if (!token) {
    token = crypto.randomBytes(32).toString('hex');
    res.cookie(CSRF_COOKIE, token, CSRF_COOKIE_OPTIONS);
  }
  // Expose token for client to read (via cookie or header)
  res.setHeader('x-csrf-token', token);
  req.csrfToken = token;
  next();
}

/**
 * GET /api/csrf-token endpoint handler.
 * Returns the current CSRF token in JSON body and sets/refreshes the cookie.
 * The token in JSON must match the cookie value for double-submit validation.
 */
export function getCsrfTokenEndpoint(req, res) {
  // Get or generate token
  let token = req.cookies?.[CSRF_COOKIE];
  if (!token) {
    token = crypto.randomBytes(32).toString('hex');
  }
  // Set/refresh cookie
  res.cookie(CSRF_COOKIE, token, CSRF_COOKIE_OPTIONS);
  // Return token in JSON body
  res.json({ token });
}

/**
 * Validates CSRF token on state-changing requests.
 * Checks custom header against cookie (double-submit pattern).
 */
export function csrfProtection(req, res, next) {
  if (SAFE_METHODS.has(req.method)) {
    return next();
  }

  const cookieToken = req.cookies?.[CSRF_COOKIE];
  const headerToken = req.get(CSRF_HEADER);
  const hasCookie = !!cookieToken;
  const hasHeader = !!headerToken;

  // Dev-only diagnostic (no values)
  if (process.env.NODE_ENV !== 'production') {
    console.warn('[CSRF]', {
      path: req.path,
      method: req.method,
      cookieName: CSRF_COOKIE,
      hasCookie,
      hasHeader,
    });
  }

  if (!hasCookie && !hasHeader) {
    return res.status(403).json({ error: 'CSRF cookie and header missing.' });
  }
  if (!hasCookie) {
    return res.status(403).json({ error: 'CSRF cookie missing.' });
  }
  if (!hasHeader) {
    return res.status(403).json({ error: 'CSRF header missing.' });
  }

  // Constant-time comparison
  const cookieBuf = Buffer.from(cookieToken);
  const headerBuf = Buffer.from(headerToken);
  if (cookieBuf.length !== headerBuf.length || !crypto.timingSafeEqual(cookieBuf, headerBuf)) {
    if (process.env.NODE_ENV !== 'production') {
      console.warn('[CSRF] token mismatch', { path: req.path });
    }
    return res.status(403).json({ error: 'CSRF token mismatch.' });
  }

  next();
}

/**
 * Skip CSRF for specific routes (e.g., webhooks)
 */
export function skipCsrf(req, res, next) {
  req.skipCsrf = true;
  next();
}