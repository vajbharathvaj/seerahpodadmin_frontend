import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Eye, EyeOff, Loader2, Pause, Play, Plus, Search, Trash2, X } from 'lucide-react';
import { useNavigate } from 'react-router';
import * as Dialog from '@radix-ui/react-dialog';

import { useTheme } from '../contexts/ThemeContext';
import {
  CategoryItem,
  createCategory,
  deleteCategory,
  TrackItem,
  formatDuration,
  listCategories,
  listTracks,
  publishTrack,
  removeTrack,
  unpublishTrack,
  updateTrack,
} from '../lib/tracksApi';
import { resolveMediaUrl } from '../lib/mediaUrl';

export function AudioContent() {
  const { theme } = useTheme();
  const navigate = useNavigate();
  const [tracks, setTracks] = useState<TrackItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');
  const [pendingActionId, setPendingActionId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(50);
  const [totalCount, setTotalCount] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [categories, setCategories] = useState<CategoryItem[]>([]);
  const [isLoadingCategories, setIsLoadingCategories] = useState(true);
  const [isCreatingCategory, setIsCreatingCategory] = useState(false);
  const [deletingCategoryId, setDeletingCategoryId] = useState<string | null>(null);
  const [isCategoryModalOpen, setIsCategoryModalOpen] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState('');
  const [activeTrackId, setActiveTrackId] = useState<string | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const loadTracks = async (page = currentPage, query = searchQuery) => {
    setIsLoading(true);
    setErrorMessage('');
    try {
      const response = await listTracks({ page, pageSize, query });
      setTracks(response.results ?? []);
      setTotalCount(response.total_count ?? 0);
      setTotalPages(response.total_pages ?? 1);
      setCurrentPage(response.page ?? 1);
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : 'Unable to load tracks.');
    } finally {
      setIsLoading(false);
    }
  };

  const loadCategories = async () => {
    setIsLoadingCategories(true);
    try {
      const data = await listCategories();
      setCategories(data);
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : 'Unable to load categories.');
    } finally {
      setIsLoadingCategories(false);
    }
  };

  useEffect(() => {
    void loadTracks();
    void loadCategories();
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadTracks(1, searchQuery);
    }, 350);
    return () => window.clearTimeout(timer);
  }, [searchQuery]);

  useEffect(() => {
    void loadTracks(1, searchQuery);
  }, [pageSize]);

  useEffect(() => {
    return () => {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
    };
  }, []);

  const totalTracks = tracks.length;
  const publishedCount = useMemo(
    () => tracks.filter((track) => track.status === 'published').length,
    [tracks],
  );
  const premiumCount = useMemo(
    () => tracks.filter((track) => track.is_premium).length,
    [tracks],
  );
  const hiddenCount = useMemo(
    () => tracks.filter((track) => track.visibility === 'hidden').length,
    [tracks],
  );

  const onTogglePublished = async (track: TrackItem) => {
    setPendingActionId(track.id);
    try {
      const updated =
        track.status === 'published'
          ? await unpublishTrack(track.id)
          : await publishTrack(track.id);
      setTracks((prev) => prev.map((item) => (item.id === updated.id ? updated : item)));
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : 'Unable to update status.');
    } finally {
      setPendingActionId(null);
    }
  };

  const onToggleVisibility = async (track: TrackItem) => {
    setPendingActionId(track.id);
    try {
      const updated = await updateTrack(track.id, {
        visibility: track.visibility === 'public' ? 'hidden' : 'public',
      });
      setTracks((prev) => prev.map((item) => (item.id === updated.id ? updated : item)));
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : 'Unable to update visibility.');
    } finally {
      setPendingActionId(null);
    }
  };

  const onDeleteTrack = async (trackId: string) => {
    if (activeTrackId === trackId && audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
      setActiveTrackId(null);
      setIsPlaying(false);
    }

    setPendingActionId(trackId);
    try {
      await removeTrack(trackId);
      setTracks((prev) => prev.filter((track) => track.id !== trackId));
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : 'Unable to delete track.');
    } finally {
      setPendingActionId(null);
    }
  };

  const onCreateCategory = async () => {
    const categoryName = newCategoryName.trim();
    if (!categoryName) {
      setErrorMessage('Category name cannot be empty.');
      return;
    }

    setIsCreatingCategory(true);
    setErrorMessage('');
    try {
      await createCategory(categoryName);
      await loadCategories();
      setNewCategoryName('');
      setIsCategoryModalOpen(false);
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : 'Unable to create category.');
    } finally {
      setIsCreatingCategory(false);
    }
  };

  const onDeleteCategory = async (categoryId: string) => {
    setDeletingCategoryId(categoryId);
    try {
      await deleteCategory(categoryId);
      await loadCategories();
      await loadTracks(currentPage, searchQuery);
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : 'Unable to delete category.');
    } finally {
      setDeletingCategoryId(null);
    }
  };

  const onTogglePlay = async (track: TrackItem) => {
    const previewSource = resolveMediaUrl(track.audio_url);
    if (!previewSource) {
      setErrorMessage('This track has no audio URL.');
      return;
    }

    if (activeTrackId === track.id && audioRef.current) {
      if (isPlaying) {
        audioRef.current.pause();
        setIsPlaying(false);
      } else {
        try {
          await audioRef.current.play();
          setIsPlaying(true);
        } catch {
          setErrorMessage('Unable to play this audio track.');
        }
      }
      return;
    }

    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
    }

    const audio = new Audio(previewSource);
    audio.onended = () => {
      setIsPlaying(false);
      setActiveTrackId(null);
      audioRef.current = null;
    };
    audio.onpause = () => {
      setIsPlaying(false);
    };
    audio.onplay = () => {
      setIsPlaying(true);
    };
    audio.onerror = () => {
      setErrorMessage('Unable to play this audio track.');
      setIsPlaying(false);
      setActiveTrackId(null);
      audioRef.current = null;
    };

    audioRef.current = audio;
    setActiveTrackId(track.id);
    try {
      await audio.play();
      setIsPlaying(true);
    } catch {
      setErrorMessage('Unable to play this audio track.');
      setIsPlaying(false);
      setActiveTrackId(null);
      audioRef.current = null;
    }
  };

  return (
    <div className="space-y-6">
      <div
        className={`rounded-2xl border p-6 md:p-8 ${
          theme === 'dark'
            ? 'bg-gradient-to-br from-[#1a1a1a] to-[#121212] border-gray-800'
            : 'bg-gradient-to-br from-white to-gray-50 border-gray-200 shadow-sm'
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
          <div>
            <h1 className="text-3xl font-bold mb-2">Audio Content Management</h1>
            <p className={theme === 'dark' ? 'text-gray-400' : 'text-gray-600'}>
              Manage your audio library, track visibility, and publish status.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Dialog.Root open={isCategoryModalOpen} onOpenChange={setIsCategoryModalOpen}>
              <Dialog.Trigger asChild>
                <button
                  className={`px-5 py-3 rounded-xl font-medium transition-all ${
                    theme === 'dark'
                      ? 'bg-gray-800 hover:bg-gray-700'
                      : 'bg-gray-200 hover:bg-gray-300'
                  }`}
                >
                  Create Category
                </button>
              </Dialog.Trigger>
              <Dialog.Portal>
                <Dialog.Overlay className="fixed inset-0 bg-black/60 backdrop-blur-sm z-40" />
                <Dialog.Content
                  className={`fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-full max-w-xl rounded-2xl p-8 z-50 ${
                    theme === 'dark' ? 'bg-[#1a1a1a] border border-gray-800' : 'bg-white border border-gray-200'
                  }`}
                >
                  <div className="flex items-center justify-between mb-6">
                    <Dialog.Title className="text-2xl font-bold">Create Category</Dialog.Title>
                    <Dialog.Close asChild>
                      <button
                        className={`p-2 rounded-lg transition-all ${
                          theme === 'dark' ? 'hover:bg-gray-800' : 'hover:bg-gray-100'
                        }`}
                      >
                        <X className="w-5 h-5" />
                      </button>
                    </Dialog.Close>
                  </div>

                  <div className="space-y-5">
                    <div>
                      <label className={`block mb-2 font-medium ${theme === 'dark' ? 'text-gray-300' : 'text-gray-700'}`}>
                        Category Name *
                      </label>
                      <input
                        value={newCategoryName}
                        onChange={(e) => setNewCategoryName(e.target.value)}
                        placeholder="Enter category name"
                        className={`w-full px-4 py-3 rounded-xl border outline-none transition-all ${
                          theme === 'dark'
                            ? 'bg-[#0a0a0a] border-gray-700 focus:border-[#1DB954]'
                            : 'bg-gray-50 border-gray-300 focus:border-[#1DB954]'
                        }`}
                      />
                    </div>

                    <div className="flex gap-3">
                      <button
                        onClick={onCreateCategory}
                        disabled={isCreatingCategory}
                        className="flex-1 bg-[#1DB954] hover:bg-[#1ed760] text-white py-3 rounded-xl font-medium transition-all disabled:opacity-70"
                      >
                        {isCreatingCategory ? 'Creating...' : 'Create Category'}
                      </button>
                      <Dialog.Close asChild>
                        <button
                          className={`flex-1 py-3 rounded-xl font-medium transition-all ${
                            theme === 'dark'
                              ? 'bg-gray-800 hover:bg-gray-700'
                              : 'bg-gray-200 hover:bg-gray-300'
                          }`}
                        >
                          Cancel
                        </button>
                      </Dialog.Close>
                    </div>
                  </div>
                </Dialog.Content>
              </Dialog.Portal>
            </Dialog.Root>
            <button
              onClick={() => navigate('/audio/new')}
              className="flex items-center gap-2 bg-[#1DB954] hover:bg-[#1ed760] text-white px-6 py-3 rounded-xl font-medium transition-all"
            >
              <Plus className="w-5 h-5" />
              Add Track
            </button>
          </div>
        </div>

        <div className="mb-6">
          <p className={`text-xs uppercase tracking-wide mb-3 ${theme === 'dark' ? 'text-gray-500' : 'text-gray-500'}`}>
            Categories
          </p>
          <div className="flex flex-wrap gap-4">
            {isLoadingCategories && (
              <div
                className={`rounded-2xl border px-5 py-3 text-sm ${
                  theme === 'dark' ? 'border-gray-800 bg-[#0f0f0f] text-gray-400' : 'border-gray-200 bg-white text-gray-500'
                }`}
              >
                Loading categories...
              </div>
            )}
            {!isLoadingCategories && categories.length === 0 && (
              <div
                className={`rounded-2xl border px-5 py-3 text-sm ${
                  theme === 'dark' ? 'border-gray-800 bg-[#0f0f0f] text-gray-400' : 'border-gray-200 bg-white text-gray-500'
                }`}
              >
                No categories yet
              </div>
            )}
            {!isLoadingCategories &&
              categories.map((category) => (
                <div
                  key={category.id}
                  className={`rounded-2xl border px-5 py-3 text-sm font-medium flex items-center gap-3 ${
                    theme === 'dark' ? 'border-gray-800 bg-[#0f0f0f] text-gray-200' : 'border-gray-200 bg-white text-gray-700'
                  }`}
                >
                  <span>{category.name}</span>
                  <button
                    type="button"
                    disabled={deletingCategoryId === category.id}
                    onClick={() => onDeleteCategory(category.id)}
                    className="text-red-500 hover:text-red-400 transition-colors"
                    aria-label={`Delete ${category.name}`}
                    title={`Delete ${category.name}`}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className={`rounded-xl border p-4 ${theme === 'dark' ? 'border-gray-800 bg-[#0f0f0f]' : 'border-gray-200 bg-white'}`}>
            <p className="text-xs uppercase tracking-wide text-gray-500">Total Tracks</p>
            <p className="text-2xl font-semibold mt-2">{totalTracks}</p>
          </div>
          <div className={`rounded-xl border p-4 ${theme === 'dark' ? 'border-gray-800 bg-[#0f0f0f]' : 'border-gray-200 bg-white'}`}>
            <p className="text-xs uppercase tracking-wide text-gray-500">Published</p>
            <p className="text-2xl font-semibold mt-2 text-[#1DB954]">{publishedCount}</p>
          </div>
          <div className={`rounded-xl border p-4 ${theme === 'dark' ? 'border-gray-800 bg-[#0f0f0f]' : 'border-gray-200 bg-white'}`}>
            <p className="text-xs uppercase tracking-wide text-gray-500">Premium / Hidden</p>
            <p className="text-2xl font-semibold mt-2">{premiumCount} / {hiddenCount}</p>
          </div>
        </div>
      </div>

      {errorMessage && (
        <div
          className={`rounded-lg px-4 py-3 text-sm ${
            theme === 'dark'
              ? 'bg-red-500/10 text-red-300 border border-red-500/20'
              : 'bg-red-50 text-red-700 border border-red-200'
          }`}
        >
          {errorMessage}
        </div>
      )}

      <div className="flex items-center justify-between gap-4">
        <div className="relative w-full max-w-md">
          <Search className={`absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 ${theme === 'dark' ? 'text-gray-500' : 'text-gray-400'}`} />
          <input
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search title, speaker, or category"
            className={`w-full pl-10 pr-4 py-2.5 rounded-xl border outline-none transition-all ${
              theme === 'dark'
                ? 'bg-[#121212] border-gray-800 focus:border-[#1DB954]'
                : 'bg-white border-gray-300 focus:border-[#1DB954]'
            }`}
          />
        </div>
        <button
          onClick={() => void loadTracks(currentPage, searchQuery)}
          className={`px-4 py-2.5 rounded-xl font-medium transition-all ${
            theme === 'dark' ? 'bg-gray-800 hover:bg-gray-700' : 'bg-gray-200 hover:bg-gray-300'
          }`}
        >
          Refresh
        </button>
      </div>

      <div
        className={`rounded-2xl border overflow-hidden ${
          theme === 'dark' ? 'bg-[#1a1a1a] border-gray-800' : 'bg-white border-gray-200 shadow-sm'
        }`}
      >
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr
                className={`border-b ${
                  theme === 'dark' ? 'border-gray-800 bg-gray-800/50' : 'border-gray-200 bg-gray-50'
                }`}
              >
                <th className="px-6 py-4 text-left font-semibold">Cover</th>
                <th className="px-6 py-4 text-left font-semibold">Title</th>
                <th className="px-6 py-4 text-left font-semibold">Speaker</th>
                <th className="px-6 py-4 text-left font-semibold">Category</th>
                <th className="px-6 py-4 text-left font-semibold">Duration</th>
                <th className="px-6 py-4 text-left font-semibold">Preview</th>
                <th className="px-6 py-4 text-left font-semibold">Status</th>
                <th className="px-6 py-4 text-left font-semibold">Visibility</th>
                <th className="px-6 py-4 text-left font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody>
              {isLoading && (
                <tr>
                  <td colSpan={9} className="px-6 py-12 text-center">
                    <div className="inline-flex items-center gap-2 text-gray-500">
                      <Loader2 className="w-5 h-5 animate-spin" />
                      Loading tracks...
                    </div>
                  </td>
                </tr>
              )}

              {!isLoading && tracks.length === 0 && (
                <tr>
                  <td colSpan={9} className="px-6 py-12 text-center text-gray-500">
                    No tracks found for your current filters.
                  </td>
                </tr>
              )}

              {!isLoading &&
                tracks.map((track) => {
                  const isBusy = pendingActionId === track.id;
                  return (
                    <tr
                      key={track.id}
                      className={`border-b transition-colors ${
                        theme === 'dark'
                          ? 'border-gray-800 hover:bg-gray-800/50'
                          : 'border-gray-200 hover:bg-gray-50'
                      }`}
                    >
                      <td className="px-6 py-4">
                        <CoverMediaThumb
                          title={track.title}
                          imageUrl={resolveMediaUrl(track.cover_image_url)}
                          videoUrl={resolveMediaUrl(track.video_url)}
                        />
                      </td>
                      <td className="px-6 py-4">
                        <div>
                          <p className="font-medium">{track.title}</p>
                          {track.description && (
                            <p className={`text-xs mt-1 line-clamp-1 ${theme === 'dark' ? 'text-gray-500' : 'text-gray-500'}`}>
                              {track.description}
                            </p>
                          )}
                          {track.is_premium && (
                            <span className="inline-flex items-center gap-1 text-xs bg-amber-500/20 text-amber-500 px-2 py-0.5 rounded-full mt-1">
                              Premium
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-6 py-4">{track.speaker_name}</td>
                      <td className="px-6 py-4">
                        <span
                          className={`px-3 py-1 rounded-full text-sm ${
                            theme === 'dark' ? 'bg-gray-800 text-gray-300' : 'bg-gray-100 text-gray-700'
                          }`}
                        >
                          {track.category?.name ?? 'Uncategorized'}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-gray-500">{formatDuration(track.duration_seconds)}</td>
                      <td className="px-6 py-4">
                        <button
                          type="button"
                          onClick={() => onTogglePlay(track)}
                          className={`p-2 rounded-lg transition-all ${
                            theme === 'dark' ? 'hover:bg-gray-700' : 'hover:bg-gray-200'
                          } ${activeTrackId === track.id && isPlaying ? 'text-[#1DB954]' : ''}`}
                          aria-label={activeTrackId === track.id && isPlaying ? 'Pause track' : 'Play track'}
                          title={activeTrackId === track.id && isPlaying ? 'Pause' : 'Play'}
                        >
                          {activeTrackId === track.id && isPlaying ? (
                            <Pause className="w-4 h-4" />
                          ) : (
                            <Play className="w-4 h-4" />
                          )}
                        </button>
                      </td>
                      <td className="px-6 py-4">
                        <button
                          disabled={isBusy}
                          onClick={() => onTogglePublished(track)}
                          className={`flex items-center gap-1 px-3 py-1 rounded-full text-sm transition-all ${
                            track.status === 'published'
                              ? 'bg-[#1DB954]/20 text-[#1DB954]'
                              : 'bg-orange-500/20 text-orange-500'
                          }`}
                        >
                          {track.status === 'published' ? (
                            <Check className="w-3 h-3" />
                          ) : (
                            <X className="w-3 h-3" />
                          )}
                          {track.status === 'published' ? 'Published' : 'Draft'}
                        </button>
                      </td>
                      <td className="px-6 py-4">
                        <button
                          disabled={isBusy}
                          onClick={() => onToggleVisibility(track)}
                          className={`p-2 rounded-lg transition-all ${
                            theme === 'dark' ? 'hover:bg-gray-700' : 'hover:bg-gray-200'
                          }`}
                        >
                          {track.visibility === 'public' ? (
                            <Eye className="w-5 h-5 text-[#1DB954]" />
                          ) : (
                            <EyeOff className="w-5 h-5 text-gray-500" />
                          )}
                        </button>
                      </td>
                      <td className="px-6 py-4">
                        <button
                          disabled={isBusy}
                          onClick={() => onDeleteTrack(track.id)}
                          className="p-2 rounded-lg hover:bg-red-500/10 text-red-500 transition-all"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
            </tbody>
          </table>
        </div>
      </div>

      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <p className={`text-sm ${theme === 'dark' ? 'text-gray-400' : 'text-gray-600'}`}>
            Showing up to {pageSize} tracks per page. Total: {totalCount}
          </p>
          <select
            value={pageSize}
            onChange={(e) => setPageSize(Number(e.target.value))}
            className={`px-3 py-2 rounded-lg text-sm border outline-none transition-all ${
              theme === 'dark'
                ? 'bg-[#121212] border-gray-700 text-gray-200'
                : 'bg-white border-gray-300 text-gray-700'
            }`}
          >
            <option value={10}>10</option>
            <option value={20}>20</option>
            <option value={50}>50</option>
          </select>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={currentPage <= 1 || isLoading}
            onClick={() => void loadTracks(currentPage - 1, searchQuery)}
            className={`px-4 py-2 rounded-lg transition-all ${
              theme === 'dark' ? 'bg-gray-800 hover:bg-gray-700' : 'bg-gray-200 hover:bg-gray-300'
            } disabled:opacity-50`}
          >
            Previous
          </button>
          <span className={`text-sm min-w-20 text-center ${theme === 'dark' ? 'text-gray-300' : 'text-gray-700'}`}>
            {currentPage} / {totalPages}
          </span>
          <button
            type="button"
            disabled={currentPage >= totalPages || isLoading}
            onClick={() => void loadTracks(currentPage + 1, searchQuery)}
            className={`px-4 py-2 rounded-lg transition-all ${
              theme === 'dark' ? 'bg-gray-800 hover:bg-gray-700' : 'bg-gray-200 hover:bg-gray-300'
            } disabled:opacity-50`}
          >
            Next
          </button>
        </div>
      </div>
    </div>
  );
}

interface CoverMediaThumbProps {
  title: string;
  imageUrl: string | null;
  videoUrl: string | null;
}

function CoverMediaThumb({ title, imageUrl, videoUrl }: CoverMediaThumbProps) {
  const [imageFailed, setImageFailed] = useState(false);
  const [videoFailed, setVideoFailed] = useState(false);

  const canShowImage = Boolean(imageUrl) && !imageFailed;
  const canShowVideo = Boolean(videoUrl) && !videoFailed;

  return (
    <div className="w-12 h-12 rounded-xl overflow-hidden bg-gradient-to-br from-[#1DB954]/25 to-[#1ed760]/10 flex items-center justify-center">
      {canShowImage ? (
        <img
          src={imageUrl ?? undefined}
          alt={title}
          className="w-full h-full object-cover"
          onError={() => setImageFailed(true)}
        />
      ) : canShowVideo ? (
        <video
          src={videoUrl ?? undefined}
          className="w-full h-full object-cover"
          muted
          autoPlay
          loop
          playsInline
          preload="metadata"
          onError={() => setVideoFailed(true)}
        />
      ) : (
        <span className="text-sm font-semibold text-[#1DB954]">SP</span>
      )}
    </div>
  );
}
