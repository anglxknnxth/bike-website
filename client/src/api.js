const TOKEN_KEY = 'padyak_admin_token';
const CUSTOMER_TOKEN_KEY = 'padyak_customer_token';

const store = (key) => (t) => (t ? localStorage.setItem(key, t) : localStorage.removeItem(key));
export const getToken = () => localStorage.getItem(TOKEN_KEY);
export const setToken = store(TOKEN_KEY);
export const getCustomerToken = () => localStorage.getItem(CUSTOMER_TOKEN_KEY);
export const setCustomerToken = store(CUSTOMER_TOKEN_KEY);

// Shopper endpoints use the customer session; everything else uses the admin session.
const isCustomerUrl = (url) => url.startsWith('/api/account') || url.startsWith('/api/checkout');

async function request(method, url, body) {
  const headers = {};
  const customer = isCustomerUrl(url);
  const token = customer ? getCustomerToken() : getToken();
  if (token) headers.Authorization = `Bearer ${token}`;
  let payload;
  if (body !== undefined) {
    if (body instanceof FormData) payload = body;
    else {
      headers['Content-Type'] = 'application/json';
      payload = JSON.stringify(body);
    }
  }
  let res;
  try {
    res = await fetch(url, { method, headers, body: payload });
  } catch {
    throw new Error('Cannot reach the server. Is it running?');
  }
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    if (res.status === 401 && token) window.dispatchEvent(new Event(customer ? 'customer:expired' : 'auth:expired'));
    const err = new Error(data?.error || `Request failed (${res.status})`);
    err.status = res.status;
    throw err;
  }
  return data;
}

export const api = {
  get: (url) => request('GET', url),
  post: (url, body) => request('POST', url, body ?? {}),
  put: (url, body) => request('PUT', url, body),
  patch: (url, body) => request('PATCH', url, body),
  del: (url) => request('DELETE', url),
};

export function uploadImages(files, folder) {
  const fd = new FormData();
  for (const f of files) fd.append('images', f);
  return api.post(`/api/media/upload?folder=${encodeURIComponent(folder)}`, fd);
}

export function formatPrice(n, currency = 'PHP') {
  const value = Number(n) || 0;
  return new Intl.NumberFormat('en-PH', {
    style: 'currency',
    currency,
    minimumFractionDigits: value % 1 ? 2 : 0,
    maximumFractionDigits: 2,
  }).format(value);
}

export function formatDate(iso, withTime = true) {
  if (!iso) return '';
  return new Date(iso).toLocaleString('en-PH', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    ...(withTime ? { hour: 'numeric', minute: '2-digit' } : {}),
  });
}

export const qs = (params) => {
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== null && v !== '') sp.set(k, v);
  const s = sp.toString();
  return s ? `?${s}` : '';
};

/** Downloads a file from an admin endpoint (sends the admin token, saves via a blob link). */
export async function downloadFile(url, fallbackName = 'download.csv') {
  const res = await fetch(url, { headers: getToken() ? { Authorization: `Bearer ${getToken()}` } : {} });
  if (!res.ok) {
    const data = await res.json().catch(() => null);
    throw new Error(data?.error || `Download failed (${res.status})`);
  }
  const name = /filename="([^"]+)"/.exec(res.headers.get('Content-Disposition') || '')?.[1] || fallbackName;
  const blob = await res.blob();
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = name;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}
