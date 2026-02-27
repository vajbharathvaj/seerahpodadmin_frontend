import { getAdminAccessToken, handleUnauthorizedRedirect } from './adminAuth';

export interface PremiumSummaryResponse {
  ok: boolean;
  stats: {
    premium_users: { value: number; trend_pct: number };
    monthly_revenue: { value: number; trend_pct: number; currency: 'USD' | string };
    premium_content: { value: number; subtitle?: string };
    conversion_rate: { value: number; trend_pct: number };
  };
}

export interface PremiumSettingsResponse {
  ok: boolean;
  settings: {
    subscription_price: string;
    free_trial_days: number;
    auto_lock_new_content: boolean;
    allow_gifting: boolean;
    updated_at: string;
  };
}

const getApiBaseUrl = () => {
  const configured = import.meta.env.VITE_API_BASE_URL as string | undefined;
  return configured ? configured.replace(/\/$/, '') : '';
};

const buildUrl = (path: string) => `${getApiBaseUrl()}${path}`;

async function requestJson<T>(path: string, init?: RequestInit): Promise<T> {
  const url = buildUrl(path);
  const accessToken = getAdminAccessToken();
  const response = await fetch(url, {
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

  return response.json() as Promise<T>;
}

export async function getPremiumSummary(params?: { signal?: AbortSignal }): Promise<PremiumSummaryResponse> {
  return requestJson<PremiumSummaryResponse>('/api/v1/admin/premium/summary/', {
    signal: params?.signal,
  });
}

export async function getPremiumSettings(params?: { signal?: AbortSignal }): Promise<PremiumSettingsResponse> {
  return requestJson<PremiumSettingsResponse>('/api/v1/admin/premium/settings/', {
    signal: params?.signal,
  });
}
