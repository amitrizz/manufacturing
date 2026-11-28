const STORAGE_URL_KEY = 'mfg_web_api_url';
const STORAGE_TOKEN_KEY = 'mfg_web_token';
const STORAGE_COMPANY_KEY = 'mfg_web_company_id';

const isLocalVite =
  typeof window !== 'undefined' &&
  (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1') &&
  window.location.port === '5173';

export const PRESET_API_URLS = [
  { label: 'Production Cloud (Via Local Proxy — No CORS)', url: '/api/v1' },
  { label: 'Production Cloud Direct (Render)', url: 'https://manufacturing-i0lp.onrender.com/api/v1' },
  { label: 'Local Backend (Port 5000)', url: 'http://localhost:5000/api/v1' },
];

export const DEFAULT_API_URL = (
  import.meta.env.VITE_API_URL ||
  (isLocalVite ? '/api/v1' : 'https://manufacturing-i0lp.onrender.com/api/v1')
).replace(/\/+$/, '');

export function getApiBaseUrl(): string {
  const saved = localStorage.getItem(STORAGE_URL_KEY);
  if (isLocalVite && saved === 'https://manufacturing-i0lp.onrender.com/api/v1') {
    return '/api/v1';
  }
  return (saved || DEFAULT_API_URL).replace(/\/+$/, '');
}

export function setApiBaseUrl(url: string): void {
  localStorage.setItem(STORAGE_URL_KEY, url.trim().replace(/\/+$/, ''));
}

export function getStoredToken(): string | null {
  return localStorage.getItem(STORAGE_TOKEN_KEY);
}

export function setStoredToken(token: string | null): void {
  if (token) localStorage.setItem(STORAGE_TOKEN_KEY, token);
  else localStorage.removeItem(STORAGE_TOKEN_KEY);
}

export function getStoredCompanyId(): string | null {
  return localStorage.getItem(STORAGE_COMPANY_KEY);
}

export function setStoredCompanyId(companyId: string | null): void {
  if (companyId) localStorage.setItem(STORAGE_COMPANY_KEY, companyId);
  else localStorage.removeItem(STORAGE_COMPANY_KEY);
}

export class ApiError extends Error {
  status: number;
  details?: unknown;
  constructor(message: string, status = 500, details?: unknown) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

async function request<T = any>(
  path: string,
  options: RequestInit & { query?: Record<string, string | number | undefined> } = {}
): Promise<T> {
  const base = getApiBaseUrl();
  let url = `${base}${path.startsWith('/') ? path : `/${path}`}`;

  if (options.query) {
    const params = new URLSearchParams();
    Object.entries(options.query).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') {
        params.set(k, String(v));
      }
    });
    const qs = params.toString();
    if (qs) url += `?${qs}`;
  }

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    Accept: 'application/json',
    ...(options.headers as Record<string, string> | undefined),
  };

  const token = getStoredToken();
  if (token) headers['Authorization'] = `Bearer ${token}`;

  const companyId = getStoredCompanyId();
  if (companyId) headers['x-company-id'] = companyId;

  const res = await fetch(url, { ...options, headers });
  const text = await res.text();
  let data: any = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = text;
  }

  if (!res.ok) {
    const msg =
      (data && typeof data === 'object' && (data.error || data.message)) ||
      (typeof data === 'string' && data) ||
      `HTTP ${res.status}`;
    throw new ApiError(msg, res.status, data);
  }
  return data as T;
}

