import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Loader2, Search } from 'lucide-react';
import { useNavigate, useParams } from 'react-router';

import { useTheme } from '../contexts/ThemeContext';
import { formatDuration, listTracks, TrackItem } from '../lib/tracksApi';
import { resolveMediaUrl } from '../lib/mediaUrl';
import {
  getPlaylist,
  listPlaylistTracks,
  PlaylistVisibility,
  savePlaylistTracks,
  updatePlaylist,
} from '../lib/playlistsApi';

type VisibilityMode = 'public' | 'hidden';

interface PlaylistFormState {
  title: string;
  description: string;
  visibility: VisibilityMode;
  isActive: boolean;
  coverImageFile: File | null;
  coverImageUrl: string | null;
}

interface InitialState {
  form: PlaylistFormState;
  selectedTrackIds: string[];
}

const EMPTY_FORM: PlaylistFormState = {
  title: '',
  description: '',
  visibility: 'public',
  isActive: true,
  coverImageFile: null,
  coverImageUrl: null,
};

export function EditPlaylist() {
  const { theme } = useTheme();
  const navigate = useNavigate();
  const { id } = useParams();

  const [form, setForm] = useState<PlaylistFormState>(EMPTY_FORM);
  const [initialState, setInitialState] = useState<InitialState | null>(null);
  const [selectedTrackIds, setSelectedTrackIds] = useState<string[]>([]);

  const [tracks, setTracks] = useState<TrackItem[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize] = useState(20);
  const [totalPages, setTotalPages] = useState(1);
  const [totalCount, setTotalCount] = useState(0);

  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingTracks, setIsLoadingTracks] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [searchError, setSearchError] = useState('');

  const searchRequestIdRef = useRef(0);
  const searchAbortRef = useRef<AbortController | null>(null);
  const coverFileInputRef = useRef<HTMLInputElement | null>(null);

  const selectedTrackSet = useMemo(() => new Set(selectedTrackIds), [selectedTrackIds]);

  const coverPreviewUrl = useMemo(() => {
    if (form.coverImageFile) {
      return URL.createObjectURL(form.coverImageFile);
    }
    return resolveMediaUrl(form.coverImageUrl);
  }, [form.coverImageFile, form.coverImageUrl]);

  const coverStatusLabel = useMemo(() => {
    if (form.coverImageFile) {
      return form.coverImageFile.name;
    }
    if (!form.coverImageUrl) {
      return 'No cover image selected';
    }
    const urlWithoutQuery = form.coverImageUrl.split('?')[0];
    const fileName = urlWithoutQuery.split('/').pop();
    return fileName ? `Current: ${decodeURIComponent(fileName)}` : 'Current cover image loaded';
  }, [form.coverImageFile, form.coverImageUrl]);

  const loadTracks = async (page = currentPage, query = debouncedQuery) => {
    const requestId = searchRequestIdRef.current + 1;
    searchRequestIdRef.current = requestId;
    searchAbortRef.current?.abort();
    const abortController = new AbortController();
    searchAbortRef.current = abortController;
    setIsLoadingTracks(true);
    setSearchError('');
    try {
      const response = await listTracks({ page, pageSize, query, signal: abortController.signal });
      if (searchRequestIdRef.current !== requestId) {
        return;
      }
      setTracks(response.results ?? []);
      setCurrentPage(response.page ?? 1);
      setTotalPages(response.total_pages ?? 1);
      setTotalCount(response.total_count ?? 0);
    } catch (error) {
      if (abortController.signal.aborted) {
        return;
      }
      setSearchError(error instanceof Error ? error.message : 'Unable to load songs.');
    } finally {
      if (searchRequestIdRef.current === requestId) {
        searchAbortRef.current = null;
        setIsLoadingTracks(false);
      }
    }
  };

  useEffect(() => {
    const bootstrap = async () => {
      if (!id) {
        setErrorMessage('Playlist id is missing.');
        setIsLoading(false);
        return;
      }

      setIsLoading(true);
      try {
        const [playlist, playlistTracks] = await Promise.all([
          getPlaylist(id),
          listPlaylistTracks(id),
        ]);

        const normalizedVisibility: VisibilityMode = playlist.visibility === 'hidden' ? 'hidden' : 'public';
        const initialForm: PlaylistFormState = {
          title: playlist.title ?? '',
          description: playlist.description ?? '',
          visibility: normalizedVisibility,
          isActive: playlist.is_active ?? true,
          coverImageFile: null,
          coverImageUrl: playlist.cover_image_url ?? null,
        };
        const initialTrackIds = playlistTracks.map((row) => row.track_id);

        setForm(initialForm);
        setSelectedTrackIds(initialTrackIds);
        setInitialState({ form: initialForm, selectedTrackIds: initialTrackIds });
      } catch (error) {
        setErrorMessage(error instanceof Error ? error.message : 'Unable to load playlist.');
      } finally {
        setIsLoading(false);
      }
    };
    void bootstrap();
  }, [id]);

  useEffect(() => {
    const timeoutId = window.setTimeout(() => {
      setDebouncedQuery(searchQuery.trim());
    }, 300);
    return () => window.clearTimeout(timeoutId);
  }, [searchQuery]);

  useEffect(() => {
    void loadTracks(1, debouncedQuery);
  }, [debouncedQuery]);

  useEffect(() => {
    if (!form.coverImageFile) {
      return;
    }
    return () => {
      if (coverPreviewUrl) {
        URL.revokeObjectURL(coverPreviewUrl);
      }
    };
  }, [coverPreviewUrl, form.coverImageFile]);

  useEffect(() => {
    return () => {
      searchAbortRef.current?.abort();
    };
  }, []);

  const toggleTrackSelection = (trackId: string) => {
    setSelectedTrackIds((prev) => {
      if (prev.includes(trackId)) {
        return prev.filter((idValue) => idValue !== trackId);
      }
      return [...prev, trackId];
    });
  };

  const onSave = async () => {
    if (!id) {
      return;
    }
    if (!form.title.trim()) {
      setErrorMessage('Playlist name is required.');
      return;
    }
    if (!form.description.trim()) {
      setErrorMessage('Description is required.');
      return;
    }

    setIsSaving(true);
    setErrorMessage('');
    try {
      await updatePlaylist(id, {
        title: form.title.trim(),
        description: form.description.trim(),
        visibility: form.visibility as PlaylistVisibility,
        is_active: form.isActive,
        cover_image_file: form.coverImageFile ?? undefined,
      });
      await savePlaylistTracks(id, selectedTrackIds);

      setInitialState({
        form: { ...form, coverImageFile: null },
        selectedTrackIds: [...selectedTrackIds],
      });
      navigate('/playlists');
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : 'Unable to save playlist changes.');
    } finally {
      setIsSaving(false);
    }
  };

  const onDiscard = () => {
    if (!initialState) {
      return;
    }
    setForm({ ...initialState.form, coverImageFile: null });
    setSelectedTrackIds([...initialState.selectedTrackIds]);
    setErrorMessage('');
  };

  const isDirty = useMemo(() => {
    if (!initialState) {
      return false;
    }
    const sameTitle = form.title === initialState.form.title;
    const sameDescription = form.description === initialState.form.description;
    const sameVisibility = form.visibility === initialState.form.visibility;
    const sameActive = form.isActive === initialState.form.isActive;
    const sameCover = form.coverImageFile === null;
    const sameTracks =
      selectedTrackIds.length === initialState.selectedTrackIds.length &&
      selectedTrackIds.every((trackId, index) => trackId === initialState.selectedTrackIds[index]);
    return !(sameTitle && sameDescription && sameVisibility && sameActive && sameCover && sameTracks);
  }, [form, initialState, selectedTrackIds]);

  if (isLoading) {
    return (
      <div className="py-16 text-center text-gray-500">
        <div className="inline-flex items-center gap-2">
          <Loader2 className="w-5 h-5 animate-spin" />
          Loading playlist editor...
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-28">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-bold">Edit Playlist - {form.title || 'Untitled Playlist'}</h1>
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

      <div
        className={`rounded-2xl border p-6 md:p-8 ${
          theme === 'dark' ? 'bg-[#1a1a1a] border-gray-800' : 'bg-white border-gray-200 shadow-sm'
        }`}
      >
        <div className="grid grid-cols-1 md:grid-cols-[120px_1fr] gap-6">
          <div className="w-[120px] h-[120px] rounded-xl overflow-hidden bg-gradient-to-br from-[#1DB954] to-[#1ed760]">
            {coverPreviewUrl ? (
              <img src={coverPreviewUrl} alt="Playlist cover" className="w-full h-full object-cover" />
            ) : null}
          </div>

          <div className="space-y-4">
            <div>
              <label className={`block mb-2 font-medium ${theme === 'dark' ? 'text-gray-300' : 'text-gray-700'}`}>
                Playlist Name
              </label>
              <input
                value={form.title}
                onChange={(e) => setForm((prev) => ({ ...prev, title: e.target.value }))}
                className={`w-full px-4 py-3 rounded-xl border outline-none transition-all ${
                  theme === 'dark'
                    ? 'bg-[#0a0a0a] border-gray-700 focus:border-[#1DB954]'
                    : 'bg-gray-50 border-gray-300 focus:border-[#1DB954]'
                }`}
              />
            </div>

            <div>
              <label className={`block mb-2 font-medium ${theme === 'dark' ? 'text-gray-300' : 'text-gray-700'}`}>
                Description
              </label>
              <textarea
                rows={3}
                value={form.description}
                onChange={(e) => setForm((prev) => ({ ...prev, description: e.target.value }))}
                className={`w-full px-4 py-3 rounded-xl border outline-none transition-all resize-none ${
                  theme === 'dark'
                    ? 'bg-[#0a0a0a] border-gray-700 focus:border-[#1DB954]'
                    : 'bg-gray-50 border-gray-300 focus:border-[#1DB954]'
                }`}
              />
            </div>

            <div className="flex flex-wrap items-center gap-4">
              <div>
                <p className={`mb-2 font-medium ${theme === 'dark' ? 'text-gray-300' : 'text-gray-700'}`}>Visibility</p>
                <div className={`inline-flex rounded-xl p-1 ${theme === 'dark' ? 'bg-[#0a0a0a]' : 'bg-gray-100'}`}>
                  <button
                    type="button"
                    onClick={() => setForm((prev) => ({ ...prev, visibility: 'public' }))}
                    className={`px-4 py-2 rounded-lg text-sm transition-all ${
                      form.visibility === 'public'
                        ? 'bg-[#1DB954] text-white'
                        : theme === 'dark'
                        ? 'text-gray-300'
                        : 'text-gray-700'
                    }`}
                  >
                    Public
                  </button>
                  <button
                    type="button"
                    onClick={() => setForm((prev) => ({ ...prev, visibility: 'hidden' }))}
                    className={`px-4 py-2 rounded-lg text-sm transition-all ${
                      form.visibility === 'hidden'
                        ? 'bg-[#1DB954] text-white'
                        : theme === 'dark'
                        ? 'text-gray-300'
                        : 'text-gray-700'
                    }`}
                  >
                    Hidden
                  </button>
                </div>
              </div>

              <div>
                <p className={`mb-2 font-medium ${theme === 'dark' ? 'text-gray-300' : 'text-gray-700'}`}>Cover Image</p>
                <input
                  ref={coverFileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={(e) => setForm((prev) => ({ ...prev, coverImageFile: e.target.files?.[0] ?? null }))}
                  className="hidden"
                />
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => coverFileInputRef.current?.click()}
                    className={`px-4 py-2 rounded-xl border transition-all ${
                      theme === 'dark'
                        ? 'bg-[#0a0a0a] border-gray-700 hover:border-[#1DB954]'
                        : 'bg-gray-50 border-gray-300 hover:border-[#1DB954]'
                    }`}
                  >
                    {form.coverImageFile ? 'Change File' : 'Choose File'}
                  </button>
                  <span className={`text-sm ${theme === 'dark' ? 'text-gray-400' : 'text-gray-600'}`}>
                    {coverStatusLabel}
                  </span>
                  {form.coverImageFile && (
                    <button
                      type="button"
                      onClick={() => setForm((prev) => ({ ...prev, coverImageFile: null }))}
                      className="px-3 py-2 rounded-lg text-xs font-medium bg-red-500/15 text-red-500 hover:bg-red-500/25 transition-all"
                    >
                      Clear
                    </button>
                  )}
                </div>
              </div>

              <div>
                <p className={`mb-2 font-medium ${theme === 'dark' ? 'text-gray-300' : 'text-gray-700'}`}>Status</p>
                <div className={`inline-flex rounded-xl p-1 ${theme === 'dark' ? 'bg-[#0a0a0a]' : 'bg-gray-100'}`}>
                  <button
                    type="button"
                    onClick={() => setForm((prev) => ({ ...prev, isActive: true }))}
                    className={`px-4 py-2 rounded-lg text-sm transition-all ${
                      form.isActive
                        ? 'bg-[#1DB954] text-white'
                        : theme === 'dark'
                        ? 'text-gray-300'
                        : 'text-gray-700'
                    }`}
                  >
                    Active
                  </button>
                  <button
                    type="button"
                    onClick={() => setForm((prev) => ({ ...prev, isActive: false }))}
                    className={`px-4 py-2 rounded-lg text-sm transition-all ${
                      !form.isActive
                        ? 'bg-[#1DB954] text-white'
                        : theme === 'dark'
                        ? 'text-gray-300'
                        : 'text-gray-700'
                    }`}
                  >
                    Inactive
                  </button>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap gap-3 pt-2">
              <button
                type="button"
                onClick={onSave}
                disabled={isSaving || !isDirty}
                className="bg-[#1DB954] hover:bg-[#1ed760] text-white px-6 py-3 rounded-xl font-medium transition-all disabled:opacity-70"
              >
                {isSaving ? 'Saving...' : 'Save'}
              </button>
              <button
                type="button"
                onClick={() => navigate('/playlists')}
                className={`px-6 py-3 rounded-xl font-medium border transition-all ${
                  theme === 'dark'
                    ? 'border-gray-700 hover:bg-gray-800'
                    : 'border-gray-300 hover:bg-gray-100'
                }`}
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      </div>

      <div
        className={`rounded-2xl border p-6 md:p-8 ${
          theme === 'dark' ? 'bg-[#1a1a1a] border-gray-800' : 'bg-white border-gray-200 shadow-sm'
        }`}
      >
        <h2 className="text-2xl font-bold mb-4">Add Songs to Playlist</h2>

        <div className="relative mb-5">
          <Search className={`absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 ${theme === 'dark' ? 'text-gray-500' : 'text-gray-400'}`} />
          <input
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search songs by title or speaker..."
            className={`w-full pl-10 pr-4 py-3 rounded-xl border outline-none transition-all ${
              theme === 'dark'
                ? 'bg-[#0a0a0a] border-gray-700 focus:border-[#1DB954]'
                : 'bg-gray-50 border-gray-300 focus:border-[#1DB954]'
            }`}
          />
        </div>

        <div className="max-h-[520px] overflow-y-auto space-y-3">
          {isLoadingTracks ? (
            <div className="py-10 text-center text-gray-500">
              <div className="inline-flex items-center gap-2">
                <Loader2 className="w-5 h-5 animate-spin" />
                Loading songs...
              </div>
            </div>
          ) : tracks.length === 0 ? (
            <div
              className={`rounded-xl border p-8 text-center ${
                theme === 'dark' ? 'border-gray-800 text-gray-400' : 'border-gray-200 text-gray-600'
              }`}
            >
              No songs found for this query.
            </div>
          ) : (
            tracks.map((track) => {
              const selected = selectedTrackSet.has(track.id);
              return (
                <div
                  key={track.id}
                  className={`rounded-xl border p-3 md:p-4 transition-all ${
                    selected
                      ? theme === 'dark'
                        ? 'border-[#1DB954]/60 bg-[#1DB954]/10'
                        : 'border-[#1DB954]/50 bg-[#1DB954]/5'
                      : theme === 'dark'
                      ? 'border-gray-800 hover:border-gray-700'
                      : 'border-gray-200 hover:border-gray-300'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <div className="w-12 h-12 rounded-lg overflow-hidden bg-gradient-to-br from-[#1DB954]/25 to-[#1ed760]/10 flex items-center justify-center">
                      {resolveMediaUrl(track.cover_image_url) ? (
                        <img
                          src={resolveMediaUrl(track.cover_image_url) ?? undefined}
                          alt={track.title}
                          className="w-full h-full object-cover"
                          onError={(event) => {
                            event.currentTarget.onerror = null;
                            event.currentTarget.src = 'https://dummyimage.com/96x96/1db954/ffffff&text=SP';
                          }}
                        />
                      ) : (
                        <span className="text-[#1DB954] font-semibold text-sm">{track.title.slice(0, 1).toUpperCase()}</span>
                      )}
                    </div>

                    <div className="flex-1 min-w-0">
                      <p className="font-medium truncate">{track.title}</p>
                      <p className={`text-sm truncate ${theme === 'dark' ? 'text-gray-400' : 'text-gray-600'}`}>
                        {track.speaker_name} | {formatDuration(track.duration_seconds)}
                      </p>
                    </div>

                    {track.is_premium && (
                      <span className="text-xs px-2 py-1 rounded-full bg-amber-500/20 text-amber-500">Premium</span>
                    )}

                    <button
                      type="button"
                      onClick={() => toggleTrackSelection(track.id)}
                      className={`px-3 py-2 rounded-lg text-sm font-medium transition-all ${
                        selected
                          ? 'bg-red-500/15 text-red-500 hover:bg-red-500/25'
                          : 'bg-[#1DB954]/15 text-[#1DB954] hover:bg-[#1DB954]/25'
                      }`}
                    >
                      {selected ? 'Remove' : 'Add'}
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {searchError && (
          <p className={`mt-3 text-sm ${theme === 'dark' ? 'text-red-300' : 'text-red-600'}`}>{searchError}</p>
        )}

        <div className="flex items-center justify-between mt-4">
          <p className={`text-sm ${theme === 'dark' ? 'text-gray-400' : 'text-gray-600'}`}>
            {totalCount} songs found
          </p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={currentPage <= 1 || isLoadingTracks}
              onClick={() => void loadTracks(currentPage - 1, debouncedQuery)}
              className={`px-3 py-2 rounded-lg transition-all ${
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
              disabled={currentPage >= totalPages || isLoadingTracks}
              onClick={() => void loadTracks(currentPage + 1, debouncedQuery)}
              className={`px-3 py-2 rounded-lg transition-all ${
                theme === 'dark' ? 'bg-gray-800 hover:bg-gray-700' : 'bg-gray-200 hover:bg-gray-300'
              } disabled:opacity-50`}
            >
              Next
            </button>
          </div>
        </div>
      </div>

      <div
        className={`fixed bottom-0 left-0 right-0 border-t p-4 z-30 ${
          theme === 'dark' ? 'bg-[#121212]/95 border-gray-800 backdrop-blur' : 'bg-white/95 border-gray-200 backdrop-blur'
        }`}
      >
        <div className="max-w-[1200px] mx-auto flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onDiscard}
            disabled={!isDirty || isSaving}
            className={`px-5 py-3 rounded-xl font-medium transition-all ${
              theme === 'dark'
                ? 'bg-gray-800 hover:bg-gray-700'
                : 'bg-gray-200 hover:bg-gray-300'
            } disabled:opacity-60`}
          >
            Discard Changes
          </button>
          <button
            type="button"
            onClick={onSave}
            disabled={isSaving || !isDirty}
            className="bg-[#1DB954] hover:bg-[#1ed760] text-white px-6 py-3 rounded-xl font-medium transition-all disabled:opacity-70"
          >
            {isSaving ? 'Saving...' : 'Save Changes'}
          </button>
        </div>
      </div>
    </div>
  );
}
