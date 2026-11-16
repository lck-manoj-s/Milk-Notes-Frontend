const API_BASE_URL = import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:8080';

async function post(path, body, token) {
  let response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify(body),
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
      ?? (response.status === 401 ? 'Invalid credentials.' : `Request failed (HTTP ${response.status}).`);
    const error = new Error(message);
    error.status = response.status;
    throw error;
  }
  return data;
}

export const api = {
  login: (body) => post('/api/auth/login', body),
  setup: (body) => post('/api/auth/setup', body),
  createMilkman: (body, token) => post('/api/admin/milkmen', body, token),
  health: async () => {
    const response = await fetch(`${API_BASE_URL}/actuator/health`);
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return response.json();
  },
};
