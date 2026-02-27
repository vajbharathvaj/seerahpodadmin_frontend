import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Crown, ListMusic, Music, Pause, Play, TrendingUp, Upload, Users } from 'lucide-react';
import { useTheme } from '../contexts/ThemeContext';
import { Area, AreaChart, Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { DashboardOverview, DashboardKpi, getDashboardOverview } from '../lib/dashboardApi';

const KPI_ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  total_tracks: Music,
  total_playlists: ListMusic,
  active_users: Users,
  premium_users: Crown,
};

const KPI_COLORS: Record<string, string> = {
  total_tracks: '#1DB954',
  total_playlists: '#3B82F6',
  active_users: '#F59E0B',
  premium_users: '#8B5CF6',
};

function getApiBaseUrl(): string {
  const configured = import.meta.env.VITE_API_BASE_URL as string | undefined;
  return configured ? configured.replace(/\/$/, '') : '';
}

function resolveMediaUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  if (/^https?:\/\//i.test(url)) return url;
  const base = getApiBaseUrl();
  if (!base) return url;
  return url.startsWith('/') ? `${base}${url}` : `${base}/${url}`;
}

function formatDuration(totalSeconds: number): string {
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${String(seconds).padStart(2, '0')}`;
}

function formatTrend(value: number): string {
  const sign = value > 0 ? '+' : '';
  return `${sign}${value.toFixed(1)}%`;
}

export function Dashboard() {
  const { theme } = useTheme();
  const [data, setData] = useState<DashboardOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [playingTrackId, setPlayingTrackId] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      setLoading(true);
      setError(null);
      try {
        const payload = await getDashboardOverview(30);
        if (!cancelled) {
          setData(payload);
        }
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Failed to load dashboard');
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    load();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    return () => {
      try {
        audioRef.current?.pause();
      } catch {
        // ignore
      }
      audioRef.current = null;
    };
  }, []);

  const kpis: DashboardKpi[] = useMemo(() => data?.kpis ?? [], [data]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold mb-2">Dashboard</h1>
        <p className={theme === 'dark' ? 'text-gray-400' : 'text-gray-600'}>
          Live analytics from your platform database.
        </p>
      </div>

      {loading && (
        <div className={`p-6 rounded-2xl border ${theme === 'dark' ? 'bg-[#1a1a1a] border-gray-800' : 'bg-white border-gray-200 shadow-sm'}`}>
          Loading dashboard data...
        </div>
      )}

      {error && (
        <div className={`p-6 rounded-2xl border text-red-500 ${theme === 'dark' ? 'bg-[#1a1a1a] border-gray-800' : 'bg-white border-gray-200 shadow-sm'}`}>
          {error}
        </div>
      )}

      {!loading && !error && data && (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {kpis.map((kpi) => {
              const Icon = KPI_ICONS[kpi.key] ?? Music;
              const color = KPI_COLORS[kpi.key] ?? '#1DB954';
              return (
                <div
                  key={kpi.key}
                  className={`p-6 rounded-2xl border transition-all hover:scale-105 ${
                    theme === 'dark'
                      ? 'bg-[#1a1a1a] border-gray-800 hover:border-gray-700'
                      : 'bg-white border-gray-200 hover:border-gray-300 shadow-sm'
                  }`}
                >
                  <div className="flex items-start justify-between mb-4">
                    <div className="p-3 rounded-xl" style={{ backgroundColor: `${color}20` }}>
                      <Icon className="w-6 h-6" style={{ color }} />
                    </div>
                    <div className="flex items-center gap-1 text-[#1DB954] text-sm">
                      <TrendingUp className="w-4 h-4" />
                      <span>{formatTrend(kpi.trend_pct)}</span>
                    </div>
                  </div>
                  <h3 className={`text-3xl font-bold mb-1 ${theme === 'dark' ? 'text-white' : 'text-gray-900'}`}>
                    {kpi.value.toLocaleString()}
                  </h3>
                  <p className={theme === 'dark' ? 'text-gray-400' : 'text-gray-600'}>{kpi.label}</p>
                </div>
              );
            })}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className={`lg:col-span-2 p-6 rounded-2xl border ${theme === 'dark' ? 'bg-[#1a1a1a] border-gray-800' : 'bg-white border-gray-200 shadow-sm'}`}>
              <h2 className="text-xl font-semibold mb-6">Upload Activity (Last 7 Days)</h2>
              <ResponsiveContainer width="100%" height={250}>
                <BarChart data={data.upload_activity}>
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
                  <Bar dataKey="uploads" fill="#1DB954" radius={[8, 8, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>

            <div className={`p-6 rounded-2xl border ${theme === 'dark' ? 'bg-[#1a1a1a] border-gray-800' : 'bg-white border-gray-200 shadow-sm'}`}>
              <h2 className="text-xl font-semibold mb-6">Quick Stats</h2>
              <div className="space-y-4">
                <div className={`p-4 rounded-xl ${theme === 'dark' ? 'bg-gray-800/50' : 'bg-gray-50'}`}>
                  <p className={`text-sm mb-1 ${theme === 'dark' ? 'text-gray-400' : 'text-gray-600'}`}>Total Hours of Content</p>
                  <p className="text-2xl font-bold">{data.quick_stats.total_hours_content.toLocaleString()}</p>
                </div>
                <div className={`p-4 rounded-xl ${theme === 'dark' ? 'bg-gray-800/50' : 'bg-gray-50'}`}>
                  <p className={`text-sm mb-1 ${theme === 'dark' ? 'text-gray-400' : 'text-gray-600'}`}>Played Hours ({data.period_days}d)</p>
                  <p className="text-2xl font-bold">{data.quick_stats.played_hours_period.toLocaleString()}</p>
                </div>
              </div>
            </div>

            <div className={`p-6 rounded-2xl border ${theme === 'dark' ? 'bg-[#1a1a1a] border-gray-800' : 'bg-white border-gray-200 shadow-sm'}`}>
              <h2 className="text-xl font-semibold mb-6">Recently Uploaded</h2>
              <div className="space-y-3">
                {data.recent_uploads.length === 0 && (
                  <p className={theme === 'dark' ? 'text-gray-400' : 'text-gray-600'}>No uploads yet.</p>
                )}
                {data.recent_uploads.map((track) => (
                  <div
                    key={track.id}
                    className={`flex items-center gap-3 p-3 rounded-xl transition-all ${
                      theme === 'dark' ? 'hover:bg-gray-800' : 'hover:bg-gray-50'
                    }`}
                  >
                    <div className="relative w-12 h-12 rounded-lg overflow-hidden bg-gradient-to-br from-[#1DB954] to-[#1ed760] text-white">
                      <div className="absolute inset-0 flex items-center justify-center">
                        <Upload className="w-5 h-5" />
                      </div>
                      {resolveMediaUrl(track.cover_image_url) ? (
                        <img
                          src={resolveMediaUrl(track.cover_image_url) ?? undefined}
                          alt={`${track.title} cover`}
                          className="absolute inset-0 w-full h-full object-cover"
                          loading="lazy"
                          onError={(e) => {
                            // If the URL is broken/CORS-blocked, leave the gradient + icon.
                            (e.currentTarget as HTMLImageElement).style.display = 'none';
                          }}
                        />
                      ) : null}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-medium truncate">{track.title}</p>
                      <p className={`text-sm ${theme === 'dark' ? 'text-gray-400' : 'text-gray-600'}`}>{track.artist}</p>
                    </div>
                    <span className={`text-sm ${theme === 'dark' ? 'text-gray-500' : 'text-gray-500'}`}>
                      {formatDuration(track.duration_seconds)}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className={`lg:col-span-2 p-6 rounded-2xl border ${theme === 'dark' ? 'bg-[#1a1a1a] border-gray-800' : 'bg-white border-gray-200 shadow-sm'}`}>
              <h2 className="text-xl font-semibold mb-6">Top Played Tracks (Last 30 Days)</h2>
              <div className="space-y-3">
                {data.top_played.length === 0 && (
                  <p className={theme === 'dark' ? 'text-gray-400' : 'text-gray-600'}>No play data yet.</p>
                )}
                {data.top_played.map((track) => (
                  <div
                    key={track.track_id}
                    className={`flex items-center gap-4 p-4 rounded-xl transition-all ${
                      theme === 'dark' ? 'hover:bg-gray-800' : 'hover:bg-gray-50'
                    }`}
                  >
                    <div
                      className={`w-8 h-8 rounded-lg flex items-center justify-center font-bold ${
                        track.rank === 1
                          ? 'bg-[#1DB954] text-white'
                          : theme === 'dark'
                          ? 'bg-gray-800 text-gray-400'
                          : 'bg-gray-100 text-gray-600'
                      }`}
                    >
                      {track.rank}
                    </div>
                    <div className="flex-1">
                      <p className="font-medium">{track.title}</p>
                      <p className={`text-sm ${theme === 'dark' ? 'text-gray-500' : 'text-gray-500'}`}>
                        {track.speaker_name}
                      </p>
                      <p className={`text-sm ${theme === 'dark' ? 'text-gray-400' : 'text-gray-600'}`}>
                        {track.plays.toLocaleString()} plays
                      </p>
                    </div>
                    <button
                      type="button"
                      className={`p-2 rounded-full ${theme === 'dark' ? 'hover:bg-gray-700' : 'hover:bg-gray-200'}`}
                      onClick={async () => {
                        try {
                          const resolvedUrl = resolveMediaUrl(track.audio_url);
                          if (!resolvedUrl) {
                            return;
                          }

                          const isSame = playingTrackId === track.track_id;
                          if (isSame && audioRef.current) {
                            if (audioRef.current.paused) {
                              await audioRef.current.play();
                            } else {
                              audioRef.current.pause();
                              setPlayingTrackId(null);
                            }
                            return;
                          }

                          try {
                            audioRef.current?.pause();
                          } catch {
                            // ignore
                          }

                          const audio = new Audio(resolvedUrl);
                          audioRef.current = audio;
                          setPlayingTrackId(track.track_id);
                          audio.onended = () => setPlayingTrackId(null);
                          await audio.play();
                        } catch {
                          setPlayingTrackId(null);
                        }
                      }}
                      aria-label={playingTrackId === track.track_id ? 'Pause track' : 'Play track'}
                      title={playingTrackId === track.track_id ? 'Pause' : 'Play'}
                    >
                      {playingTrackId === track.track_id ? (
                        <Pause className="w-4 h-4" />
                      ) : (
                        <Play className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className={`p-6 rounded-2xl border ${theme === 'dark' ? 'bg-[#1a1a1a] border-gray-800' : 'bg-white border-gray-200 shadow-sm'}`}>
            <h2 className="text-xl font-semibold mb-6">User Engagement Trends</h2>
            <ResponsiveContainer width="100%" height={300}>
              <AreaChart data={data.engagement}>
                <defs>
                  <linearGradient id="colorPlays" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#1DB954" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="#1DB954" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="colorUsers" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#3B82F6" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="#3B82F6" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke={theme === 'dark' ? '#333' : '#e5e7eb'} />
                <XAxis dataKey="month" stroke={theme === 'dark' ? '#666' : '#999'} style={{ fontSize: '12px' }} />
                <YAxis stroke={theme === 'dark' ? '#666' : '#999'} style={{ fontSize: '12px' }} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: theme === 'dark' ? '#1a1a1a' : '#fff',
                    border: `1px solid ${theme === 'dark' ? '#333' : '#e5e7eb'}`,
                    borderRadius: '8px',
                    color: theme === 'dark' ? '#fff' : '#000',
                  }}
                />
                <Area type="monotone" dataKey="plays" stroke="#1DB954" strokeWidth={2} fillOpacity={1} fill="url(#colorPlays)" />
                <Area type="monotone" dataKey="users" stroke="#3B82F6" strokeWidth={2} fillOpacity={1} fill="url(#colorUsers)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </>
      )}
    </div>
  );
}
