import { getAdminAccessToken, handleUnauthorizedRedirect } from './adminAuth';

export type SupportTicketStatus = 'open' | 'in_progress' | 'closed';
export type SupportTicketPriority = 'low' | 'medium' | 'high';

export interface SupportUser {
  id: string;
  email: string;
  username: string;
  role: string;
}

export interface SupportTicket {
  id: string;
  subject: string;
  status: SupportTicketStatus;
  priority: SupportTicketPriority;
  last_message_at: string | null;
  closed_at: string | null;
  user_unread_count: number;
  admin_unread_count: number;
  created_at: string;
  updated_at: string;
  user: SupportUser;
  assigned_admin: SupportUser | null;
  last_message_preview?: string | null;
  message_count?: number;
}

export interface SupportMessage {
  id: string;
  ticket_id: string;
  sender_type: 'user' | 'admin';
  sender_user_id: string | null;
  message: string;
  attachment_url: string | null;
  client_message_id: string | null;
  created_at: string;
  sender_user: SupportUser | null;
}

export interface SupportTicketsResponse {
  ok: boolean;
  count: number;
  total_count: number;
  offset: number;
  limit: number;
  has_more: boolean;
  next_offset: number | null;
  results: SupportTicket[];
}

export interface SupportMessagesResponse {
  ok: boolean;
  ticket: SupportTicket;
  count: number;
  total_count: number;
  offset: number;
  limit: number;
  has_more: boolean;
  next_offset: number | null;
  results: SupportMessage[];
}

export interface SupportSummaryResponse {
  ok: boolean;
  open_count: number;
  in_progress_count: number;
  unread_ticket_count: number;
  unread_message_count: number;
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
      const code = payload?.code ? `[${payload.code}] ` : '';
      details = `${code}${payload?.detail ?? JSON.stringify(payload)}`;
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

export function listSupportTickets(params?: {
  status?: SupportTicketStatus;
  limit?: number;
  offset?: number;
  q?: string;
}): Promise<SupportTicketsResponse> {
  const search = new URLSearchParams();
  if (params?.status) {
    search.set('status', params.status);
  }
  if (typeof params?.limit === 'number') {
    search.set('limit', String(params.limit));
  }
  if (typeof params?.offset === 'number') {
    search.set('offset', String(params.offset));
  }
  if (params?.q?.trim()) {
    search.set('q', params.q.trim());
  }
  const query = search.toString();
  return requestJson<SupportTicketsResponse>(`/api/v1/admin/support/tickets/${query ? `?${query}` : ''}`);
}

export async function getSupportTicket(ticketId: string): Promise<SupportTicket> {
  const payload = await requestJson<{ ok: boolean; ticket: SupportTicket }>(
    `/api/v1/admin/support/tickets/${ticketId}/`,
  );
  return payload.ticket;
}

export function listSupportMessages(params: {
  ticketId: string;
  limit?: number;
  offset?: number;
  before?: string;
  since?: string;
}): Promise<SupportMessagesResponse> {
  const search = new URLSearchParams();
  if (typeof params.limit === 'number') {
    search.set('limit', String(params.limit));
  }
  if (typeof params.offset === 'number') {
    search.set('offset', String(params.offset));
  }
  if (params.before) {
    search.set('before', params.before);
  }
  if (params.since) {
    search.set('since', params.since);
  }
  const query = search.toString();
  return requestJson<SupportMessagesResponse>(
    `/api/v1/admin/support/tickets/${params.ticketId}/messages/${query ? `?${query}` : ''}`,
  );
}

export async function sendSupportMessage(params: {
  ticketId: string;
  message: string;
  clientMessageId?: string;
}): Promise<{ ok: boolean; created: boolean; ticket: SupportTicket; message: SupportMessage }> {
  return requestJson(`/api/v1/admin/support/tickets/${params.ticketId}/messages/`, {
    method: 'POST',
    body: JSON.stringify({
      message: params.message,
      ...(params.clientMessageId ? { client_message_id: params.clientMessageId } : {}),
    }),
  });
}

export async function assignSupportTicket(params: {
  ticketId: string;
  adminId?: string;
}): Promise<SupportTicket> {
  const payload = await requestJson<{ ok: boolean; ticket: SupportTicket }>(
    `/api/v1/admin/support/tickets/${params.ticketId}/assign/`,
    {
      method: 'POST',
      body: JSON.stringify(params.adminId ? { admin_id: params.adminId } : {}),
    },
  );
  return payload.ticket;
}

export async function updateSupportTicketStatus(params: {
  ticketId: string;
  status: SupportTicketStatus;
}): Promise<SupportTicket> {
  const payload = await requestJson<{ ok: boolean; ticket: SupportTicket }>(
    `/api/v1/admin/support/tickets/${params.ticketId}/status/`,
    {
      method: 'POST',
      body: JSON.stringify({ status: params.status }),
    },
  );
  return payload.ticket;
}

export async function markSupportTicketRead(ticketId: string): Promise<SupportTicket> {
  const payload = await requestJson<{ ok: boolean; ticket: SupportTicket }>(
    `/api/v1/admin/support/tickets/${ticketId}/read/`,
    {
      method: 'POST',
    },
  );
  return payload.ticket;
}

export function getSupportSummary(): Promise<SupportSummaryResponse> {
  return requestJson<SupportSummaryResponse>('/api/v1/admin/support/summary/');
}