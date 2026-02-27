import React, { useEffect, useMemo, useState } from 'react';
import { Lock, Crown, TrendingUp, DollarSign } from 'lucide-react';
import { useTheme } from '../contexts/ThemeContext';
import { getPremiumSettings, getPremiumSummary, type PremiumSettingsResponse, type PremiumSummaryResponse } from '../lib/premiumApi';

export function Paywall() {
  const { theme } = useTheme();
  const [summary, setSummary] = useState<PremiumSummaryResponse['stats'] | null>(null);
  const [summaryLoading, setSummaryLoading] = useState(true);
  const [summaryError, setSummaryError] = useState<string | null>(null);
  const [settings, setSettings] = useState<PremiumSettingsResponse['settings'] | null>(null);
  const [settingsError, setSettingsError] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    let alive = true;
    setSummaryLoading(true);
    setSummaryError(null);
    setSettingsError(null);

    Promise.all([
      getPremiumSummary({ signal: controller.signal }),
      getPremiumSettings({ signal: controller.signal }),
    ])
      .then(([summaryPayload, settingsPayload]) => {
        if (!alive) return;
        setSummary(summaryPayload.stats);
        setSettings(settingsPayload.settings);
      })
      .catch((err) => {
        if (!alive) return;
        const message = err instanceof Error ? err.message : 'Failed to load premium data.';
        setSummaryError(message);
        setSettingsError(message);
        setSummary(null);
        setSettings(null);
      })
      .finally(() => {
        if (!alive) return;
        setSummaryLoading(false);
      });
    return () => {
      alive = false;
      controller.abort();
    };
  }, []);

  const premiumUsersLabel = useMemo(() => {
    const value = summary?.premium_users?.value ?? 0;
    return Number(value).toLocaleString();
  }, [summary]);

  const monthlyRevenueLabel = useMemo(() => {
    const value = summary?.monthly_revenue?.value ?? 0;
    return `$${Number(value).toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`;
  }, [summary]);

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div>
        <h1 className="text-3xl font-bold mb-2">Paywall & Premium</h1>
        <p className={theme === 'dark' ? 'text-gray-400' : 'text-gray-600'}>
          Manage premium content, subscriptions, and monetization settings.
        </p>
      </div>

      {summaryLoading && (
        <div className="text-sm text-gray-500">Loading premium summary...</div>
      )}
      {!summaryLoading && summaryError && (
        <div className="text-sm text-red-500">{summaryError}</div>
      )}

      {/* Revenue Stats */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        <div className={`p-6 rounded-2xl border ${
          theme === 'dark'
            ? 'bg-[#1a1a1a] border-gray-800'
            : 'bg-white border-gray-200 shadow-sm'
        }`}>
          <div className="flex items-center gap-3 mb-3">
            <div className="p-2 rounded-lg bg-amber-500/20">
              <Crown className="w-5 h-5 text-amber-500" />
            </div>
            <span className={theme === 'dark' ? 'text-gray-400' : 'text-gray-600'}>Premium Users</span>
          </div>
          <p className="text-3xl font-bold">{premiumUsersLabel}</p>
          <p className="text-sm text-[#1DB954] mt-2">+{summary?.premium_users?.trend_pct ?? 0}% this month</p>
        </div>

        <div className={`p-6 rounded-2xl border ${
          theme === 'dark'
            ? 'bg-[#1a1a1a] border-gray-800'
            : 'bg-white border-gray-200 shadow-sm'
        }`}>
          <div className="flex items-center gap-3 mb-3">
            <div className="p-2 rounded-lg bg-green-500/20">
              <DollarSign className="w-5 h-5 text-green-500" />
            </div>
            <span className={theme === 'dark' ? 'text-gray-400' : 'text-gray-600'}>Monthly Revenue</span>
          </div>
          <p className="text-3xl font-bold">{monthlyRevenueLabel}</p>
          <p className="text-sm text-[#1DB954] mt-2">+{summary?.monthly_revenue?.trend_pct ?? 0}% this month</p>
        </div>

        <div className={`p-6 rounded-2xl border ${
          theme === 'dark'
            ? 'bg-[#1a1a1a] border-gray-800'
            : 'bg-white border-gray-200 shadow-sm'
        }`}>
          <div className="flex items-center gap-3 mb-3">
            <div className="p-2 rounded-lg bg-blue-500/20">
              <Lock className="w-5 h-5 text-blue-500" />
            </div>
            <span className={theme === 'dark' ? 'text-gray-400' : 'text-gray-600'}>Premium Content</span>
          </div>
          <p className="text-3xl font-bold">{summary?.premium_content?.value ?? 0}</p>
          <p className={`text-sm mt-2 ${theme === 'dark' ? 'text-gray-500' : 'text-gray-600'}`}>
            {summary?.premium_content?.subtitle ?? 'items locked'}
          </p>
        </div>

        <div className={`p-6 rounded-2xl border ${
          theme === 'dark'
            ? 'bg-[#1a1a1a] border-gray-800'
            : 'bg-white border-gray-200 shadow-sm'
        }`}>
          <div className="flex items-center gap-3 mb-3">
            <div className="p-2 rounded-lg bg-purple-500/20">
              <TrendingUp className="w-5 h-5 text-purple-500" />
            </div>
            <span className={theme === 'dark' ? 'text-gray-400' : 'text-gray-600'}>Conversion Rate</span>
          </div>
          <p className="text-3xl font-bold">{summary?.conversion_rate?.value ?? 0}%</p>
          <p className="text-sm text-[#1DB954] mt-2">+{summary?.conversion_rate?.trend_pct ?? 0}% this month</p>
        </div>
      </div>

      {/* Premium Configuration */}
      <div className={`p-6 rounded-2xl border ${
        theme === 'dark'
          ? 'bg-[#1a1a1a] border-gray-800'
          : 'bg-white border-gray-200 shadow-sm'
      }`}>
        <h2 className="text-xl font-semibold mb-6">Premium Configuration</h2>

        {settingsError && !summaryLoading && (
          <p className="text-sm text-red-500 mb-4">{settingsError}</p>
        )}
        
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div>
            <label className={`block mb-2 font-medium ${theme === 'dark' ? 'text-gray-300' : 'text-gray-700'}`}>
              Subscription Price (USD/month)
            </label>
            <input
              type="text"
              value={settings ? String(settings.subscription_price) : ''}
              disabled
              className={`w-full px-4 py-3 rounded-xl border outline-none transition-all ${
                theme === 'dark'
                  ? 'bg-[#0a0a0a] border-gray-700 opacity-80'
                  : 'bg-gray-50 border-gray-300 focus:border-[#1DB954]'
              }`}
            />
          </div>

          <div>
            <label className={`block mb-2 font-medium ${theme === 'dark' ? 'text-gray-300' : 'text-gray-700'}`}>
              Free Trial Period (days)
            </label>
            <input
              type="text"
              value={settings ? String(settings.free_trial_days) : ''}
              disabled
              className={`w-full px-4 py-3 rounded-xl border outline-none transition-all ${
                theme === 'dark'
                  ? 'bg-[#0a0a0a] border-gray-700 opacity-80'
                  : 'bg-gray-50 border-gray-300 focus:border-[#1DB954]'
              }`}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
