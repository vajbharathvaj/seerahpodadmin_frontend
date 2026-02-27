import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowLeft, RefreshCw, Send } from 'lucide-react';
import { useNavigate, useParams } from 'react-router';

import { useTheme } from '../contexts/ThemeContext';
import {
  assignSupportTicket,
  getSupportTicket,
  listSupportMessages,
  markSupportTicketRead,
  sendSupportMessage,
  SupportMessage,
  SupportTicket,
  SupportTicketStatus,
  updateSupportTicketStatus,
} from '../lib/supportApi';

function formatDateTime(value: string | null | undefined): string {
  if (!value) return '-';
  const dt = new Date(value);
  if (Number.isNaN(dt.getTime())) return value;
  return dt.toLocaleString();
}

function statusBadgeClass(status: SupportTicketStatus): string {
  if (status === 'open') return 'bg-[#1DB954]/15 text-[#1DB954] border-[#1DB954]/20';
  if (status === 'in_progress') return 'bg-amber-500/15 text-amber-400 border-amber-500/20';
  return 'bg-gray-500/15 text-gray-400 border-gray-500/20';
}

function mergeMessages(current: SupportMessage[], incoming: SupportMessage[]): SupportMessage[] {
  const byId = new Map<string, SupportMessage>();
  for (const item of current) {
    byId.set(item.id, item);
  }
  for (const item of incoming) {
    byId.set(item.id, item);
  }
  return Array.from(byId.values()).sort((a, b) => {
    const at = new Date(a.created_at).getTime();
    const bt = new Date(b.created_at).getTime();
    if (at !== bt) {
      return at - bt;
    }
    return a.id.localeCompare(b.id);
  });
}

