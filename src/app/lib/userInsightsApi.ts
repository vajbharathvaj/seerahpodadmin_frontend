import { getAdminAccessToken, handleUnauthorizedRedirect } from './adminAuth';

export interface UsersAnalyticsResponse {
  ok: boolean;
  days: number;
  summary: {
    new_users: number;
    active_users: number;
    avg_completion_pct: number;
  };
  daily_active_users: Array<{ date: string; active_users: number }>;
}

export interface ConversionsAnalyticsResponse {
  ok: boolean;
  funnel: {
    free_users: number;
    trial_users: number;
    premium_users: number;
  };
  rates: {
    free_to_trial_pct: number;
    trial_to_premium_pct: number;
  };
}

export interface RevenueAnalyticsResponse {
  ok: boolean;
  subscription_price: number;
  total_estimated_revenue: number;
  monthly: Array<{ month: string; active_subscriptions: number; estimated_revenue: number }>;
}

const getApiBaseUrl = () => {
  const configured = import.meta.env.VITE_API_BASE_URL as string | undefined;
  return configured ? configured.replace(/\/$/, '') : '';
};

async function requestJson<T>(path: string): Promise<T> {
  const accessToken = getAdminAccessToken();
  const response = await fetch(`${getApiBaseUrl()}${path}`, {
    headers: {
      'Content-Type': 'application/json',
      ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
    },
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

export function getUsersAnalytics(days = 30): Promise<UsersAnalyticsResponse> {
  return requestJson<UsersAnalyticsResponse>(`/api/v1/admin/analytics/users/?days=${days}`);
}

export function getConversionsAnalytics(): Promise<ConversionsAnalyticsResponse> {
  return requestJson<ConversionsAnalyticsResponse>('/api/v1/admin/analytics/conversions/');
}

export function getRevenueAnalytics(): Promise<RevenueAnalyticsResponse> {
  return requestJson<RevenueAnalyticsResponse>('/api/v1/admin/analytics/revenue/');
}

