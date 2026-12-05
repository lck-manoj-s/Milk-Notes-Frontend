const API_BASE_URL = import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:8080';

async function request(method, path, body, token) {
  let response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      method,
      headers: {
        ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
    });
  } catch {
    throw new Error('Cannot reach the backend. Check that the server is running.');
  }

  let data = null;
  try {
    data = await response.json();
  } catch {
    // Some endpoints return an empty body.
  }

  if (!response.ok) {
    const message = data?.message
      ?? (response.status === 400 ? 'Please check the details you entered.'
        : response.status === 401 ? 'Invalid credentials.'
          : `Request failed (HTTP ${response.status}).`);
    const error = new Error(message);
    error.status = response.status;
    error.data = data;
    throw error;
  }
  return data;
}

const post = (path, body, token) => request('POST', path, body, token);

const moneyPath = (type) => `/api/milkman/${type}`;

export const api = {
  login: (body) => post('/api/auth/login', body),
  setup: (body) => post('/api/auth/setup', body),
  resetPassword: (body) => post('/api/auth/reset-password', body),
  changePassword: (body, token) => post('/api/auth/change-password', body, token),

  requestPasswordReset: (milkmanId, note, token) =>
    post(`/api/admin/milkmen/${milkmanId}/password-reset`, { note: note || null }, token),
  requestAdminPasswordReset: (adminId, note, token) =>
    post(`/api/admin/admins/${adminId}/password-reset`, { note: note || null }, token),
  requestMemberPasswordReset: (type, memberId, note, token) =>
    post(`/api/milkman/${type}/${memberId}/password-reset`, { note: note || null }, token),
  createMilkman: (body, token) => post('/api/admin/milkmen', body, token),
  setMilkmanFeatureKey: (milkmanId, featureKey, token) =>
    request('PUT', `/api/admin/milkmen/${milkmanId}/feature-key`, { featureKey }, token),
  regenerateSetupCode: (milkmanId, token) => post(`/api/admin/milkmen/${milkmanId}/setup-code`, {}, token),

  listAllMembers: (type, token) =>
    request('GET', `${moneyPath(type)}?page=0&size=1000&activeFilter=ALL`, undefined, token),
  listMembers: (type, { page = 0, size = 15, search = '', activeFilter = 'ACTIVE' } = {}, token) => {
    const params = new URLSearchParams({ page, size, activeFilter });
    if (search) params.set('search', search);
    return request('GET', `${moneyPath(type)}?${params}`, undefined, token);
  },
  me: (token) => request('GET', '/api/milkman/me', undefined, token),
  listMembersSummary: (type, { page = 0, size = 15, sort = 'name', order = 'asc', search = '', month = '' } = {}, token) => {
    const params = new URLSearchParams({ page, size, sort, order });
    if (search) params.set('search', search);
    if (month) params.set('month', month);
    return request('GET', `/api/milkman/members/summary?type=${type}&${params}`, undefined, token);
  },
  membersSummaryTotals: (type, search, month, token) => {
    const params = new URLSearchParams();
    if (search) params.set('search', search);
    if (month) params.set('month', month);
    return request('GET', `/api/milkman/members/summary/totals?type=${type}&${params}`, undefined, token);
  },
  createMember: (type, body, token) => post(moneyPath(type), body, token),
  updateMember: (type, id, body, token) => request('PUT', `${moneyPath(type)}/${id}`, body, token),
  regenerateMemberSetupCode: (type, memberId, token) => post(`${moneyPath(type)}/${memberId}/setup-code`, {}, token),

  listRates: ({ tab = 'active', page = 0, size = 15 } = {}, token) =>
    request('GET', `/api/milkman/rates?tab=${tab}&page=${page}&size=${size}`, undefined, token),
  createRate: (body, token) => post('/api/milkman/rates', body, token),
  importRates: (rows, token) => post('/api/milkman/rates/import', { rows }, token),
  replaceRate: (id, body, token) => post(`/api/milkman/rates/${id}/replace`, body, token),
  endRate: (id, effectiveTo, token) => request('PUT', `/api/milkman/rates/${id}/end`, { effectiveTo }, token),

  listEntries: (kind, { date, page = 0, size = 15, search = '' } = {}, token) => {
    const params = new URLSearchParams({ date, page, size });
    if (search) params.set('search', search);
    return request('GET', `/api/milkman/records/${kind}?${params}`, undefined, token);
  },
  searchEntries: (kind, { memberId, from, to }, token) => {
    const params = new URLSearchParams();
    if (memberId) params.set('memberId', memberId);
    if (from) params.set('from', from);
    if (to) params.set('to', to);
    return request('GET', `/api/milkman/${kind}?${params}`, undefined, token);
  },
  saveBatchEntries: (kind, body, token) => post(`/api/milkman/${kind}/batch`, body, token),
  dashboard: (token) => request('GET', '/api/milkman/dashboard', undefined, token),
  memberDashboard: (token) => request('GET', '/api/member/dashboard', undefined, token),
  listMilkmen: ({ page = 0, size = 15, activeFilter = 'ACTIVE' } = {}, token) =>
    request('GET', `/api/admin/milkmen?page=${page}&size=${size}&activeFilter=${activeFilter}`, undefined, token),
  setMilkmanActive: (milkmanId, active, token) =>
    request('PUT', `/api/admin/milkmen/${milkmanId}/active`, { active }, token),
  listAdmins: (token) => request('GET', '/api/admin/admins', undefined, token),
  memberEntrySummary: (kind, { date, page = 0, size = 15, search = '' } = {}, token) => {
    const params = new URLSearchParams({ date, page, size });
    if (search) params.set('search', search);
    return request('GET', `/api/milkman/${kind}/members/summary?${params}`, undefined, token);
  },
  createEntry: (kind, body, token) => post(`/api/milkman/${kind}`, body, token),
  importDeliveries: (rows, token) => post('/api/milkman/deliveries/import', { rows }, token),
  importCollections: (rows, token) => post('/api/milkman/collections/import', { rows }, token),

  listPayments: ({ date, from, to, direction, page = 0, size = 15 }, token) => {
    const params = new URLSearchParams({ page, size });
    if (date) params.set('date', date);
    if (from) params.set('from', from);
    if (to) params.set('to', to);
    if (direction) params.set('direction', direction);
    const query = params.size ? `?${params}` : '';
    return request('GET', `/api/milkman/payments${query}`, undefined, token);
  },
  createPayment: (body, token) => post('/api/milkman/payments', body, token),

  memberStatement: (type, memberId, from, to, token) =>
    request('GET', `/api/milkman/statements/${type}/${memberId}?from=${from}&to=${to}`, undefined, token),
  myStatement: (from, to, token) =>
    request('GET', `/api/member/statement?from=${from}&to=${to}`, undefined, token),

  getEntry: (kind, id, token) => request('GET', `/api/milkman/${kind}/${id}`, undefined, token),
  listMyEntries: (date, token) =>
    request('GET', `/api/member/entries${date ? `?date=${date}` : ''}`, undefined, token),
  getMyEntry: (id, token) => request('GET', `/api/member/entries/${id}`, undefined, token),
  listCorrections: ({ page = 0, size = 15, status = '', search = '' } = {}, token) => {
    const params = new URLSearchParams({ page, size });
    if (status) params.set('status', status);
    if (search) params.set('search', search);
    return request('GET', `/api/milkman/corrections?${params}`, undefined, token);
  },
  proposeCorrection: (body, token) => post('/api/milkman/corrections', body, token),
  proposeMemberCorrection: (body, token) => post('/api/member/corrections', body, token),
  myCorrections: (token) => request('GET', '/api/member/corrections', undefined, token),
  decideCorrection: (id, accept, token) =>
    request('PUT', `/api/member/corrections/${id}/decision`, { accept }, token),
  decideCorrectionAsMilkman: (id, accept, token) =>
    request('PUT', `/api/milkman/corrections/${id}/decision`, { accept }, token),

  health: async () => {
    const response = await fetch(`${API_BASE_URL}/actuator/health`);
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return response.json();
  },
};
