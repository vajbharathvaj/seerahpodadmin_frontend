import { clearAdminTokens, getAdminAccessToken, getAdminRefreshToken, setAdminTokens } from './adminAuth';

interface AuthUser {
  id: string;
  email: string;
  role: string;
  status: string;
}

interface LoginResponse {
  ok: boolean;
  access_token: string;
  refresh_token: string;
  access_expires_at: string;
  refresh_expires_at: string;
  user: AuthUser;
}

const getApiBaseUrl = () => {
  const configured = import.meta.env.VITE_API_BASE_URL as string | undefined;
  return configured ? configured.replace(/\/$/, '') : '';
};

async function requestJson<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${getApiBaseUrl()}${path}`, {
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers ?? {}),
    },
    ...init,
  });

  if (!response.ok) {
    let details = 'Request failed';
    try {
      const payload = await response.json();
      details = payload?.detail ?? JSON.stringify(payload);
    } catch {
      details = response.statusText || details;
    }
    throw new Error(details);
  }

  return response.json() as Promise<T>;
}

export async function adminLogin(email: string, password: string): Promise<AuthUser> {
  const payload = await requestJson<LoginResponse>('/api/v1/admin/auth/login/', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  });
  setAdminTokens(payload.access_token, payload.refresh_token);
  return payload.user;
}

export async function adminGoogleLogin(idToken: string): Promise<AuthUser> {
  const payload = await requestJson<LoginResponse>('/api/v1/admin/auth/google/', {
    method: 'POST',
    body: JSON.stringify({ id_token: idToken }),
  });
  setAdminTokens(payload.access_token, payload.refresh_token);
  return payload.user;
}

export async function adminLogout(): Promise<void> {
  const accessToken = getAdminAccessToken();
  if (!accessToken) {
    clearAdminTokens();
    return;
  }

  try {
    await requestJson<{ ok: boolean }>('/api/v1/admin/auth/logout/', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    });
  } finally {
    clearAdminTokens();
  }
}

export async function adminRefresh(): Promise<void> {
  const refreshToken = getAdminRefreshToken();
  if (!refreshToken) {
    throw new Error('No refresh token found.');
  }
  const payload = await requestJson<LoginResponse>('/api/v1/admin/auth/refresh/', {
    method: 'POST',
    body: JSON.stringify({ refresh_token: refreshToken }),
  });
  setAdminTokens(payload.access_token, payload.refresh_token);
}
