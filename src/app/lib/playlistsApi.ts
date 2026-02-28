import { getAdminAccessToken, handleUnauthorizedRedirect } from './adminAuth';

export type PlaylistVisibility = 'public' | 'premium' | 'hidden';

export interface PlaylistItem {
  id: string;
  title: string;
  description: string | null;
  cover_image_url: string | null;
  visibility: PlaylistVisibility;
  is_active: boolean;
  track_count: number;
  created_at: string;
  updated_at: string;
  track_ids?: string[];
}

export interface PlaylistTrackItem {
  id: string;
  track_id: string;
  title: string;
  speaker_name: string;
  duration_seconds: number;
  is_premium: boolean;
  cover_image_url: string | null;
  position: number;
}

const getApiBaseUrl = () => {
  const configured = import.meta.env.VITE_API_BASE_URL as string | undefined;
  return configured ? configured.replace(/\/$/, '') : '';
};

async function requestJson<T>(path: string, init?: RequestInit): Promise<T> {
  const hasFormDataBody = init?.body instanceof FormData;
  const accessToken = getAdminAccessToken();
  const response = await fetch(`${getApiBaseUrl()}${path}`, {
    headers: hasFormDataBody
      ? {
          ...(init?.headers ?? {}),
          ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
        }
      : {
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
      if (Array.isArray(payload?.missing_track_ids) && payload.missing_track_ids.length > 0) {
        details = `${details} Missing track IDs: ${payload.missing_track_ids.join(', ')}`;
      }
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

export async function listPlaylists(): Promise<PlaylistItem[]> {
  const payload = await requestJson<{ ok: boolean; results: PlaylistItem[] }>('/api/v1/admin/playlists/');
  return payload.results ?? [];
}

export async function getPlaylist(id: string): Promise<PlaylistItem> {
  const payload = await requestJson<{ ok: boolean; playlist: PlaylistItem }>(`/api/v1/admin/playlists/${id}/`);
  return payload.playlist;
}

export async function updatePlaylist(
  id: string,
  payload: {
    title: string;
    description: string;
    visibility: PlaylistVisibility;
    is_active: boolean;
    cover_image_file?: File;
  },
): Promise<PlaylistItem> {
  const formData = new FormData();
  formData.append('title', payload.title);
  formData.append('visibility', payload.visibility);
  formData.append('description', payload.description);
  formData.append('is_active', String(payload.is_active));
  if (payload.cover_image_file) {
    formData.append('cover_image_file', payload.cover_image_file);
  }

  const response = await requestJson<{ ok: boolean; playlist: PlaylistItem }>(`/api/v1/admin/playlists/${id}/`, {
    method: 'PATCH',
    body: formData,
  });
  return response.playlist;
}

export async function createPlaylist(payload: {
  title: string;
  description: string;
  visibility: PlaylistVisibility;
  is_active: boolean;
  cover_image_file: File;
}): Promise<PlaylistItem> {
  const formData = new FormData();
  formData.append('title', payload.title);
  formData.append('visibility', payload.visibility);
  formData.append('description', payload.description);
  formData.append('is_active', String(payload.is_active));
  formData.append('cover_image_file', payload.cover_image_file);

  const response = await requestJson<{ ok: boolean; playlist: PlaylistItem }>('/api/v1/admin/playlists/', {
    method: 'POST',
    body: formData,
  });
  return response.playlist;
}

export async function deletePlaylist(id: string): Promise<void> {
  await requestJson<void>(`/api/v1/admin/playlists/${id}/`, {
    method: 'DELETE',
  });
}

export async function listPlaylistTracks(id: string): Promise<PlaylistTrackItem[]> {
  const payload = await requestJson<{ ok: boolean; results: PlaylistTrackItem[] }>(`/api/v1/admin/playlists/${id}/tracks/`);
  return payload.results ?? [];
}

export async function savePlaylistTracks(id: string, trackIds: string[]): Promise<void> {
  await requestJson<{ ok: boolean; count: number }>(`/api/v1/admin/playlists/${id}/tracks/`, {
    method: 'POST',
    body: JSON.stringify({ track_ids: trackIds }),
  });
}
