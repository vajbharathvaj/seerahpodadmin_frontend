import { getAdminAccessToken, handleUnauthorizedRedirect } from './adminAuth';

export interface PlatformSettingsPayload {
  id: string;
  platform_visible: boolean;
  maintenance_mode: boolean;
  allow_public_signup: boolean;
  require_email_verification: boolean;
  allow_guest_access: boolean;
  display_advertisement: boolean;
  enable_email_notifications: boolean;
  enable_push_notifications: boolean;
  updated_at: string;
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

  return response.json() as Promise<T>;
}

export async function getPlatformSettings(): Promise<PlatformSettingsPayload> {
  const payload = await requestJson<{ ok: boolean; settings: PlatformSettingsPayload }>(
    '/api/v1/admin/settings/platform/',
  );
  return payload.settings;
}

export async function updatePlatformSettings(
  input: Partial<Omit<PlatformSettingsPayload, 'id' | 'updated_at'>>,
): Promise<PlatformSettingsPayload> {
  const payload = await requestJson<{ ok: boolean; settings: PlatformSettingsPayload }>(
    '/api/v1/admin/settings/platform/',
    {
      method: 'PATCH',
      body: JSON.stringify(input),
    },
  );
  return payload.settings;
}