export const api = {
  // Health
  getHealth: () => request<{ status: string; mongo?: string; timestamp?: number }>('/health'),

  // Companies & Auth
  listCompanies: async () => {
    const res = await request<any>('/companies');
    return Array.isArray(res) ? res : res?.data || [];
  },
  getCompany: (id: string) => request<any>(`/companies/${encodeURIComponent(id)}`),
  createCompany: (payload: Record<string, unknown>) =>
    request<any>('/companies', { method: 'POST', body: JSON.stringify(payload) }),
  verifyAdmin: (emailOrCode: string, password: string) =>
    request<any>('/companies/verify-admin', {
      method: 'POST',
      body: JSON.stringify({ emailOrCode, password }),
    }),

  // Subscription & Cashfree Payments
  getSubscriptionStatus: (companyId?: string) =>
    request<any>('/subscription/status', {
      query: { companyId: companyId || getStoredCompanyId() || undefined },
    }),
  renewSubscription: (plan = 'PRO_ANNUAL', companyId?: string) =>
    request<any>('/subscription/renew', {
      method: 'POST',
      body: JSON.stringify({ companyId: companyId || getStoredCompanyId(), plan }),
    }),
  createCashfreeOrder: (plan: string, amount?: number, companyId?: string) =>
    request<any>('/payments/cashfree/create-order', {
      method: 'POST',
      body: JSON.stringify({
        companyId: companyId || getStoredCompanyId(),
        plan,
        ...(amount !== undefined ? { amount } : {}),
      }),
    }),
  verifyCashfreePayment: (orderId: string, plan: string, stubMode = false, companyId?: string) =>
    request<any>('/payments/cashfree/verify', {
      method: 'POST',
      body: JSON.stringify({
        orderId,
        companyId: companyId || getStoredCompanyId(),
        plan,
        stubMode,
      }),
    }),

  // Dashboard
  getDashboardStats: (start?: number, end?: number) =>
    request<any>('/dashboard/stats', { query: { start, end } }),

  // Machines
  listMachines: async (params?: { status?: string; search?: string; limit?: number }) => {
    const res = await request<any>('/machines', {
      query: { limit: params?.limit ?? 100, status: params?.status, search: params?.search },
    });
    return Array.isArray(res) ? res : res?.data || [];
  },
  updateMachineStatus: (id: string, status: string, reason?: string) =>
    request<any>(`/machines/${encodeURIComponent(id)}/status`, {
      method: 'POST',
      body: JSON.stringify({ status, reason }),
    }),

  // Production
  listProductionOrders: async (params?: { status?: string; limit?: number }) => {
    const res = await request<any>('/production-orders', {
      query: { limit: params?.limit ?? 100, status: params?.status },
    });
    return Array.isArray(res) ? res : res?.data || [];
  },
  startProductionOrder: (id: string) =>
    request<any>(`/production-orders/${encodeURIComponent(id)}/start`, { method: 'POST' }),

  // Purchase & GRN
  listGrnReceipts: async () => {
    const res = await request<any>('/purchase/grn-receipts');
    return Array.isArray(res) ? res : res?.data || [];
  },
  receiveGrn: (payload: Record<string, unknown>) =>
    request<any>('/purchase/receive-grn', { method: 'POST', body: JSON.stringify(payload) }),
  deleteGrn: (id: string) =>
    request<any>(`/purchase/delete-grn/${encodeURIComponent(id)}`, { method: 'DELETE' }),

  // Generic Collections CRUD (matches Flutter ApiService.getCollection / createCollectionItem / etc.)
  getCollection: async <T = any>(
    name: string,
    params?: { limit?: number; skip?: number; sort?: string; order?: 'asc' | 'desc'; [k: string]: any }
  ): Promise<T[]> => {
    const res = await request<any>(`/collections/${encodeURIComponent(name)}`, {
      query: { limit: 200, sort: 'created_at', order: 'desc', ...params },
    });
    return Array.isArray(res) ? res : res?.data || [];
  },
  getCollectionItem: <T = any>(name: string, id: string) =>
    request<T>(`/collections/${encodeURIComponent(name)}/${encodeURIComponent(id)}`),
  createCollectionItem: <T = any>(name: string, data: Record<string, unknown>) =>
    request<T>(`/collections/${encodeURIComponent(name)}`, {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  updateCollectionItem: <T = any>(name: string, id: string, data: Record<string, unknown>) =>
    request<T>(`/collections/${encodeURIComponent(name)}/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    }),
  deleteCollectionItem: (name: string, id: string) =>
    request<any>(`/collections/${encodeURIComponent(name)}/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),

  // Units & Database Admin
  listUnits: async () => {
    const res = await request<any>('/units', { query: { limit: 100 } });
    return Array.isArray(res) ? res : res?.data || [];
  },
  getAllDatabase: () => request<any>('/database/all'),
  resetDemoData: () => request<any>('/database/reset', { method: 'POST', body: JSON.stringify({ confirm: true }) }),
  clearAllData: () => request<any>('/database/clear', { method: 'POST', body: JSON.stringify({ confirm: true }) }),
};

export function itemId(item: { id?: string; _id?: string }): string {
  return String(item.id || item._id || '');
}

export function uid(prefix = 'id'): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

