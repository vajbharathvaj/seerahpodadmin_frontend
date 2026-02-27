import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Crown,
  RefreshCcw,
  Search,
  Shield,
  ShieldAlert,
  TrendingUp,
  Users as UsersIcon,
  XCircle,
} from 'lucide-react';
import { useTheme } from '../contexts/ThemeContext';
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import {
  activateAdminUser,
  AdminUserItem,
  deactivateAdminUser,
  listAdminUsers,
  updateAdminUserRole,
  UserRole,
  UserStatus,
} from '../lib/usersApi';
import { getConversionsAnalytics, getRevenueAnalytics, getUsersAnalytics } from '../lib/userInsightsApi';

function formatDateTime(value: string | null): string {
  if (!value) return 'â€”';
  const dt = new Date(value);
  if (Number.isNaN(dt.getTime())) return value;
  return dt.toLocaleString();
}

function RoleBadge({ role }: { role: UserRole }) {
  const label = role === 'admin' ? 'Admin' : role === 'manager' ? 'Manager' : 'User';
  const className =
    role === 'admin'
      ? 'bg-red-500/15 text-red-400 border-red-500/20'
      : role === 'manager'
      ? 'bg-amber-500/15 text-amber-400 border-amber-500/20'
      : 'bg-blue-500/15 text-blue-400 border-blue-500/20';
  return <span className={`px-2 py-1 text-xs rounded-lg border ${className}`}>{label}</span>;
}

function StatusBadge({ status }: { status: UserStatus }) {
  const label = status === 'active' ? 'Active' : status === 'blocked' ? 'Blocked' : 'Deleted';
  const className =
    status === 'active'
      ? 'bg-[#1DB954]/15 text-[#1DB954] border-[#1DB954]/20'
      : status === 'blocked'
      ? 'bg-amber-500/15 text-amber-400 border-amber-500/20'
      : 'bg-gray-500/15 text-gray-400 border-gray-500/20';
  return <span className={`px-2 py-1 text-xs rounded-lg border ${className}`}>{label}</span>;
}

