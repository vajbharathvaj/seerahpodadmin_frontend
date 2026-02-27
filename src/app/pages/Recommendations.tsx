import React, { useEffect, useState } from 'react';
import { Sparkles, ChevronUp, ChevronDown, TrendingUp, Clock, Folder, Trash2 } from 'lucide-react';
import { useTheme } from '../contexts/ThemeContext';
import * as Switch from '@radix-ui/react-switch';
import {
  activateRecommendationRule,
  deactivateRecommendationRule,
  getRecommendationStats,
  listRecommendationsFeed,
  listRecommendationRules,
  reorderRecommendationRules,
  type RecommendationFeedSectionItem,
  type RecommendationRuleItem,
} from '../lib/recommendationsApi';
import { removeTrack } from '../lib/tracksApi';
import { resolveMediaUrl } from '../lib/mediaUrl';

interface RecommendationRule {
  id: string;
  rule_key: string;
  name: string;
  isActive: boolean;
  priority: number;
  description: string;
}

const normalizeRules = (items: RecommendationRuleItem[]): RecommendationRule[] => {
  return [...items]
    .sort((a, b) => a.priority - b.priority)
    .map((item) => ({
      id: item.id,
      rule_key: item.rule_key,
      name: item.name,
      isActive: item.is_active,
      priority: item.priority,
      description: item.description ?? '',
    }));
};

