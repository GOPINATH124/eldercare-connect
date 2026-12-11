const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

// Thin fetch wrapper matching backend { success, message, data } format
export async function apiRequest(path, options = {}) {
  const token = localStorage.getItem('token');
  const headers = {
    'Content-Type': 'application/json',
    ...(options.headers || {}),
  };

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

  const payload = await response.json().catch(() => ({
    success: false,
    message: 'Unable to read server response. Try again.',
    data: null,
  }));

  if (!response.ok || !payload.success) {
    const err = new Error(payload.message || 'Request failed');
    err.status = response.status;
    err.data = payload.data;
    throw err;
  }

  return payload;
}
