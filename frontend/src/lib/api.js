const API_BASE = import.meta.env.VITE_API_BASE_URL || '/api';

export function resolveMediaUrl(url) {
  if (!url) return '';
  if (/^(https?:|data:|blob:)/i.test(url)) return url;
  const origin = API_BASE.startsWith('http') ? API_BASE.replace(/\/api\/?$/, '') : '';
  return `${origin}${url.startsWith('/') ? url : `/${url}`}`;
}

export function getToken(role) {
  const key =
    role === 'admin'
      ? 'inmy_admin_token'
      : role === 'inmy_staff'
        ? 'inmy_staff_token'
        : role === 'inmy_manager'
          ? 'inmy_manager_token'
          : 'inmy_partner_token';
  return localStorage.getItem(key);
}

export function setToken(role, token) {
  const key =
    role === 'admin'
      ? 'inmy_admin_token'
      : role === 'inmy_staff'
        ? 'inmy_staff_token'
        : role === 'inmy_manager'
          ? 'inmy_manager_token'
          : 'inmy_partner_token';
  if (token) {
    localStorage.setItem(key, token);
  } else {
    localStorage.removeItem(key);
  }
}

export async function apiRequest(path, { method = 'GET', body, role = 'partner', isFormData = false } = {}) {
  const headers = {};
  const token = getToken(role);
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  if (!isFormData && body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }

  const res = await fetch(`${API_BASE}${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : isFormData ? body : JSON.stringify(body),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const fallback =
      res.status === 500 && !data.message
        ? 'Backend server is not reachable on port 5000. Start it with: npm run dev:backend'
        : `Request failed (${res.status})`;
    const err = new Error(data.message || fallback);
    err.status = res.status;
    throw err;
  }
  return data;
}
