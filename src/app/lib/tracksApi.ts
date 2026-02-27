import { getAdminAccessToken, handleUnauthorizedRedirect } from './adminAuth';

export type TrackVisibility = 'public' | 'hidden';
export type TrackStatus = 'draft' | 'published' | 'archived';

export interface CategoryItem {
  id: string;
  name: string;
}

export interface TrackItem {
  id: string;
  title: string;
  speaker_name: string;
  description: string | null;
  audio_url: string;
  video_url: string | null;
  cover_image_url: string | null;
  cover_images?: Array<{
    id: string;
    image_url: string;
    position: number;
  }>;
  duration_seconds: number;
  category: {
    id: string;
    name: string;
  } | null;
  is_premium: boolean;
  status: TrackStatus;
  visibility: TrackVisibility;
  created_at: string;
  updated_at: string;
}

export interface TracksListResponse {
  ok: boolean;
  count: number;
  total_count: number;
  page: number;
  page_size: number;
  total_pages: number;
  has_next: boolean;
  has_previous: boolean;
  results: TrackItem[];
}

export interface CreateTrackPayload {
  title: string;
  speaker_name: string;
  description?: string;
  audio_url?: string;
  video_url?: string;
  cover_image_url?: string;
  duration_seconds: number;
  category_name?: string;
  is_premium?: boolean;
  visibility?: TrackVisibility;
  audio_file?: File;
  video_file?: File;
  cover_image_file?: File;
  cover_image_files?: File[];
}

const getApiBaseUrl = () => {
  const configured = import.meta.env.VITE_API_BASE_URL as string | undefined;
  return configured ? configured.replace(/\/$/, '') : '';
};

const buildUrl = (path: string) => `${getApiBaseUrl()}${path}`;

async function requestJson<T>(path: string, init?: RequestInit): Promise<T> {
  const url = buildUrl(path);
  const hasFormDataBody = init?.body instanceof FormData;
  const accessToken = getAdminAccessToken();
  const response = await fetch(url, {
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
    } catch {
      details = response.statusText || details;
    }
    throw new Error(details);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  const contentType = response.headers.get('content-type') || '';
  if (!contentType.toLowerCase().includes('application/json')) {
    const preview = (await response.text()).slice(0, 120).replace(/\s+/g, ' ').trim();
    throw new Error(
      `Expected JSON from ${url}, received "${contentType || 'unknown'}". Response starts with: ${preview}`,
    );
  }

  return response.json() as Promise<T>;
}

export async function listTracks(params?: { page?: number; pageSize?: number; query?: string; signal?: AbortSignal }): Promise<TracksListResponse> {
  const search = new URLSearchParams();
  if (params?.page) {
    search.set('page', String(params.page));
  }
  if (params?.pageSize) {
    search.set('page_size', String(params.pageSize));
  }
  if (params?.query?.trim()) {
    search.set('q', params.query.trim());
  }
  const querySuffix = search.toString() ? `?${search.toString()}` : '';
  return requestJson<TracksListResponse>(`/api/v1/admin/content/tracks/${querySuffix}`, {
    signal: params?.signal,
  });
}

export async function listCategories(): Promise<CategoryItem[]> {
  const payload = await requestJson<{ ok: boolean; results: CategoryItem[] }>('/api/v1/admin/content/categories/');
  return payload.results ?? [];
}

export async function createCategory(name: string): Promise<CategoryItem> {
  const payload = await requestJson<{ ok: boolean; category: CategoryItem }>('/api/v1/admin/content/categories/', {
    method: 'POST',
    body: JSON.stringify({ name }),
  });
  return payload.category;
}

export async function deleteCategory(id: string): Promise<void> {
  await requestJson<void>(`/api/v1/admin/content/categories/${id}/`, {
    method: 'DELETE',
  });
}

export async function createTrack(payload: CreateTrackPayload): Promise<TrackItem> {
  const formData = new FormData();
  formData.append('title', payload.title);
  formData.append('speaker_name', payload.speaker_name);
  formData.append('duration_seconds', String(payload.duration_seconds));

  if (payload.description) {
    formData.append('description', payload.description);
  }
  if (payload.audio_url) {
    formData.append('audio_url', payload.audio_url);
  }
  if (payload.video_url) {
    formData.append('video_url', payload.video_url);
  }
  if (payload.cover_image_url) {
    formData.append('cover_image_url', payload.cover_image_url);
  }
  if (payload.category_name) {
    formData.append('category_name', payload.category_name);
  }
  if (payload.is_premium !== undefined) {
    formData.append('is_premium', String(payload.is_premium));
  }
  if (payload.visibility) {
    formData.append('visibility', payload.visibility);
  }
  if (payload.audio_file) {
    formData.append('audio_file', payload.audio_file);
  }
  if (payload.video_file) {
    formData.append('video_file', payload.video_file);
  }
  if (payload.cover_image_file) {
    formData.append('cover_image_file', payload.cover_image_file);
  }
  if (payload.cover_image_files?.length) {
    payload.cover_image_files.forEach((file) => {
      formData.append('cover_image_files', file);
    });
  }

  const response = await requestJson<{ ok: boolean; track: TrackItem }>('/api/v1/admin/content/tracks/', {
    method: 'POST',
    body: formData,
  });
  return response.track;
}

export async function updateTrack(id: string, payload: Partial<CreateTrackPayload> & { visibility?: TrackVisibility }): Promise<TrackItem> {
  const response = await requestJson<{ ok: boolean; track: TrackItem }>(`/api/v1/admin/content/tracks/${id}/`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
  return response.track;
}

export async function publishTrack(id: string): Promise<TrackItem> {
  const response = await requestJson<{ ok: boolean; track: TrackItem }>(`/api/v1/admin/content/tracks/${id}/publish/`, {
    method: 'POST',
  });
  return response.track;
}

export async function unpublishTrack(id: string): Promise<TrackItem> {
  const response = await requestJson<{ ok: boolean; track: TrackItem }>(`/api/v1/admin/content/tracks/${id}/unpublish/`, {
    method: 'POST',
  });
  return response.track;
}

export async function removeTrack(id: string): Promise<void> {
  await requestJson<void>(`/api/v1/admin/content/tracks/${id}/`, {
    method: 'DELETE',
  });
}

export function formatDuration(totalSeconds: number): string {
  const normalized = Number.isFinite(totalSeconds) && totalSeconds > 0 ? Math.floor(totalSeconds) : 0;
  const hours = Math.floor(normalized / 3600);
  const minutes = Math.floor((normalized % 3600) / 60);
  const seconds = normalized % 60;
  if (hours > 0) {
    return `${hours}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
  }
  return `${minutes}:${String(seconds).padStart(2, '0')}`;
}
