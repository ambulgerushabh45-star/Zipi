const API_BASE = (import.meta.env.VITE_API_URL || '/api').replace(/\/+$/, '');
const SESSION_HINT_KEY = 'zipi_session_hint';

export function hasSessionHint() {
  try {
    return localStorage.getItem(SESSION_HINT_KEY) === '1';
  } catch {
    return false;
  }
}

export function markSessionHint() {
  try {
    localStorage.setItem(SESSION_HINT_KEY, '1');
  } catch {
    // Storage can be unavailable (private mode or blocked storage).
  }
}

export function clearSessionHint() {
  try {
    localStorage.removeItem(SESSION_HINT_KEY);
  } catch {
    // Storage can be unavailable (private mode or blocked storage).
  }
}

const STATE_CHANGING_METHODS = new Set(['POST', 'PATCH', 'PUT', 'DELETE']);
const NO_REFRESH_PATHS = new Set([
  '/auth/refresh',
  '/auth/login',
  '/auth/register',
  '/auth/verify-link',
  '/auth/resend-link',
  '/auth/forgot-password',
  '/auth/reset-password',
  '/auth/logout',
]);

// Stored strictly in memory (server returns token via GET /api/csrf-token)
let csrfToken = '';
let refreshPromise = null;
let csrfPrimePromise = null;

function normalizePath(path) {
  const clean = path.startsWith('/') ? path : `/${path}`;
  return clean.startsWith('/api/') ? clean.slice(4) : clean === '/api' ? '/' : clean;
}

function buildUrl(path) {
  return `${API_BASE}${normalizePath(path)}`;
}

function captureCsrfFromResponse(response) {
  const headerToken = response?.headers?.get?.('x-csrf-token');
  if (headerToken && headerToken.trim()) {
    csrfToken = headerToken.trim();
  }
}

function getCsrfToken() {
  if (csrfToken) return csrfToken;
  return '';
}

async function primeCsrfToken() {
  if (csrfPrimePromise) return csrfPrimePromise;
  csrfPrimePromise = (async () => {
    try {
      const res = await fetch(buildUrl('/csrf-token'), {
        method: 'GET',
        credentials: 'include',
      });
      if (res.ok) {
        const data = await res.json();
        if (data.token) {
          csrfToken = data.token;
        }
      }
    } catch {
      // Network error will surface on the actual request
    } finally {
      csrfPrimePromise = null;
    }
    return getCsrfToken();
  })();
  return csrfPrimePromise;
}

async function refreshSessionOnce() {
  if (refreshPromise) return refreshPromise;
  refreshPromise = (async () => {
    try {
      let token = getCsrfToken();
      if (!token) {
        token = await primeCsrfToken();
      }
      const headers = { 'Content-Type': 'application/json' };
      if (token) headers['x-csrf-token'] = token;

      const res = await fetch(buildUrl('/auth/refresh'), {
        method: 'POST',
        credentials: 'include',
        headers,
      });
      captureCsrfFromResponse(res);

      if (!res.ok) {
        if (res.status === 401) {
          clearSessionHint();
        }
        if (typeof window !== 'undefined') {
          window.dispatchEvent(new CustomEvent('zipi:auth-expired'));
        }
        return false;
      }
      return true;
    } catch {
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('zipi:auth-expired'));
      }
      return false;
    } finally {
      refreshPromise = null;
    }
  })();
  return refreshPromise;
}

async function parseJsonSafe(response) {
  try {
    return await response.json();
  } catch {
    return null;
  }
}

function buildApiError(response, data) {
  const category = response.status >= 500 ? 'Server error' : 'Request rejected';
  const message =
    typeof data?.error === 'string' && data.error.trim()
      ? data.error.trim()
      : `Request failed with status ${response.status}.`;
  const err = new Error(message);
  err.category = category;
  err.status = response.status;
  err.code = data?.code || null;
  err.fields = data?.fields || null;
  return err;
}

