const API_BASE = import.meta.env.VITE_API_URL || '/api';

function getCsrfToken() {
  const match = document.cookie.match(/csrf_token=([^;]+)/);
  return match ? match[1] : '';
}

async function requestWithCsrf(path, options = {}) {
  const method = options.method?.toUpperCase() || 'GET';
  const needsCsrf = ['POST', 'PATCH', 'PUT', 'DELETE'].includes(method);

  const headers = {
    'Content-Type': 'application/json',
    ...(options.headers || {}),
  };

  if (needsCsrf) {
    const csrfToken = getCsrfToken();
    if (csrfToken) headers['x-csrf-token'] = csrfToken;
  }

  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
    credentials: 'include',
  });

  let data = null;
  try {
    data = await response.json();
  } catch {
    data = null;
  }

  if (response.status === 401 && method !== 'POST' || method === 'POST' && !path.includes('/auth/')) {
    // Try to refresh the session once
    const refreshResponse = await fetch(`${API_BASE}/auth/refresh`, {
      method: 'POST',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        'x-csrf-token': getCsrfToken(),
      },
    });

    if (refreshResponse.ok) {
      // Retry the original request
      const retryResponse = await fetch(`${API_BASE}${path}`, {
        ...options,
        headers,
        credentials: 'include',
      });

      let retryData = null;
      try {
        retryData = await retryResponse.json();
      } catch {
        retryData = null;
      }

      if (!retryResponse.ok) {
        const category = retryResponse.status >= 500 ? 'Server error' : 'Request rejected';
        const message = typeof retryData?.error === 'string' && retryData.error.trim()
          ? retryData.error
          : `Request failed with status ${retryResponse.status}.`;
        const err = new Error(`${category} (${retryResponse.status}): ${message}`);
        err.status = retryResponse.status;
        err.fields = retryData?.fields || null;
        throw err;
      }

      return retryData;
    }
  }

  try {
    const responseData = await response.json();
    data = responseData;
  } catch {
    // data remains null
  }

  if (!response.ok) {
    const category = response.status >= 500 ? 'Server error' : 'Request rejected';
    const message = typeof data?.error === 'string' && data.error.trim()
      ? data.error
      : `Request failed with status ${response.status}.`;
    const err = new Error(`${category} (${response.status}): ${message}`);
    err.status = response.status;
    err.fields = data?.fields || null;
    throw err;
  }

  return data;
}

export function submitInquiry(payload) {
  return requestWithCsrf('/api/inquiries', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function submitOrder(payload) {
  return requestWithCsrf('/api/orders', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function submitAuthRegister(payload) {
  return requestWithCsrf('/api/auth/register', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function submitAuthVerifyEmail(payload) {
  return requestWithCsrf('/api/auth/verify-email', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function submitAuthResendCode(payload) {
  return requestWithCsrf('/api/auth/resend-code', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function submitAuthLogin(payload) {
  return requestWithCsrf('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function submitAuthLogout() {
  return requestWithCsrf('/api/auth/logout', {
    method: 'POST',
  });
}

export function submitAuthForgotPassword(payload) {
  return requestWithCsrf('/api/auth/forgot-password', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function submitAuthResetPassword(payload) {
  return requestWithCsrf('/api/auth/reset-password', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function submitAuthChangePassword(payload) {
  return requestWithCsrf('/api/auth/change-password', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function fetchAuthMe() {
  return requestWithCsrf('/api/auth/me', {
    method: 'GET',
  });
}

export function fetchAuthRefresh() {
  return requestWithCsrf('/api/auth/refresh', {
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
  return requestWithCsrf(`/api/admin/inquiries${qs ? `?${qs}` : ''}`, {
    method: 'GET',
    headers: {
      'x-admin-key': adminKey,
    },
  });
}

export function updateAdminInquiry(adminKey, ref, body) {
  return requestWithCsrf(`/api/admin/inquiries/${encodeURIComponent(ref)}`, {
    method: 'PATCH',
    headers: {
      'x-admin-key': adminKey,
    },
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
  return requestWithCsrf(`/api/admin/orders${qs ? `?${qs}` : ''}`, {
    method: 'GET',
    headers: {
      'x-admin-key': adminKey,
    },
  });
}

export function updateAdminOrder(adminKey, ref, body) {
  return requestWithCsrf(`/api/admin/orders/${encodeURIComponent(ref)}`, {
    method: 'PATCH',
    headers: {
      'x-admin-key': adminKey,
    },
    body: JSON.stringify(body),
  });
}

export function submitEnquiryVerification(payload) {
  return requestWithCsrf('/api/auth/verify-email', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function submitEnquiryResendCode(payload) {
  return requestWithCsrf('/api/auth/resend-code', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}