export function SupportTicketDetail() {
  const { theme } = useTheme();
  const navigate = useNavigate();
  const { id } = useParams();
  const ticketId = (id ?? '').trim();

  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [updating, setUpdating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [ticket, setTicket] = useState<SupportTicket | null>(null);
  const [messages, setMessages] = useState<SupportMessage[]>([]);
  const [draft, setDraft] = useState('');

  const loadInitial = useCallback(async () => {
    if (!ticketId) {
      setError('Missing ticket id.');
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const [ticketPayload, messagesPayload] = await Promise.all([
        getSupportTicket(ticketId),
        listSupportMessages({ ticketId, limit: 100, offset: 0 }),
      ]);

      setTicket(ticketPayload);
      setMessages(mergeMessages([], messagesPayload.results ?? []));

      if (ticketPayload.admin_unread_count > 0) {
        const readTicket = await markSupportTicketRead(ticketId);
        setTicket(readTicket);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load support ticket.');
    } finally {
      setLoading(false);
    }
  }, [ticketId]);

  const loadDelta = useCallback(async () => {
    if (!ticketId || document.visibilityState !== 'visible') {
      return;
    }
    try {
      const since = messages.length > 0 ? messages[messages.length - 1].created_at : undefined;
      const payload = await listSupportMessages({
        ticketId,
        limit: 50,
        offset: 0,
        since,
      });
      if (payload.results?.length) {
        setMessages((current) => mergeMessages(current, payload.results));
        setTicket(payload.ticket);
      }
    } catch {
      // Polling failures should not disrupt the page.
    }
  }, [messages, ticketId]);

  useEffect(() => {
    loadInitial();
  }, [loadInitial]);

  useEffect(() => {
    const id = window.setInterval(() => {
      loadDelta();
    }, 6000);
    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        loadDelta();
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.clearInterval(id);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [loadDelta]);

  const headerTone = theme === 'dark' ? 'text-gray-400' : 'text-gray-600';
  const cardClass =
    theme === 'dark'
      ? 'bg-[#1a1a1a] border-gray-800'
      : 'bg-white border-gray-200 shadow-sm';

  const canSend = !!ticket && ticket.status !== 'closed' && !sending;

  const statusText = useMemo(() => {
    if (!ticket) return '-';
    if (ticket.status === 'open') return 'Open';
    if (ticket.status === 'in_progress') return 'In Progress';
    return 'Closed';
  }, [ticket]);

  const handleSend = async () => {
    const message = draft.trim();
    if (!message || !ticketId || !canSend) {
      return;
    }

    setSending(true);
    setError(null);
    const optimisticId = `local-${Date.now()}`;
    const optimistic: SupportMessage = {
      id: optimisticId,
      ticket_id: ticketId,
      sender_type: 'admin',
      sender_user_id: null,
      message,
      attachment_url: null,
      client_message_id: optimisticId,
      created_at: new Date().toISOString(),
      sender_user: null,
    };
    setMessages((current) => mergeMessages(current, [optimistic]));

    try {
      const payload = await sendSupportMessage({
        ticketId,
        message,
        clientMessageId: `adm-${Date.now()}`,
      });
      setDraft('');
      setTicket(payload.ticket);
      setMessages((current) => {
        const withoutOptimistic = current.filter((row) => row.id !== optimisticId);
        return mergeMessages(withoutOptimistic, [payload.message]);
      });
    } catch (err) {
      setMessages((current) => current.filter((row) => row.id !== optimisticId));
      setError(err instanceof Error ? err.message : 'Failed to send message.');
      await loadInitial();
    } finally {
      setSending(false);
    }
  };

  const handleStatusUpdate = async (status: SupportTicketStatus) => {
    if (!ticketId) return;
    setUpdating(true);
    setError(null);
    try {
      const next = await updateSupportTicketStatus({ ticketId, status });
      setTicket(next);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update status.');
    } finally {
      setUpdating(false);
    }
  };

  const handleAssignToMe = async () => {
    if (!ticketId) return;
    setUpdating(true);
    setError(null);
    try {
      const next = await assignSupportTicket({ ticketId });
      setTicket(next);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to assign ticket.');
    } finally {
      setUpdating(false);
    }
  };

  const handleMarkRead = async () => {
    if (!ticketId) return;
    try {
      const next = await markSupportTicketRead(ticketId);
      setTicket(next);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to mark as read.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => navigate('/support')}
            className={`p-2 rounded-lg border ${
              theme === 'dark'
                ? 'border-gray-800 hover:bg-gray-800'
                : 'border-gray-200 hover:bg-gray-100'
            }`}
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div>
            <h1 className="text-2xl font-bold">Support Ticket</h1>
            <p className={headerTone}>{ticket?.subject || 'Support chat'}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => loadInitial()}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl border ${
            theme === 'dark'
              ? 'bg-[#1a1a1a] border-gray-800 hover:border-gray-700 text-gray-200'
              : 'bg-white border-gray-200 hover:border-gray-300 text-gray-900 shadow-sm'
          }`}
        >
          <RefreshCw className="w-4 h-4" />
          Refresh
        </button>
      </div>

      {error && (
        <div className="p-3 rounded-xl border border-red-500/30 bg-red-500/10 text-red-400">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className={`lg:col-span-2 rounded-2xl border ${cardClass}`}>
          <div className={`px-5 py-4 border-b ${theme === 'dark' ? 'border-gray-800' : 'border-gray-200'}`}>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className={`px-2 py-1 rounded-lg text-xs border ${ticket ? statusBadgeClass(ticket.status) : ''}`}>
                  {statusText}
                </span>
                <span className={headerTone}>
                  Last activity: {formatDateTime(ticket?.last_message_at)}
                </span>
              </div>
              <button
                type="button"
                onClick={handleMarkRead}
                className="px-3 py-1.5 rounded-lg border border-[#1DB954]/30 text-[#1DB954] hover:bg-[#1DB954]/10"
              >
                Mark Read
              </button>
            </div>
          </div>

          <div className="h-[420px] overflow-y-auto px-5 py-4 space-y-3">
            {loading && <p className={headerTone}>Loading messages...</p>}
            {!loading && messages.length === 0 && <p className={headerTone}>No messages yet.</p>}
            {messages.map((row) => {
              const isAdmin = row.sender_type === 'admin';
              return (
                <div key={row.id} className={`flex ${isAdmin ? 'justify-end' : 'justify-start'}`}>
                  <div
                    className={`max-w-[70%] px-3 py-2 rounded-xl border ${
                      isAdmin
                        ? 'bg-[#1DB954]/15 border-[#1DB954]/25'
                        : theme === 'dark'
                        ? 'bg-[#101010] border-gray-800'
                        : 'bg-gray-50 border-gray-200'
                    }`}
                  >
                    <p className="text-sm whitespace-pre-wrap">{row.message}</p>
                    <p className={`text-xs mt-1 ${headerTone}`}>{formatDateTime(row.created_at)}</p>
                  </div>
                </div>
              );
            })}
          </div>

          <div className={`px-5 py-4 border-t ${theme === 'dark' ? 'border-gray-800' : 'border-gray-200'}`}>
            <div className="flex items-center gap-2">
              <input
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    handleSend();
                  }
                }}
                disabled={!canSend}
                placeholder={ticket?.status === 'closed' ? 'Ticket is closed' : 'Type your reply'}
                className={`flex-1 px-3 py-2.5 rounded-xl border outline-none ${
                  theme === 'dark'
                    ? 'bg-[#0a0a0a] border-gray-800 text-white placeholder-gray-600'
                    : 'bg-gray-50 border-gray-200 text-gray-900 placeholder-gray-500'
                }`}
              />
              <button
                type="button"
                onClick={handleSend}
                disabled={!canSend || !draft.trim()}
                className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-white ${
                  !canSend || !draft.trim() ? 'bg-gray-500 cursor-not-allowed' : 'bg-[#1DB954] hover:bg-[#1ed760]'
                }`}
              >
                <Send className="w-4 h-4" />
                {sending ? 'Sending...' : 'Send'}
              </button>
            </div>
          </div>
        </div>

        <div className={`rounded-2xl border p-5 space-y-4 ${cardClass}`}>
          <h2 className="text-lg font-semibold">Ticket Details</h2>
          <div>
            <p className={headerTone}>User</p>
            <p className="font-medium">{ticket?.user?.email || '-'}</p>
            <p className={headerTone}>{ticket?.user?.username || '-'}</p>
          </div>
          <div>
            <p className={headerTone}>Assigned Admin</p>
            <p className="font-medium">{ticket?.assigned_admin?.email || 'Unassigned'}</p>
          </div>
          <div>
            <p className={headerTone}>Unread for Admin</p>
            <p className="font-medium">{ticket?.admin_unread_count ?? 0}</p>
          </div>
          <div>
            <p className={headerTone}>Created</p>
            <p className="font-medium">{formatDateTime(ticket?.created_at)}</p>
          </div>

          <div className="pt-2 space-y-2">
            <label className={`block text-sm ${headerTone}`}>Status</label>
            <select
              value={ticket?.status ?? 'open'}
              onChange={(e) => handleStatusUpdate(e.target.value as SupportTicketStatus)}
              disabled={updating || !ticket}
              className={`w-full px-3 py-2.5 rounded-xl border outline-none ${
                theme === 'dark'
                  ? 'bg-[#0a0a0a] border-gray-800 text-gray-200'
                  : 'bg-gray-50 border-gray-200 text-gray-900'
              }`}
            >
              <option value="open">Open</option>
              <option value="in_progress">In Progress</option>
              <option value="closed">Closed</option>
            </select>

            <button
              type="button"
              onClick={handleAssignToMe}
              disabled={updating || !ticket}
              className={`w-full px-4 py-2.5 rounded-xl border ${
                theme === 'dark'
                  ? 'border-gray-700 hover:bg-gray-800 text-gray-100'
                  : 'border-gray-300 hover:bg-gray-100 text-gray-900'
              }`}
            >
              Assign to Me
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}