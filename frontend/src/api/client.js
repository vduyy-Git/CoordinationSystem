const API_BASE_KEY = 'coord.api.baseUrl';
const TOKEN_KEY = 'coord.accessToken';
const USER_KEY = 'coord.currentUser';

export function getApiBaseUrl() {
  try {
    const custom = localStorage.getItem(API_BASE_KEY);
    if (custom && custom.includes(':8080')) {
      const migrated = custom.replace(':8080', ':8088');
      localStorage.setItem(API_BASE_KEY, migrated);
      return migrated.replace(/\/+$/, '');
    }
    return (custom || 'http://localhost:8088/api').replace(/\/+$/, '');
  } catch {
    return 'http://localhost:8088/api';
  }
}

export function getStoredToken() {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function getStoredUser() {
  try {
    return JSON.parse(localStorage.getItem(USER_KEY) || 'null');
  } catch {
    return null;
  }
}

export function setSession(auth) {
  const token = auth && (auth.token || auth.accessToken);
  if (!token) throw new Error('Máy chủ đăng nhập không trả về token.');
  localStorage.setItem(TOKEN_KEY, token);
  localStorage.setItem(USER_KEY, JSON.stringify(auth));
}

export function clearSession() {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
}

export function normalizeRoles(auth) {
  const raw = auth?.roles || [];
  return raw.map((r) => String(r?.roleName || r).replace(/^ROLE_/, '').toUpperCase());
}

/**
 * Role inheritance matching use_case_3_vai_tro.drawio & phan_quyen_3_vai_tro.drawio:
 * ADMIN inherits COORDINATOR + USER; COORDINATOR inherits USER.
 */
export function hasEffectiveRole(auth, requiredRole) {
  const roles = normalizeRoles(auth);
  const target = String(requiredRole).toUpperCase();
  if (roles.includes('ADMIN')) return true;
  if (roles.includes('COORDINATOR')) return target === 'COORDINATOR' || target === 'USER';
  return roles.includes(target);
}

async function request(path, options = {}) {
  const headers = new Headers(options.headers || {});
  if (options.body && !(options.body instanceof FormData)) {
    headers.set('Content-Type', 'application/json');
  }
  const token = getStoredToken();
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  let response;
  const base = getApiBaseUrl();
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  try {
    response = await fetch(`${base}${normalizedPath}`, { ...options, headers });
  } catch {
    throw new Error(`Không thể kết nối tới Backend Spring Boot (${base}). Vui lòng kiểm tra server đang chạy.`);
  }

  const contentType = response.headers.get('content-type') || '';
  const payload = contentType.includes('application/json')
    ? await response.json()
    : await response.text();

  if (!response.ok || (payload && payload.success === false)) {
    const details = Array.isArray(payload?.details) && payload.details.length
      ? ` (${payload.details.join('; ')})`
      : '';
    const message = (payload && payload.message ? payload.message : `Lỗi API (${response.status})`) + details;
    if (response.status === 401 && !normalizedPath.startsWith('/auth/login')) {
      clearSession();
    }
    throw new Error(message);
  }

  return payload && Object.prototype.hasOwnProperty.call(payload, 'data') ? payload.data : payload;
}

export const apiClient = {
  request,
  get: (path) => request(path),
  post: (path, body) => request(path, { method: 'POST', body: JSON.stringify(body ?? {}) }),
  put: (path, body) => request(path, { method: 'PUT', body: JSON.stringify(body ?? {}) }),
  del: (path) => request(path, { method: 'DELETE' }),
  async download(path, filename) {
    const headers = new Headers();
    const token = getStoredToken();
    if (token) headers.set('Authorization', `Bearer ${token}`);
    const base = getApiBaseUrl();
    const normalizedPath = path.startsWith('/') ? path : `/${path}`;
    const response = await fetch(`${base}${normalizedPath}`, { headers });
    if (!response.ok) throw new Error('Không thể tải tệp báo cáo.');
    const blob = await response.blob();
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(link.href);
  },
};
