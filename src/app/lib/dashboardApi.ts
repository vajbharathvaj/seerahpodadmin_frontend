import { getAdminAccessToken, handleUnauthorizedRedirect } from './adminAuth';

export interface DashboardKpi {
  key: string;
  label: string;
  value: number;
  trend_pct: number;
}

export interface DashboardOverview {
  ok: boolean;
  period_days: number;
  kpis: DashboardKpi[];
  upload_activity: Array<{ date: string; uploads: number }>;
  engagement: Array<{ month: string; plays: number; users: number }>;
  recent_uploads: Array<{
    id: string;
    title: string;
    artist: string;
    duration_seconds: number;
    cover_image_url: string | null;
  }>;
  top_played: Array<{
    rank: number;
    track_id: string;
    title: string;
    speaker_name: string;
    audio_url: string;
    cover_image_url: string | null;
    duration_seconds: number;
    plays: number;
  }>;
  quick_stats: {
    total_hours_content: number;
    played_hours_period: number;
  };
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

export function getDashboardOverview(days = 30): Promise<DashboardOverview> {
  return requestJson<DashboardOverview>(`/api/v1/admin/analytics/overview/?days=${days}`);
}
