import { getAdminAccessToken, handleUnauthorizedRedirect } from './adminAuth';

export interface RecommendationRuleItem {
  id: string;
  rule_key: string;
  name: string;
  description: string | null;
  priority: number;
  is_active: boolean;
  config: Record<string, unknown> | null;
  created_at: string;
  updated_at: string;
}

export interface RecommendationFeedTrackItem {
  id: string;
  title: string;
  speaker_name: string;
  duration_seconds: number;
  cover_image_url: string | null;
  category: {
    id: string;
    name: string;
  } | null;
  created_at: string;
}

export interface RecommendationFeedSectionItem {
  rule_id: string;
  rule_key: string;
  name: string;
  description: string | null;
  priority: number;
  tracks: RecommendationFeedTrackItem[];
  track_count: number;
}

export interface RecommendationStats {
  ok: boolean;
  days: number;
  active_rules: number;
  click_through_rate: number;
  avg_listen_minutes: number;
  total_events: number;
  recommended_events: number;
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

export async function listRecommendationRules(): Promise<RecommendationRuleItem[]> {
  const payload = await requestJson<{ ok: boolean; results: RecommendationRuleItem[] }>(
    '/api/v1/admin/recommendations/rules/',
  );
  return payload.results ?? [];
}

export async function activateRecommendationRule(id: string): Promise<RecommendationRuleItem> {
  const payload = await requestJson<{ ok: boolean; rule: RecommendationRuleItem }>(
    `/api/v1/admin/recommendations/rules/${id}/activate/`,
    { method: 'POST' },
  );
  return payload.rule;
}

export async function deactivateRecommendationRule(id: string): Promise<RecommendationRuleItem> {
  const payload = await requestJson<{ ok: boolean; rule: RecommendationRuleItem }>(
    `/api/v1/admin/recommendations/rules/${id}/deactivate/`,
    { method: 'POST' },
  );
  return payload.rule;
}

export async function reorderRecommendationRules(ruleIds: string[]): Promise<RecommendationRuleItem[]> {
  const payload = await requestJson<{ ok: boolean; results: RecommendationRuleItem[] }>(
    '/api/v1/admin/recommendations/reorder/',
    {
      method: 'POST',
      body: JSON.stringify({ rule_ids: ruleIds }),
    },
  );
  return payload.results ?? [];
}

export async function listRecommendationsFeed(): Promise<RecommendationFeedSectionItem[]> {
  const payload = await requestJson<{ ok: boolean; results: RecommendationFeedSectionItem[] }>(
    '/api/v1/recommendations/',
  );
  return payload.results ?? [];
}

export async function getRecommendationStats(days = 30): Promise<RecommendationStats> {
  return requestJson<RecommendationStats>(`/api/v1/recommendations/stats/?days=${days}`);
}