export function Users() {
  const { theme } = useTheme();
  const [activeTab, setActiveTab] = useState<'users' | 'insights'>('users');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [rows, setRows] = useState<AdminUserItem[]>([]);
  const [insightsLoading, setInsightsLoading] = useState(true);
  const [insightsError, setInsightsError] = useState<string | null>(null);
  const [insights, setInsights] = useState<{
    totalUsers: number;
    activeUsers30d: number;
    premiumUsers: number;
    conversionRatePct: number;
    avgCompletionPct: number;
    dailyActiveUsers: Array<{ date: string; active_users: number }>;
    funnel: { free: number; trial: number; premium: number };
    rates: { freeToTrialPct: number; trialToPremiumPct: number };
    revenue: { subscriptionPrice: number; totalEstimatedRevenue: number; monthly: Array<{ month: string; estimated_revenue: number }> };
  } | null>(null);

  const [q, setQ] = useState('');
  const [role, setRole] = useState<UserRole | 'all'>('all');
  const [status, setStatus] = useState<UserStatus | 'all'>('all');
  const [page, setPage] = useState(1);
  const [pageSize] = useState(25);
  const [totalPages, setTotalPages] = useState(1);
  const [totalCount, setTotalCount] = useState(0);

  const headerTone = theme === 'dark' ? 'text-gray-400' : 'text-gray-600';

  const load = async (override?: { page?: number }) => {
    const targetPage = override?.page ?? page;
    setLoading(true);
    setError(null);
    try {
      const resp = await listAdminUsers({ q, role, status, page: targetPage, page_size: pageSize });
      setRows(resp.results);
      setTotalPages(resp.total_pages ?? 1);
      setTotalCount(resp.total_count ?? resp.results.length);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load users');
      setRows([]);
      setTotalPages(1);
      setTotalCount(0);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page]);

  useEffect(() => {
    let cancelled = false;
    async function loadInsights() {
      setInsightsLoading(true);
      setInsightsError(null);
      try {
        const [usersResp, convResp, revResp] = await Promise.all([
          getUsersAnalytics(30),
          getConversionsAnalytics(),
          getRevenueAnalytics(),
        ]);

        const totalUsers = convResp.funnel.free_users + convResp.funnel.trial_users + convResp.funnel.premium_users;
        const premiumUsers = convResp.funnel.premium_users;
        const conversionRatePct = totalUsers === 0 ? 0 : Number(((premiumUsers / totalUsers) * 100).toFixed(1));

        const payload = {
          totalUsers,
          activeUsers30d: usersResp.summary.active_users,
          premiumUsers,
          conversionRatePct,
          avgCompletionPct: usersResp.summary.avg_completion_pct,
          dailyActiveUsers: usersResp.daily_active_users.map((row) => ({
            date: row.date,
            active_users: row.active_users,
          })),
          funnel: {
            free: convResp.funnel.free_users,
            trial: convResp.funnel.trial_users,
            premium: convResp.funnel.premium_users,
          },
          rates: {
            freeToTrialPct: convResp.rates.free_to_trial_pct,
            trialToPremiumPct: convResp.rates.trial_to_premium_pct,
          },
          revenue: {
            subscriptionPrice: revResp.subscription_price,
            totalEstimatedRevenue: revResp.total_estimated_revenue,
            monthly: revResp.monthly.map((row) => ({
              month: row.month,
              estimated_revenue: row.estimated_revenue,
            })),
          },
        };

        if (!cancelled) setInsights(payload);
      } catch (err) {
        if (!cancelled) setInsightsError(err instanceof Error ? err.message : 'Failed to load insights');
      } finally {
        if (!cancelled) setInsightsLoading(false);
      }
    }
    loadInsights();
    return () => {
      cancelled = true;
    };
  }, []);

  const canPrev = page > 1;
  const canNext = page < totalPages;

  const summary = useMemo(() => {
    const active = rows.filter((r) => r.status === 'active').length;
    const blocked = rows.filter((r) => r.status === 'blocked').length;
    const admins = rows.filter((r) => r.role === 'admin').length;
    return { active, blocked, admins };
  }, [rows]);

  return (
    <div className="space-y-6">
      <div>
        <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold mb-2">Users & Roles</h1>
            <p className={headerTone}>Manage accounts, access, and role assignments.</p>
          </div>
          <button
            type="button"
            onClick={() => {
              if (activeTab === 'users') {
                setPage(1);
                load();
              } else {
                // Insights loads once on mount; reloading is safe and useful for admins.
                window.location.reload();
              }
            }}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl border transition-all ${
              theme === 'dark'
                ? 'bg-[#1a1a1a] border-gray-800 hover:border-gray-700 text-gray-200'
                : 'bg-white border-gray-200 hover:border-gray-300 text-gray-900 shadow-sm'
            }`}
          >
            <RefreshCcw className="w-4 h-4" />
            Refresh
          </button>
        </div>

        {/* Tabs (Requested UX Structure) */}
        <div className={`mt-4 rounded-2xl border ${
          theme === 'dark' ? 'border-gray-800 bg-[#121212]' : 'border-gray-200 bg-white'
        }`}>
          <div className={`px-4 py-3 border-b ${theme === 'dark' ? 'border-gray-800' : 'border-gray-200'}`}>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setActiveTab('users')}
                className={`px-4 py-2 rounded-xl text-sm font-semibold transition-all ${
                  activeTab === 'users'
                    ? 'bg-[#1DB954] text-white'
                    : theme === 'dark'
                    ? 'text-gray-300 hover:bg-white/5'
                    : 'text-gray-700 hover:bg-gray-100'
                }`}
              >
                Users
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('insights')}
                className={`px-4 py-2 rounded-xl text-sm font-semibold transition-all ${
                  activeTab === 'insights'
                    ? 'bg-[#1DB954] text-white'
                    : theme === 'dark'
                    ? 'text-gray-300 hover:bg-white/5'
                    : 'text-gray-700 hover:bg-gray-100'
                }`}
              >
                Insights
              </button>
            </div>
          </div>
        </div>
      </div>

      {activeTab === 'users' && (
        <>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className={`p-6 rounded-2xl border ${
              theme === 'dark' ? 'bg-[#1a1a1a] border-gray-800' : 'bg-white border-gray-200 shadow-sm'
            }`}>
              <div className="flex items-center justify-between mb-4">
                <div className="p-3 rounded-xl bg-blue-500/15">
                  <UsersIcon className="w-6 h-6 text-blue-400" />
                </div>
                <span className={`text-sm ${headerTone}`}>This page</span>
              </div>
              <p className="text-3xl font-bold">{rows.length.toLocaleString()}</p>
              <p className={headerTone}>Loaded Users</p>
            </div>
            <div className={`p-6 rounded-2xl border ${
              theme === 'dark' ? 'bg-[#1a1a1a] border-gray-800' : 'bg-white border-gray-200 shadow-sm'
            }`}>
              <div className="flex items-center justify-between mb-4">
                <div className="p-3 rounded-xl bg-[#1DB954]/15">
                  <CheckCircle2 className="w-6 h-6 text-[#1DB954]" />
                </div>
                <span className={`text-sm ${headerTone}`}>Active</span>
              </div>
              <p className="text-3xl font-bold">{summary.active.toLocaleString()}</p>
              <p className={headerTone}>Accounts</p>
            </div>
            <div className={`p-6 rounded-2xl border ${
              theme === 'dark' ? 'bg-[#1a1a1a] border-gray-800' : 'bg-white border-gray-200 shadow-sm'
            }`}>
              <div className="flex items-center justify-between mb-4">
                <div className="p-3 rounded-xl bg-red-500/15">
                  <ShieldAlert className="w-6 h-6 text-red-400" />
                </div>
                <span className={`text-sm ${headerTone}`}>Admins</span>
              </div>
              <p className="text-3xl font-bold">{summary.admins.toLocaleString()}</p>
              <p className={headerTone}>Privileged Users</p>
            </div>
          </div>

          <div className={`p-6 rounded-2xl border ${
            theme === 'dark' ? 'bg-[#1a1a1a] border-gray-800' : 'bg-white border-gray-200 shadow-sm'
          }`}>
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="flex-1">
            <div className="relative">
              <Search className={`absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 ${
                theme === 'dark' ? 'text-gray-500' : 'text-gray-400'
              }`} />
              <input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    if (page !== 1) setPage(1);
                    else load({ page: 1 });
                  }
                }}
                placeholder="Search by email..."
                className={`w-full pl-10 pr-4 py-2.5 rounded-xl border outline-none transition-all ${
                  theme === 'dark'
                    ? 'bg-[#0a0a0a] border-gray-800 text-white placeholder-gray-600 focus:border-[#1DB954]'
                    : 'bg-gray-50 border-gray-200 text-gray-900 placeholder-gray-500 focus:border-[#1DB954]'
                }`}
              />
            </div>
          </div>
          <div className="flex flex-col sm:flex-row gap-3">
            <select
              value={role}
              onChange={(e) => setRole(e.target.value as UserRole | 'all')}
              className={`px-4 py-2.5 rounded-xl border outline-none ${
                theme === 'dark'
                  ? 'bg-[#0a0a0a] border-gray-800 text-gray-200'
                  : 'bg-gray-50 border-gray-200 text-gray-900'
              }`}
            >
              <option value="all">All roles</option>
              <option value="user">User</option>
              <option value="manager">Manager</option>
              <option value="admin">Admin</option>
            </select>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as UserStatus | 'all')}
              className={`px-4 py-2.5 rounded-xl border outline-none ${
                theme === 'dark'
                  ? 'bg-[#0a0a0a] border-gray-800 text-gray-200'
                  : 'bg-gray-50 border-gray-200 text-gray-900'
              }`}
            >
              <option value="all">All statuses</option>
              <option value="active">Active</option>
              <option value="blocked">Blocked</option>
              <option value="deleted">Deleted</option>
            </select>
            <button
              type="button"
              onClick={() => {
                // Ensure we actually fetch page 1 with the new filters.
                if (page !== 1) setPage(1);
                else load({ page: 1 });
              }}
              className="px-4 py-2.5 rounded-xl bg-[#1DB954] hover:bg-[#1ed760] text-white font-medium transition-all"
            >
              Apply
            </button>
          </div>
        </div>

        <div className="mt-6">
          {loading && <p className={headerTone}>Loading...</p>}
          {error && <p className="text-red-500">{error}</p>}

          {!loading && !error && (
            <>
              <div className={`overflow-x-auto rounded-xl border ${theme === 'dark' ? 'border-gray-800' : 'border-gray-200'}`}>
                <table className="min-w-full text-sm">
                  <thead className={theme === 'dark' ? 'bg-[#0f0f0f]' : 'bg-gray-50'}>
                    <tr>
                      <th className="text-left px-4 py-3 font-semibold">Email</th>
                      <th className="text-left px-4 py-3 font-semibold">Role</th>
                      <th className="text-left px-4 py-3 font-semibold">Status</th>
                      <th className="text-left px-4 py-3 font-semibold">Last Login</th>
                      <th className="text-left px-4 py-3 font-semibold">Created</th>
                      <th className="text-right px-4 py-3 font-semibold">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((user) => (
                      <tr key={user.id} className={theme === 'dark' ? 'border-t border-gray-800' : 'border-t border-gray-200'}>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2">
                            <Shield className="w-4 h-4 text-gray-500" />
                            <span className="font-medium">{user.email}</span>
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <RoleBadge role={user.role} />
                        </td>
                        <td className="px-4 py-3">
                          <StatusBadge status={user.status} />
                        </td>
                        <td className="px-4 py-3 text-gray-500">{formatDateTime(user.last_login_at)}</td>
                        <td className="px-4 py-3 text-gray-500">{formatDateTime(user.created_at)}</td>
                        <td className="px-4 py-3">
                          <div className="flex items-center justify-end gap-2">
                            <select
                              value={user.role}
                              onChange={async (e) => {
                                const nextRole = e.target.value as UserRole;
                                try {
                                  await updateAdminUserRole(user.id, nextRole);
                                  await load();
                                } catch (err) {
                                  setError(err instanceof Error ? err.message : 'Failed to update role');
                                }
                              }}
                              className={`px-3 py-2 rounded-lg border outline-none ${
                                theme === 'dark'
                                  ? 'bg-[#0a0a0a] border-gray-800 text-gray-200'
                                  : 'bg-white border-gray-200 text-gray-900'
                              }`}
                              title="Change role"
                            >
                              <option value="user">User</option>
                              <option value="manager">Manager</option>
                              <option value="admin">Admin</option>
                            </select>
                            {user.status === 'active' ? (
                              <button
                                type="button"
                                onClick={async () => {
                                  try {
                                    await deactivateAdminUser(user.id);
                                    await load();
                                  } catch (err) {
                                    setError(err instanceof Error ? err.message : 'Failed to deactivate');
                                  }
                                }}
                                className="inline-flex items-center gap-2 px-3 py-2 rounded-lg border border-amber-500/30 text-amber-400 hover:bg-amber-500/10 transition-all"
                                title="Deactivate user"
                              >
                                <XCircle className="w-4 h-4" />
                                Deactivate
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={async () => {
                                  try {
                                    await activateAdminUser(user.id);
                                    await load();
                                  } catch (err) {
                                    setError(err instanceof Error ? err.message : 'Failed to activate');
                                  }
                                }}
                                className="inline-flex items-center gap-2 px-3 py-2 rounded-lg border border-[#1DB954]/30 text-[#1DB954] hover:bg-[#1DB954]/10 transition-all"
                                title="Activate user"
                              >
                                <CheckCircle2 className="w-4 h-4" />
                                Activate
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                    {rows.length === 0 && (
                      <tr>
                        <td colSpan={6} className={`px-4 py-8 text-center ${headerTone}`}>
                          No users found.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

              <div className="mt-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <p className={headerTone}>
                  Total: <span className="font-semibold">{totalCount.toLocaleString()}</span>
                </p>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    disabled={!canPrev}
                    className={`px-4 py-2 rounded-lg border transition-all ${
                      !canPrev
                        ? theme === 'dark'
                          ? 'border-gray-800 text-gray-600'
                          : 'border-gray-200 text-gray-400'
                        : theme === 'dark'
                        ? 'border-gray-800 hover:bg-gray-800 text-gray-200'
                        : 'border-gray-200 hover:bg-gray-50 text-gray-900'
                    }`}
                  >
                    Prev
                  </button>
                  <span className={headerTone}>
                    Page <span className="font-semibold">{page}</span> / {totalPages}
                  </span>
                  <button
                    type="button"
                    onClick={() => setPage((p) => p + 1)}
                    disabled={!canNext}
                    className={`px-4 py-2 rounded-lg border transition-all ${
                      !canNext
                        ? theme === 'dark'
                          ? 'border-gray-800 text-gray-600'
                          : 'border-gray-200 text-gray-400'
                        : theme === 'dark'
                        ? 'border-gray-800 hover:bg-gray-800 text-gray-200'
                        : 'border-gray-200 hover:bg-gray-50 text-gray-900'
                    }`}
                  >
                    Next
                  </button>
                </div>
              </div>

              <p className={`mt-4 text-xs ${headerTone}`}>
              </p>
            </>
          )}
        </div>
      </div>
        </>
      )}

      {activeTab === 'insights' && (
        <div className="pt-2">
        {insightsLoading && (
          <div className={`p-6 rounded-2xl border ${theme === 'dark' ? 'bg-[#1a1a1a] border-gray-800' : 'bg-white border-gray-200 shadow-sm'}`}>
            Loading insights...
          </div>
        )}
        {insightsError && (
          <div className={`p-6 rounded-2xl border text-red-500 ${theme === 'dark' ? 'bg-[#1a1a1a] border-gray-800' : 'bg-white border-gray-200 shadow-sm'}`}>
            {insightsError}
          </div>
        )}

        {!insightsLoading && !insightsError && insights && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
              {[
                { label: 'Total Users', value: insights.totalUsers, icon: UsersIcon, color: '#3B82F6', suffix: '' },
                { label: 'Active Users (30d)', value: insights.activeUsers30d, icon: CheckCircle2, color: '#1DB954', suffix: '' },
                { label: 'Premium Users', value: insights.premiumUsers, icon: Crown, color: '#F59E0B', suffix: '' },
                { label: 'Conversion Rate', value: insights.conversionRatePct, icon: TrendingUp, color: '#8B5CF6', suffix: '%' },
              ].map((card) => {
                const Icon = card.icon;
                return (
                  <div
                    key={card.label}
                    className={`p-6 rounded-2xl border transition-all hover:scale-105 relative overflow-hidden ${
                      theme === 'dark'
                        ? 'bg-[#1a1a1a] border-gray-800 hover:border-gray-700'
                        : 'bg-white border-gray-200 hover:border-gray-300 shadow-sm'
                    }`}
                  >
                    <div className="absolute -top-12 -right-12 w-32 h-32 rounded-full blur-2xl opacity-30" style={{ backgroundColor: card.color }} />
                    <div className="flex items-start justify-between mb-4">
                      <div className="p-3 rounded-xl" style={{ backgroundColor: `${card.color}20` }}>
                        <Icon className="w-6 h-6" style={{ color: card.color }} />
                      </div>
                      <span className={`text-sm ${headerTone}`}>Live</span>
                    </div>
                    <h3 className={`text-3xl font-bold mb-1 ${theme === 'dark' ? 'text-white' : 'text-gray-900'}`}>
                      {typeof card.value === 'number' ? card.value.toLocaleString() : card.value}
                      {card.suffix}
                    </h3>
                    <p className={headerTone}>{card.label}</p>
                  </div>
                );
              })}
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <div className={`lg:col-span-2 p-6 rounded-2xl border ${
                theme === 'dark' ? 'bg-[#1a1a1a] border-gray-800' : 'bg-white border-gray-200 shadow-sm'
              }`}>
                <div className="flex items-end justify-between mb-4">
                  <div>
                    <h3 className="text-xl font-semibold">Daily Active Users (30d)</h3>
                    <p className={`text-sm ${headerTone}`}>Distinct listeners per day (from play events)</p>
                  </div>
                  <div className={`text-sm ${headerTone}`}>Avg completion: {insights.avgCompletionPct.toFixed(1)}%</div>
                </div>
                <ResponsiveContainer width="100%" height={260}>
                  <AreaChart data={insights.dailyActiveUsers}>
                    <defs>
                      <linearGradient id="dauFill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#1DB954" stopOpacity={0.35} />
                        <stop offset="95%" stopColor="#1DB954" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke={theme === 'dark' ? '#333' : '#e5e7eb'} />
                    <XAxis dataKey="date" stroke={theme === 'dark' ? '#666' : '#999'} style={{ fontSize: '12px' }} />
                    <YAxis stroke={theme === 'dark' ? '#666' : '#999'} style={{ fontSize: '12px' }} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: theme === 'dark' ? '#1a1a1a' : '#fff',
                        border: `1px solid ${theme === 'dark' ? '#333' : '#e5e7eb'}`,
                        borderRadius: '8px',
                        color: theme === 'dark' ? '#fff' : '#000',
                      }}
                    />
                    <Area type="monotone" dataKey="active_users" stroke="#1DB954" strokeWidth={2} fillOpacity={1} fill="url(#dauFill)" />
                  </AreaChart>
                </ResponsiveContainer>
              </div>

              <div className={`p-6 rounded-2xl border ${
                theme === 'dark' ? 'bg-[#1a1a1a] border-gray-800' : 'bg-white border-gray-200 shadow-sm'
              }`}>
                <h3 className="text-xl font-semibold mb-1">Conversion Funnel</h3>
                <p className={`text-sm ${headerTone} mb-6`}>Free â†’ Trial â†’ Premium</p>
                {([
                  { label: 'Free Users', value: insights.funnel.free, percent: 100 },
                  {
                    label: 'Trial Users',
                    value: insights.funnel.trial,
                    percent: insights.funnel.free === 0 ? 0 : Math.round((insights.funnel.trial / insights.funnel.free) * 100),
                  },
                  {
                    label: 'Premium Users',
                    value: insights.funnel.premium,
                    percent: insights.funnel.free === 0 ? 0 : Math.round((insights.funnel.premium / insights.funnel.free) * 1000) / 10,
                  },
                ] as const).map((stage, idx) => (
                  <div key={stage.label} className="mb-4">
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-sm font-medium">{stage.label}</span>
                      <span className={`text-sm ${headerTone}`}>
                        {stage.value.toLocaleString()} Â· {stage.percent}%
                      </span>
                    </div>
                    <div className={`h-3 rounded-full ${theme === 'dark' ? 'bg-gray-800' : 'bg-gray-100'} overflow-hidden`}>
                      <div
                        className="h-full rounded-full"
                        style={{
                          width: `${Math.min(stage.percent, 100)}%`,
                          background: `linear-gradient(90deg, #1DB954, ${idx === 0 ? '#1DB954' : '#3B82F6'})`,
                        }}
                      />
                    </div>
                  </div>
                ))}
                <div className={`mt-6 p-4 rounded-xl ${theme === 'dark' ? 'bg-gray-800/50' : 'bg-gray-50'}`}>
                  <div className="flex items-center justify-between text-sm">
                    <span className={headerTone}>Free â†’ Trial</span>
                    <span className="text-[#1DB954] font-medium">{insights.rates.freeToTrialPct.toFixed(1)}%</span>
                  </div>
                  <div className="flex items-center justify-between text-sm mt-2">
                    <span className={headerTone}>Trial â†’ Premium</span>
                    <span className={theme === 'dark' ? 'text-gray-300' : 'text-gray-700'}>
                      {insights.rates.trialToPremiumPct.toFixed(1)}%
                    </span>
                  </div>
                </div>
              </div>
            </div>

            <div className={`p-6 rounded-2xl border ${
              theme === 'dark' ? 'bg-[#1a1a1a] border-gray-800' : 'bg-white border-gray-200 shadow-sm'
            }`}>
              <div className="flex items-end justify-between mb-4">
                <div>
                  <h3 className="text-xl font-semibold">Estimated Revenue</h3>
                  <p className={`text-sm ${headerTone}`}>
                    Subscription price: ${insights.revenue.subscriptionPrice.toFixed(2)}
                  </p>
                </div>
                <div className="text-right">
                  <p className={`text-sm ${headerTone}`}>Total (last 180d)</p>
                  <p className="text-2xl font-bold">${insights.revenue.totalEstimatedRevenue.toLocaleString()}</p>
                </div>
              </div>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                {insights.revenue.monthly.slice(-8).map((row) => (
                  <div
                    key={row.month}
                    className={`p-4 rounded-xl ${theme === 'dark' ? 'bg-gray-800/50' : 'bg-gray-50'}`}
                  >
                    <p className={`text-xs ${headerTone}`}>{row.month}</p>
                    <p className="text-lg font-bold">${row.estimated_revenue.toLocaleString()}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
      )}
    </div>
  );
}
