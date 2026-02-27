import { getAdminAccessToken, handleUnauthorizedRedirect } from './adminAuth';

export type UserRole = 'user' | 'admin' | 'manager';
export type UserStatus = 'active' | 'blocked' | 'deleted';

export interface AdminUserItem {
  id: string;
  email: string;
  role: UserRole;
  status: UserStatus;
  last_login_at: string | null;
  created_at: string;
}

export interface AdminUsersListResponse {
  ok: boolean;
  results: AdminUserItem[];
  total_count: number;
  page: number;
  page_size: number;
  total_pages: number;
}

const getApiBaseUrl = () => {
  const configured = import.meta.env.VITE_API_BASE_URL as string | undefined;
  return configured ? configured.replace(/\/$/, '') : '';
};

async function requestJson<T>(path: string, init?: RequestInit): Promise<T> {
  const accessToken = getAdminAccessToken();
  const response = await fetch(`${getApiBaseUrl()}${path}`, {
    headers: {
      'Content-Type': 'application/json',
      ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
      ...(init?.headers ?? {}),
    },
    ...init,
  });

  if (!response.ok) {
    if (response.status === 401) {
      handleUnauthorizedRedirect();
    }
    let details = 'Request failed';
    try {
      const payload = await response.json();
      details = payload?.detail ?? JSON.stringify(payload);
    } catch {
      details = response.statusText || details;
    }
    throw new Error(details);
  }

  if (response.status === 204) {
    return undefined as T;
  }
  return response.json() as Promise<T>;
}

export async function listAdminUsers(params?: {
  q?: string;
  role?: UserRole | 'all';
  status?: UserStatus | 'all';
  page?: number;
  page_size?: number;
}): Promise<AdminUsersListResponse> {
  const query = new URLSearchParams();
  if (params?.q) query.set('q', params.q);
  if (params?.role && params.role !== 'all') query.set('role', params.role);
  if (params?.status && params.status !== 'all') query.set('status', params.status);
  if (params?.page) query.set('page', String(params.page));
  if (params?.page_size) query.set('page_size', String(params.page_size));

  const suffix = query.toString() ? `?${query.toString()}` : '';
  const payload = await requestJson<any>(`/api/v1/admin/users/${suffix}`);

  // Backward/stub compatible: if backend still returns stub payload, fail with a clear message.
  if (!payload?.results || !Array.isArray(payload.results)) {
    throw new Error('Users API is not returning a user list yet (backend not implemented).');
  }

  return payload as AdminUsersListResponse;
}

export async function updateAdminUserRole(userId: string, role: UserRole): Promise<void> {
  await requestJson(`/api/v1/admin/users/${userId}/role/`, {
    method: 'PATCH',
    body: JSON.stringify({ role }),
  });
}

export async function activateAdminUser(userId: string): Promise<void> {
  await requestJson(`/api/v1/admin/users/${userId}/activate/`, { method: 'POST' });
}

export async function deactivateAdminUser(userId: string): Promise<void> {
  await requestJson(`/api/v1/admin/users/${userId}/deactivate/`, { method: 'POST' });
}
