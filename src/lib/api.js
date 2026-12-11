async function requestJson(path, options = {}) {
  let response;
  try {
    response = await fetch(path, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        ...(options.headers || {}),
      },
    });
  } catch {
    const error = new Error('Network error: unable to reach the mission control server. Check your connection and try again.');
    error.name = 'NetworkError';
    throw error;
  }

  let data = null;
  try {
    data = await response.json();
  } catch {
    data = null;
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
  return requestJson('/api/inquiries', {
    method: 'POST',
    body: JSON.stringify(payload),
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
  return requestJson(`/api/admin/inquiries${qs ? `?${qs}` : ''}`, {
    method: 'GET',
    headers: {
      'x-admin-key': adminKey,
    },
  });
}

export function updateAdminInquiry(adminKey, ref, body) {
  return requestJson(`/api/admin/inquiries/${encodeURIComponent(ref)}`, {
    method: 'PATCH',
    headers: {
      'x-admin-key': adminKey,
    },
    body: JSON.stringify(body),
  });
}

export function submitOrder(payload) {
  return requestJson('/api/orders', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function fetchAdminOrders(adminKey, params = {}) {
  const query = new URLSearchParams();
  if (params.status && params.status !== 'all') query.set('status', params.status);
  if (params.q && params.q.trim()) query.set('q', params.q.trim());
  if (params.page) query.set('page', String(params.page));
  if (params.limit) query.set('limit', String(params.limit));

  const qs = query.toString();
  return requestJson(`/api/admin/orders${qs ? `?${qs}` : ''}`, {
    method: 'GET',
    headers: {
      'x-admin-key': adminKey,
    },
  });
}

export function updateAdminOrder(adminKey, ref, body) {
  return requestJson(`/api/admin/orders/${encodeURIComponent(ref)}`, {
    method: 'PATCH',
    headers: {
      'x-admin-key': adminKey,
    },
    body: JSON.stringify(body),
  });
}