export function Recommendations() {
  const { theme } = useTheme();
  const [rules, setRules] = useState<RecommendationRule[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isMutating, setIsMutating] = useState(false);
  const [previewSections, setPreviewSections] = useState<RecommendationFeedSectionItem[]>([]);
  const [previewLoading, setPreviewLoading] = useState(true);
  const [previewError, setPreviewError] = useState<string | null>(null);
  const [selectedPreviewRuleKey, setSelectedPreviewRuleKey] = useState<string>('');
  const [deletingTrackIds, setDeletingTrackIds] = useState<string[]>([]);
  const [stats, setStats] = useState({
    activeRules: 0,
    clickThroughRate: 0,
    avgListenMinutes: 0,
  });

  const loadStats = async () => {
    const statsPayload = await getRecommendationStats(30);
    setStats({
      activeRules: statsPayload.active_rules,
      clickThroughRate: statsPayload.click_through_rate,
      avgListenMinutes: statsPayload.avg_listen_minutes,
    });
  };

  const loadPreview = async () => {
    setPreviewLoading(true);
    setPreviewError(null);
    try {
      const sections = await listRecommendationsFeed();
      setPreviewSections(sections);
      if (sections.length > 0 && !sections.some((section) => section.rule_key === selectedPreviewRuleKey)) {
        setSelectedPreviewRuleKey(sections[0].rule_key);
      }
    } catch (err) {
      setPreviewError(err instanceof Error ? err.message : 'Failed to load recommendation preview.');
    } finally {
      setPreviewLoading(false);
    }
  };

  useEffect(() => {
    let mounted = true;

    const load = async () => {
      setIsLoading(true);
      setError(null);
      try {
        const [data, sections, statsPayload] = await Promise.all([
          listRecommendationRules(),
          listRecommendationsFeed(),
          getRecommendationStats(30),
        ]);
        if (mounted) {
          setRules(normalizeRules(data));
          setStats({
            activeRules: statsPayload.active_rules,
            clickThroughRate: statsPayload.click_through_rate,
            avgListenMinutes: statsPayload.avg_listen_minutes,
          });
          setPreviewSections(sections);
          if (sections.length > 0 && !sections.some((section) => section.rule_key === selectedPreviewRuleKey)) {
            setSelectedPreviewRuleKey(sections[0].rule_key);
          }
          setPreviewError(null);
          setPreviewLoading(false);
        }
      } catch (err) {
        if (mounted) {
          setError(err instanceof Error ? err.message : 'Failed to load recommendation rules.');
          setPreviewLoading(false);
        }
      } finally {
        if (mounted) {
          setIsLoading(false);
        }
      }
    };

    load();
    return () => {
      mounted = false;
    };
  }, []);

  const toggleRule = async (id: string) => {
    const current = rules.find((rule) => rule.id === id);
    if (!current || isMutating) {
      return;
    }

    const previousRules = rules;
    const nextActive = !current.isActive;

    setIsMutating(true);
    setError(null);
    setRules((existing) =>
      existing.map((rule) =>
        rule.id === id
          ? {
              ...rule,
              isActive: nextActive,
            }
          : rule,
      ),
    );

    try {
      if (nextActive) {
        await activateRecommendationRule(id);
      } else {
        await deactivateRecommendationRule(id);
      }
      await loadStats();
      await loadPreview();
    } catch (err) {
      setRules(previousRules);
      setError(err instanceof Error ? err.message : 'Failed to update recommendation rule.');
    } finally {
      setIsMutating(false);
    }
  };

  const movePriority = async (id: string, direction: 'up' | 'down') => {
    if (isMutating) {
      return;
    }

    const index = rules.findIndex((rule) => rule.id === id);
    if (
      (direction === 'up' && index === 0) ||
      (direction === 'down' && index === rules.length - 1) ||
      index < 0
    ) {
      return;
    }

    const reordered = [...rules];
    const targetIndex = direction === 'up' ? index - 1 : index + 1;
    [reordered[index], reordered[targetIndex]] = [reordered[targetIndex], reordered[index]];
    const orderedIds = reordered.map((rule) => rule.id);
    const previousRules = rules;

    setIsMutating(true);
    setError(null);
    setRules(
      reordered.map((rule, idx) => ({
        ...rule,
        priority: idx + 1,
      })),
    );

    try {
      const updated = await reorderRecommendationRules(orderedIds);
      setRules(normalizeRules(updated));
      await loadPreview();
    } catch (err) {
      setRules(previousRules);
      setError(err instanceof Error ? err.message : 'Failed to reorder recommendation rules.');
    } finally {
      setIsMutating(false);
    }
  };

  const getIcon = (ruleKey: string) => {
    if (ruleKey === 'top_played') {
      return <TrendingUp className="w-5 h-5" />;
    }
    if (ruleKey === 'recently_added') {
      return <Clock className="w-5 h-5" />;
    }
    return <Folder className="w-5 h-5" />;
  };

  const selectedSection = previewSections.find((section) => section.rule_key === selectedPreviewRuleKey);
  const previewCards = previewSections
    .slice()
    .sort((a, b) => a.priority - b.priority)
    .map((section) => ({
      ruleKey: section.rule_key,
      title: section.name,
      subtitle: `${section.track_count} tracks`,
    }));

  const renderCardArtwork = (ruleKey: string) => {
    const section = previewSections.find((item) => item.rule_key === ruleKey);
    const covers = (section?.tracks ?? [])
      .map((track) => track.cover_image_url)
      .filter((url): url is string => Boolean(url))
      .slice(0, 4);

    return (
      <div className="w-full aspect-square rounded-lg overflow-hidden grid grid-cols-2 grid-rows-2 gap-1 bg-black/10 p-1">
        {[0, 1, 2, 3].map((index) => {
          const coverUrl = resolveMediaUrl(covers[index]);
          if (coverUrl) {
            return (
              <img
                key={`${ruleKey}-cover-${index}`}
                src={coverUrl}
                alt={`${ruleKey}-cover-${index + 1}`}
                className="w-full h-full object-cover rounded-md"
              />
            );
          }
          return (
            <div
              key={`${ruleKey}-placeholder-${index}`}
              className={`w-full h-full rounded-md flex items-center justify-center ${
                theme === 'dark'
                  ? 'bg-gradient-to-br from-[#1DB954]/30 to-[#169c46]/20'
                  : 'bg-gradient-to-br from-[#1DB954]/25 to-[#169c46]/15'
              }`}
            >
              <span className={theme === 'dark' ? 'text-white/80' : 'text-[#127a38]'}>
                {getIcon(ruleKey)}
              </span>
            </div>
          );
        })}
      </div>
    );
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold mb-2">Recommendation Engine</h1>
        <p className={theme === 'dark' ? 'text-gray-400' : 'text-gray-600'}>
          Configure and manage content recommendation rules and algorithms.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className={`p-6 rounded-2xl border ${
          theme === 'dark'
            ? 'bg-[#1a1a1a] border-gray-800'
            : 'bg-white border-gray-200 shadow-sm'
        }`}>
          <div className="flex items-center gap-3 mb-3">
            <div className="p-2 rounded-lg bg-green-500/20">
              <Sparkles className="w-5 h-5 text-green-500" />
            </div>
            <span className={theme === 'dark' ? 'text-gray-400' : 'text-gray-600'}>Active Rules</span>
          </div>
          <p className="text-3xl font-bold">{stats.activeRules}</p>
        </div>

        <div className={`p-6 rounded-2xl border ${
          theme === 'dark'
            ? 'bg-[#1a1a1a] border-gray-800'
            : 'bg-white border-gray-200 shadow-sm'
        }`}>
          <div className="flex items-center gap-3 mb-3">
            <div className="p-2 rounded-lg bg-blue-500/20">
              <TrendingUp className="w-5 h-5 text-blue-500" />
            </div>
            <span className={theme === 'dark' ? 'text-gray-400' : 'text-gray-600'}>Click-through Rate</span>
          </div>
          <p className="text-3xl font-bold">{stats.clickThroughRate}%</p>
        </div>

        <div className={`p-6 rounded-2xl border ${
          theme === 'dark'
            ? 'bg-[#1a1a1a] border-gray-800'
            : 'bg-white border-gray-200 shadow-sm'
        }`}>
          <div className="flex items-center gap-3 mb-3">
            <div className="p-2 rounded-lg bg-purple-500/20">
              <Clock className="w-5 h-5 text-purple-500" />
            </div>
            <span className={theme === 'dark' ? 'text-gray-400' : 'text-gray-600'}>Avg. Listen Time</span>
          </div>
          <p className="text-3xl font-bold">{stats.avgListenMinutes}m</p>
        </div>
      </div>

      <div className={`rounded-2xl border overflow-hidden ${
        theme === 'dark' ? 'bg-[#1a1a1a] border-gray-800' : 'bg-white border-gray-200 shadow-sm'
      }`}>
        <div className="p-6 border-b border-current border-opacity-10">
          <h2 className="text-xl font-semibold">Recommendation Rules</h2>
          <p className={`text-sm mt-1 ${theme === 'dark' ? 'text-gray-400' : 'text-gray-600'}`}>
            Rules are applied in priority order.
          </p>
        </div>

        {isLoading && (
          <div className="p-6 text-sm text-gray-500">Loading recommendation rules...</div>
        )}

        {!isLoading && error && (
          <div className="p-6 text-sm text-red-500">{error}</div>
        )}

        {!isLoading && !error && (
          <div className="divide-y divide-current divide-opacity-10">
            {rules.map((rule, index) => (
              <div
                key={rule.id}
                className={`p-6 transition-colors ${
                  theme === 'dark' ? 'hover:bg-gray-800/50' : 'hover:bg-gray-50'
                }`}
              >
                <div className="flex items-start gap-4">
                  <div className={`flex-shrink-0 w-12 h-12 rounded-xl flex items-center justify-center font-bold ${
                    rule.isActive
                      ? 'bg-[#1DB954]/20 text-[#1DB954]'
                      : theme === 'dark'
                      ? 'bg-gray-800 text-gray-500'
                      : 'bg-gray-100 text-gray-400'
                  }`}>
                    {rule.priority}
                  </div>

                  <div className={`flex-shrink-0 p-3 rounded-xl ${
                    rule.isActive
                      ? 'bg-blue-500/20 text-blue-500'
                      : theme === 'dark'
                      ? 'bg-gray-800 text-gray-500'
                      : 'bg-gray-100 text-gray-400'
                  }`}>
                    {getIcon(rule.rule_key)}
                  </div>

                  <div className="flex-1 min-w-0">
                    <h3 className="font-semibold text-lg mb-1">{rule.name}</h3>
                    <p className={`text-sm ${theme === 'dark' ? 'text-gray-400' : 'text-gray-600'}`}>
                      {rule.description}
                    </p>
                    <span className={`inline-block mt-2 px-3 py-1 rounded-full text-xs ${
                      theme === 'dark' ? 'bg-gray-800 text-gray-400' : 'bg-gray-100 text-gray-600'
                    }`}>
                      {rule.rule_key}
                    </span>
                  </div>

                  <div className="flex items-center gap-3">
                    <div className="flex flex-col gap-1">
                      <button
                        onClick={() => movePriority(rule.id, 'up')}
                        disabled={index === 0 || isMutating}
                        className={`p-1 rounded transition-all ${
                          index === 0 || isMutating
                            ? 'opacity-30 cursor-not-allowed'
                            : theme === 'dark'
                            ? 'hover:bg-gray-700'
                            : 'hover:bg-gray-200'
                        }`}
                      >
                        <ChevronUp className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => movePriority(rule.id, 'down')}
                        disabled={index === rules.length - 1 || isMutating}
                        className={`p-1 rounded transition-all ${
                          index === rules.length - 1 || isMutating
                            ? 'opacity-30 cursor-not-allowed'
                            : theme === 'dark'
                            ? 'hover:bg-gray-700'
                            : 'hover:bg-gray-200'
                        }`}
                      >
                        <ChevronDown className="w-4 h-4" />
                      </button>
                    </div>

                    <Switch.Root
                      checked={rule.isActive}
                      disabled={isMutating}
                      onCheckedChange={() => toggleRule(rule.id)}
                      className={`w-11 h-6 rounded-full relative transition-colors ${
                        rule.isActive ? 'bg-[#1DB954]' : theme === 'dark' ? 'bg-gray-700' : 'bg-gray-300'
                      } ${isMutating ? 'opacity-70 cursor-not-allowed' : ''}`}
                    >
                      <Switch.Thumb className="block w-5 h-5 bg-white rounded-full transition-transform translate-x-0.5 data-[state=checked]:translate-x-[22px]" />
                    </Switch.Root>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className={`p-6 rounded-2xl border ${
        theme === 'dark'
          ? 'bg-[#1a1a1a] border-gray-800'
          : 'bg-white border-gray-200 shadow-sm'
      }`}>
        <h2 className="text-xl font-semibold mb-4">Recommendation Preview</h2>
        <p className={`mb-6 ${theme === 'dark' ? 'text-gray-400' : 'text-gray-600'}`}>
          Click a recommendation card to preview the songs.
        </p>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
          {previewCards.map((card) => {
            const isSelected = selectedPreviewRuleKey === card.ruleKey;
            return (
              <button
                key={card.ruleKey}
                type="button"
                onClick={() => setSelectedPreviewRuleKey(card.ruleKey)}
                className={`p-4 rounded-xl border text-left transition-all ${
                  isSelected
                    ? 'border-[#1DB954] ring-2 ring-[#1DB954]/20'
                    : theme === 'dark'
                    ? 'bg-gray-800/50 border-gray-700 hover:border-[#1DB954]'
                    : 'bg-gray-50 border-gray-200 hover:border-[#1DB954]'
                }`}
              >
                <div className="mb-3">{renderCardArtwork(card.ruleKey)}</div>
                <p className="font-medium mb-1">{card.title}</p>
                <p className={`text-sm ${theme === 'dark' ? 'text-gray-400' : 'text-gray-600'}`}>
                  {card.subtitle}
                </p>
              </button>
            );
          })}
        </div>

        <div className={`rounded-xl border ${
          theme === 'dark' ? 'border-gray-700 bg-[#111111]' : 'border-gray-200 bg-gray-50'
        }`}>
          {previewLoading && (
            <div className="p-5 text-sm text-gray-500">Loading preview songs...</div>
          )}

          {!previewLoading && previewError && (
            <div className="p-5 text-sm text-red-500">{previewError}</div>
          )}

          {!previewLoading && !previewError && !selectedSection && (
            <div className="p-5 text-sm text-gray-500">Select a recommendation card to view songs.</div>
          )}

          {!previewLoading && !previewError && selectedSection && (
            <div>
              <div className={`px-5 py-4 border-b ${
                theme === 'dark' ? 'border-gray-700' : 'border-gray-200'
              }`}>
                <h3 className="font-semibold">{selectedSection.name} Songs</h3>
                <p className={`text-sm ${theme === 'dark' ? 'text-gray-400' : 'text-gray-600'}`}>
                  {selectedSection.track_count} songs available
                </p>
              </div>

              {selectedSection.tracks.length === 0 && (
                <div className="p-5 text-sm text-gray-500">No songs found for this recommendation.</div>
              )}

              {selectedSection.tracks.length > 0 && (
                <div className="divide-y divide-current divide-opacity-10">
                  {selectedSection.tracks.map((track, index) => (
                    <div key={track.id} className="px-5 py-4 flex items-center gap-4">
                      <div className={`w-8 h-8 rounded-lg flex items-center justify-center text-xs font-semibold ${
                        theme === 'dark' ? 'bg-gray-800 text-gray-300' : 'bg-white text-gray-700'
                      }`}>
                        {index + 1}
                      </div>
                      <img
                        src={resolveMediaUrl(track.cover_image_url) || 'https://dummyimage.com/64x64/1db954/ffffff&text=SP'}
                        alt={track.title}
                        className="w-12 h-12 rounded-lg object-cover"
                        onError={(event) => {
                          event.currentTarget.onerror = null;
                          event.currentTarget.src = 'https://dummyimage.com/64x64/1db954/ffffff&text=SP';
                        }}
                      />
                      <div className="min-w-0 flex-1">
                        <p className="font-medium truncate">{track.title}</p>
                        <p className={`text-sm truncate ${theme === 'dark' ? 'text-gray-400' : 'text-gray-600'}`}>
                          {track.speaker_name}
                          {track.category?.name ? ` • ${track.category.name}` : ''}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={async () => {
                          if (deletingTrackIds.includes(track.id)) {
                            return;
                          }
                          const confirmed = window.confirm(`Delete "${track.title}"?`);
                          if (!confirmed) {
                            return;
                          }

                          setDeletingTrackIds((existing) => [...existing, track.id]);
                          setPreviewError(null);
                          try {
                            await removeTrack(track.id);
                            await loadPreview();
                          } catch (err) {
                            setPreviewError(err instanceof Error ? err.message : 'Failed to delete track.');
                          } finally {
                            setDeletingTrackIds((existing) => existing.filter((id) => id !== track.id));
                          }
                        }}
                        disabled={deletingTrackIds.includes(track.id)}
                        className={`px-3 py-2 rounded-lg border text-sm transition-colors ${
                          deletingTrackIds.includes(track.id)
                            ? 'opacity-60 cursor-not-allowed'
                            : theme === 'dark'
                            ? 'border-red-900/50 text-red-300 hover:bg-red-950/40'
                            : 'border-red-200 text-red-600 hover:bg-red-50'
                        }`}
                      >
                        <span className="inline-flex items-center gap-1">
                          <Trash2 className="w-4 h-4" />
                          {deletingTrackIds.includes(track.id) ? 'Deleting...' : 'Delete'}
                        </span>
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
