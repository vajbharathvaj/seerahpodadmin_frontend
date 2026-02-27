import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { MessageCircle, RefreshCw, Search } from 'lucide-react';
import { useNavigate } from 'react-router';

import { useTheme } from '../contexts/ThemeContext';
import {
  getSupportSummary,
  listSupportTickets,
  SupportTicket,
  SupportTicketStatus,
} from '../lib/supportApi';

const STATUS_LABEL: Record<SupportTicketStatus, string> = {
  open: 'Open',
  in_progress: 'In Progress',
  closed: 'Closed',
};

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

export function SupportInbox() {
  const { theme } = useTheme();
  const navigate = useNavigate();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [summary, setSummary] = useState<{
    open_count: number;
    in_progress_count: number;
    unread_ticket_count: number;
    unread_message_count: number;
  } | null>(null);

  const [statusFilter, setStatusFilter] = useState<'all' | SupportTicketStatus>('open');
  const [queryInput, setQueryInput] = useState('');
  const [queryApplied, setQueryApplied] = useState('');

  const load = useCallback(
    async (silent = false) => {
      if (!silent) {
        setLoading(true);
      }
      setError(null);
      try {
        const [summaryPayload, ticketsPayload] = await Promise.all([
          getSupportSummary(),
          listSupportTickets({
            status: statusFilter === 'all' ? undefined : statusFilter,
            limit: 50,
            offset: 0,
            q: queryApplied || undefined,
          }),
        ]);
        setSummary(summaryPayload);
        setTickets(ticketsPayload.results ?? []);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to load support inbox.');
      } finally {
        if (!silent) {
          setLoading(false);
        }
      }
    },
    [queryApplied, statusFilter],
  );

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    const tick = () => {
      if (document.visibilityState === 'visible') {
        load(true);
      }
    };
    const id = window.setInterval(tick, 18000);
    document.addEventListener('visibilitychange', tick);
    return () => {
      window.clearInterval(id);
      document.removeEventListener('visibilitychange', tick);
    };
  }, [load]);

  const headerTone = theme === 'dark' ? 'text-gray-400' : 'text-gray-600';
  const cardClass =
    theme === 'dark'
      ? 'bg-[#1a1a1a] border-gray-800'
      : 'bg-white border-gray-200 shadow-sm';

  const rows = useMemo(() => tickets, [tickets]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold mb-2">Support Inbox</h1>
          <p className={headerTone}>Manage customer conversations and reply from admin panel.</p>
        </div>
        <button
          type="button"
          onClick={() => load()}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl border transition-all ${
            theme === 'dark'
              ? 'bg-[#1a1a1a] border-gray-800 hover:border-gray-700 text-gray-200'
              : 'bg-white border-gray-200 hover:border-gray-300 text-gray-900 shadow-sm'
          }`}
        >
          <RefreshCw className="w-4 h-4" />
          Refresh
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className={`p-5 rounded-2xl border ${cardClass}`}>
          <p className={headerTone}>Open</p>
          <p className="text-2xl font-bold mt-1">{summary?.open_count ?? 0}</p>
        </div>
        <div className={`p-5 rounded-2xl border ${cardClass}`}>
          <p className={headerTone}>In Progress</p>
          <p className="text-2xl font-bold mt-1">{summary?.in_progress_count ?? 0}</p>
        </div>
        <div className={`p-5 rounded-2xl border ${cardClass}`}>
          <p className={headerTone}>Unread Tickets</p>
          <p className="text-2xl font-bold mt-1">{summary?.unread_ticket_count ?? 0}</p>
        </div>
        <div className={`p-5 rounded-2xl border ${cardClass}`}>
          <p className={headerTone}>Unread Messages</p>
          <p className="text-2xl font-bold mt-1">{summary?.unread_message_count ?? 0}</p>
        </div>
      </div>

      <div className={`p-6 rounded-2xl border ${cardClass}`}>
        <div className="flex flex-col lg:flex-row gap-3 lg:items-center lg:justify-between">
          <div className="relative flex-1">
            <Search
              className={`absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 ${
                theme === 'dark' ? 'text-gray-500' : 'text-gray-400'
              }`}
            />
            <input
              value={queryInput}
              onChange={(e) => setQueryInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  setQueryApplied(queryInput.trim());
                }
              }}
              placeholder="Search by subject, email, username"
              className={`w-full pl-9 pr-3 py-2.5 rounded-xl border outline-none transition-all ${
                theme === 'dark'
                  ? 'bg-[#0a0a0a] border-gray-800 text-white placeholder-gray-600 focus:border-[#1DB954]'
                  : 'bg-gray-50 border-gray-200 text-gray-900 placeholder-gray-500 focus:border-[#1DB954]'
              }`}
            />
          </div>
          <div className="flex items-center gap-2">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as typeof statusFilter)}
              className={`px-3 py-2.5 rounded-xl border outline-none ${
                theme === 'dark'
                  ? 'bg-[#0a0a0a] border-gray-800 text-gray-200'
                  : 'bg-gray-50 border-gray-200 text-gray-900'
              }`}
            >
              <option value="all">All statuses</option>
              <option value="open">Open</option>
              <option value="in_progress">In Progress</option>
              <option value="closed">Closed</option>
            </select>
            <button
              type="button"
              onClick={() => setQueryApplied(queryInput.trim())}
              className="px-4 py-2.5 rounded-xl bg-[#1DB954] hover:bg-[#1ed760] text-white font-medium"
            >
              Apply
            </button>
          </div>
        </div>

        <div className="mt-5">
          {loading && <p className={headerTone}>Loading support tickets...</p>}
          {error && <p className="text-red-500">{error}</p>}

          {!loading && !error && (
            <div className={`overflow-x-auto rounded-xl border ${theme === 'dark' ? 'border-gray-800' : 'border-gray-200'}`}>
              <table className="min-w-full text-sm">
                <thead className={theme === 'dark' ? 'bg-[#0f0f0f]' : 'bg-gray-50'}>
                  <tr>
                    <th className="text-left px-4 py-3 font-semibold">User</th>
                    <th className="text-left px-4 py-3 font-semibold">Subject</th>
                    <th className="text-left px-4 py-3 font-semibold">Status</th>
                    <th className="text-left px-4 py-3 font-semibold">Unread</th>
                    <th className="text-left px-4 py-3 font-semibold">Last Message</th>
                    <th className="text-right px-4 py-3 font-semibold">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((ticket) => (
                    <tr key={ticket.id} className={theme === 'dark' ? 'border-t border-gray-800' : 'border-t border-gray-200'}>
                      <td className="px-4 py-3">
                        <div className="font-medium">{ticket.user?.email ?? '-'}</div>
                        <div className={headerTone}>{ticket.user?.username ?? '-'}</div>
                      </td>
                      <td className="px-4 py-3">
                        <div>{ticket.subject || 'Support chat'}</div>
                        <div className={headerTone}>{ticket.last_message_preview || '-'}</div>
                      </td>
                      <td className="px-4 py-3">
                        <span className={`px-2 py-1 rounded-lg text-xs border ${statusBadgeClass(ticket.status)}`}>
                          {STATUS_LABEL[ticket.status]}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <span className={ticket.admin_unread_count > 0 ? 'text-[#1DB954] font-semibold' : headerTone}>
                          {ticket.admin_unread_count}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-gray-500">{formatDateTime(ticket.last_message_at)}</td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => navigate(`/support/${ticket.id}`)}
                          className="inline-flex items-center gap-2 px-3 py-2 rounded-lg border border-[#1DB954]/30 text-[#1DB954] hover:bg-[#1DB954]/10"
                        >
                          <MessageCircle className="w-4 h-4" />
                          Open
                        </button>
                      </td>
                    </tr>
                  ))}
                  {rows.length === 0 && (
                    <tr>
                      <td colSpan={6} className={`px-4 py-8 text-center ${headerTone}`}>
                        No tickets found.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}