export async function requestWithCsrf(path, options = {}, internal = { retriedAuth: false, retriedCsrf: false }) {
  const normalizedPath = normalizePath(path);
  const method = (options.method || 'GET').toUpperCase();
  const needsCsrf = STATE_CHANGING_METHODS.has(method);

  if (needsCsrf && !getCsrfToken()) {
    await primeCsrfToken();
  }

  const headers = {
    'Content-Type': 'application/json',
    ...(options.headers || {}),
  };

  if (needsCsrf) {
    const token = getCsrfToken();
    if (!token) {
      throw new Error('CSRF token unavailable; fetch failed');
    }
    headers['x-csrf-token'] = token;
    if (import.meta.env.DEV) {
      console.debug('[CSRF]', { method, path: normalizedPath, tokenPresent: true });
    }
  }

  const response = await fetch(buildUrl(normalizedPath), {
    ...options,
    method,
    headers,
    credentials: 'include',
  });
  captureCsrfFromResponse(response);

  const data = await parseJsonSafe(response);

  // Retry once on 403 CSRF mismatch after re-priming token
  if (
    response.status === 403 &&
    needsCsrf &&
    !internal.retriedCsrf &&
    typeof data?.error === 'string' &&
    data.error.toLowerCase().includes('csrf')
  ) {
    csrfToken = '';
    await primeCsrfToken();
    return requestWithCsrf(normalizedPath, options, { ...internal, retriedCsrf: true });
  }

  // A 401 from me/refresh means the hinted session is gone; drop the hint.
  if (response.status === 401 && normalizedPath === '/auth/refresh') {
    clearSessionHint();
  }
  if (
    response.status === 401 &&
    normalizedPath === '/auth/me' &&
    (internal.retriedAuth || NO_REFRESH_PATHS.has(normalizedPath))
  ) {
    clearSessionHint();
  }

  // On 401, attempt POST /api/auth/refresh once and retry the original request once
  if (response.status === 401 && !internal.retriedAuth && !NO_REFRESH_PATHS.has(normalizedPath)) {
    const refreshed = await refreshSessionOnce();
    if (refreshed) {
      return requestWithCsrf(normalizedPath, options, { ...internal, retriedAuth: true });
    }
    if (normalizedPath === '/auth/me') {
      clearSessionHint();
    }
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('zipi:auth-expired'));
    }
  }

  if (!response.ok) {
    throw buildApiError(response, data);
  }

  return data;
}

export function submitInquiry(payload) {
  return requestWithCsrf('/inquiries', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function submitOrder(payload) {
  return requestWithCsrf('/orders', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function submitAuthRegister(payload) {
  return requestWithCsrf('/auth/register', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function submitAuthVerifyEmail(payload) {
  return requestWithCsrf('/auth/verify-email', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function submitAuthVerifyLink(payload) {
  return requestWithCsrf('/auth/verify-link', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function submitAuthResendCode(payload) {
  return requestWithCsrf('/auth/resend-code', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function submitAuthLogin(payload) {
  return requestWithCsrf('/auth/login', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function submitAuthLogout() {
  return requestWithCsrf('/auth/logout', {
    method: 'POST',
  });
}

export function submitAuthForgotPassword(payload) {
  return requestWithCsrf('/auth/forgot-password', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function submitAuthResetPassword(payload) {
  return requestWithCsrf('/auth/reset-password', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function submitAuthChangePassword(payload) {
  return requestWithCsrf('/auth/change-password', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function fetchAuthMe() {
  return requestWithCsrf('/auth/me', {
    method: 'GET',
  });
}

export function fetchAuthRefresh() {
  return requestWithCsrf('/auth/refresh', {
    method: 'POST',
  });
}

export function fetchAdminInquiries(adminKey, params = {}) {
  const query = new URLSearchParams();
  if (params.status && params.status !== 'all') query.set('status', params.status);
  if (params.type && params.type !== 'all') query.set('type', params.type);
  if (params.q && params.q.trim()) query.set('q', params.q.trim());
  if (params.page) query.set('page', String(params.page));
  if (params.limit) query.set('limit', String(params.limit));

  const qs = query.toString();
  const headers = adminKey ? { 'x-admin-key': adminKey } : {};
  return requestWithCsrf(`/admin/inquiries${qs ? `?${qs}` : ''}`, {
    method: 'GET',
    headers,
  });
}

export function updateAdminInquiry(adminKey, ref, body) {
  const headers = adminKey ? { 'x-admin-key': adminKey } : {};
  return requestWithCsrf(`/admin/inquiries/${encodeURIComponent(ref)}`, {
    method: 'PATCH',
    headers,
    body: JSON.stringify(body),
  });
}

export function fetchAdminOrders(adminKey, params = {}) {
  const query = new URLSearchParams();
  if (params.status && params.status !== 'all') query.set('status', params.status);
  if (params.q && params.q.trim()) query.set('q', params.q.trim());
  if (params.page) query.set('page', String(params.page));
  if (params.limit) query.set('limit', String(params.limit));

  const qs = query.toString();
  const headers = adminKey ? { 'x-admin-key': adminKey } : {};
  return requestWithCsrf(`/admin/orders${qs ? `?${qs}` : ''}`, {
    method: 'GET',
    headers,
  });
}

export function updateAdminOrder(adminKey, ref, body) {
  const headers = adminKey ? { 'x-admin-key': adminKey } : {};
  return requestWithCsrf(`/admin/orders/${encodeURIComponent(ref)}`, {
    method: 'PATCH',
    headers,
    body: JSON.stringify(body),
  });
}

export function submitAuthResendLink(payload) {
  return requestWithCsrf('/auth/resend-link', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}
