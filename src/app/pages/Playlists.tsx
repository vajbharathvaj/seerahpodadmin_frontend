import React, { useEffect, useMemo, useState } from 'react';
import { Edit, Eye, Globe, Loader2, Lock, Plus, Trash2 } from 'lucide-react';
import * as Dialog from '@radix-ui/react-dialog';
import { useNavigate } from 'react-router';

import { useTheme } from '../contexts/ThemeContext';
import {
  createPlaylist,
  deletePlaylist,
  listPlaylists,
  PlaylistItem,
  PlaylistVisibility,
} from '../lib/playlistsApi';
import { resolveMediaUrl } from '../lib/mediaUrl';

interface CreatePlaylistForm {
  title: string;
  description: string;
  visibility: PlaylistVisibility;
  isActive: boolean;
  coverImageFile: File | null;
}

const initialForm: CreatePlaylistForm = {
  title: '',
  description: '',
  visibility: 'public',
  isActive: true,
  coverImageFile: null,
};

export function Playlists() {
  const { theme } = useTheme();
  const navigate = useNavigate();
  const [playlists, setPlaylists] = useState<PlaylistItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [deletingPlaylistId, setDeletingPlaylistId] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState('');
  const [form, setForm] = useState<CreatePlaylistForm>(initialForm);

  const loadPlaylists = async () => {
    setIsLoading(true);
    setErrorMessage('');
    try {
      const data = await listPlaylists();
      setPlaylists(data);
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : 'Unable to load playlists.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    void loadPlaylists();
  }, []);

  const totalTracksAcrossPlaylists = useMemo(
    () => playlists.reduce((total, playlist) => total + (playlist.track_count ?? 0), 0),
    [playlists],
  );

  const getVisibilityBadge = (visibility: PlaylistVisibility) => {
    switch (visibility) {
      case 'public':
        return (
          <span className="flex items-center gap-1 px-3 py-1 rounded-full text-xs bg-[#1DB954]/20 text-[#1DB954]">
            <Globe className="w-3 h-3" />
            Public
          </span>
        );
      case 'hidden':
        return (
          <span className="flex items-center gap-1 px-3 py-1 rounded-full text-xs bg-gray-500/20 text-gray-500">
            <Eye className="w-3 h-3" />
            Private
          </span>
        );
      case 'premium':
        return (
          <span className="flex items-center gap-1 px-3 py-1 rounded-full text-xs bg-amber-500/20 text-amber-500">
            <Lock className="w-3 h-3" />
            Premium
          </span>
        );
    }
  };

  const onCreatePlaylist = async () => {
    const title = form.title.trim();
    if (!title) {
      setErrorMessage('Playlist name is required.');
      return;
    }
    const description = form.description.trim();
    if (!description) {
      setErrorMessage('Description is required.');
      return;
    }
    if (!form.coverImageFile) {
      setErrorMessage('Playlist cover image is required.');
      return;
    }

    setIsSubmitting(true);
    setErrorMessage('');
    try {
      const created = await createPlaylist({
        title,
        description,
        visibility: form.visibility,
        is_active: form.isActive,
        cover_image_file: form.coverImageFile,
      });
      setPlaylists((prev) => [created, ...prev]);
      setForm(initialForm);
      setIsCreateModalOpen(false);
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : 'Unable to create playlist.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const onDeletePlaylist = async (playlistId: string) => {
    setDeletingPlaylistId(playlistId);
    setErrorMessage('');
    try {
      await deletePlaylist(playlistId);
      setPlaylists((prev) => prev.filter((playlist) => playlist.id !== playlistId));
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : 'Unable to delete playlist.');
    } finally {
      setDeletingPlaylistId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold mb-2">Playlist Management</h1>
          <p className={theme === 'dark' ? 'text-gray-400' : 'text-gray-600'}>
            Organize your audio content into curated playlists.
          </p>
          <p className={`text-sm mt-2 ${theme === 'dark' ? 'text-gray-500' : 'text-gray-500'}`}>
            {playlists.length} playlists, {totalTracksAcrossPlaylists} total tracks mapped
          </p>
        </div>
        <button
          onClick={() => setIsCreateModalOpen(true)}
          className="flex items-center gap-2 bg-[#1DB954] hover:bg-[#1ed760] text-white px-6 py-3 rounded-xl font-medium transition-all"
        >
          <Plus className="w-5 h-5" />
          Create Playlist
        </button>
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

      {isLoading ? (
        <div className="py-12 text-center text-gray-500">
          <div className="inline-flex items-center gap-2">
            <Loader2 className="w-5 h-5 animate-spin" />
            Loading playlists...
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {playlists.map((playlist) => (
            <div
              key={playlist.id}
              className={`group rounded-2xl border overflow-hidden transition-all hover:scale-105 cursor-pointer ${
                theme === 'dark'
                  ? 'bg-[#1a1a1a] border-gray-800 hover:border-gray-700'
                  : 'bg-white border-gray-200 hover:border-gray-300 shadow-sm'
              }`}
            >
              <div className="aspect-square bg-gradient-to-br from-[#1DB954] to-[#1ed760] flex items-center justify-center text-6xl relative overflow-hidden">
                {resolveMediaUrl(playlist.cover_image_url) ? (
                  <img
                    src={resolveMediaUrl(playlist.cover_image_url) ?? undefined}
                    alt={playlist.title}
                    className="absolute inset-0 w-full h-full object-cover"
                    onError={(event) => {
                      event.currentTarget.onerror = null;
                      event.currentTarget.src = 'https://dummyimage.com/512x512/1db954/ffffff&text=SP';
                    }}
                  />
                ) : (
                  <span className="text-white/90 font-semibold text-2xl">{playlist.title.slice(0, 1).toUpperCase()}</span>
                )}
                <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2">
                  <button
                    type="button"
                    onClick={(event) => {
                      event.stopPropagation();
                      navigate(`/playlists/${playlist.id}/edit`);
                    }}
                    className="p-3 bg-white/20 backdrop-blur-sm rounded-full hover:bg-white/30 transition-all"
                  >
                    <Edit className="w-5 h-5 text-white" />
                  </button>
                  <button
                    type="button"
                    disabled={deletingPlaylistId === playlist.id}
                    onClick={(event) => {
                      event.stopPropagation();
                      void onDeletePlaylist(playlist.id);
                    }}
                    className="p-3 bg-white/20 backdrop-blur-sm rounded-full hover:bg-red-500/80 transition-all disabled:opacity-60"
                  >
                    <Trash2 className="w-5 h-5 text-white" />
                  </button>
                </div>
              </div>

              <div className="p-5">
                <h3 className="font-semibold text-lg mb-2">{playlist.title}</h3>
                <div className="flex items-center justify-between">
                  <p className={`text-sm ${theme === 'dark' ? 'text-gray-400' : 'text-gray-600'}`}>
                    {playlist.track_count ?? 0} tracks
                  </p>
                  {getVisibilityBadge(playlist.visibility)}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <Dialog.Root open={isCreateModalOpen} onOpenChange={setIsCreateModalOpen}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 bg-black/60 backdrop-blur-sm z-40" />
          <Dialog.Content
            className={`fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-full max-w-lg rounded-2xl p-8 z-50 ${
              theme === 'dark' ? 'bg-[#1a1a1a] border border-gray-800' : 'bg-white border border-gray-200'
            }`}
          >
            <Dialog.Title className="text-2xl font-bold mb-6">Create New Playlist</Dialog.Title>

            <div className="space-y-4">
              <div>
                <label className={`block mb-2 font-medium ${theme === 'dark' ? 'text-gray-300' : 'text-gray-700'}`}>
                  Playlist Name
                </label>
                <input
                  type="text"
                  required
                  placeholder="Enter playlist name"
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
                  required
                  placeholder="Enter description"
                  value={form.description}
                  onChange={(e) => setForm((prev) => ({ ...prev, description: e.target.value }))}
                  className={`w-full px-4 py-3 rounded-xl border outline-none transition-all resize-none ${
                    theme === 'dark'
                      ? 'bg-[#0a0a0a] border-gray-700 focus:border-[#1DB954]'
                      : 'bg-gray-50 border-gray-300 focus:border-[#1DB954]'
                  }`}
                />
              </div>

              <div>
                <label className={`block mb-2 font-medium ${theme === 'dark' ? 'text-gray-300' : 'text-gray-700'}`}>
                  Playlist Cover Image
                </label>
                <input
                  type="file"
                  accept="image/*"
                  required
                  onChange={(e) => setForm((prev) => ({ ...prev, coverImageFile: e.target.files?.[0] ?? null }))}
                  className={`w-full px-4 py-3 rounded-xl border outline-none transition-all ${
                    theme === 'dark'
                      ? 'bg-[#0a0a0a] border-gray-700 focus:border-[#1DB954]'
                      : 'bg-gray-50 border-gray-300 focus:border-[#1DB954]'
                  }`}
                />
                {form.coverImageFile && (
                  <p className={`text-xs mt-2 ${theme === 'dark' ? 'text-gray-400' : 'text-gray-600'}`}>
                    Selected: {form.coverImageFile.name}
                  </p>
                )}
              </div>

              <div>
                <label className={`block mb-2 font-medium ${theme === 'dark' ? 'text-gray-300' : 'text-gray-700'}`}>
                  Visibility
                </label>
                <select
                  required
                  value={form.visibility}
                  onChange={(e) => setForm((prev) => ({ ...prev, visibility: e.target.value as PlaylistVisibility }))}
                  className={`w-full px-4 py-3 rounded-xl border outline-none transition-all ${
                    theme === 'dark'
                      ? 'bg-[#0a0a0a] border-gray-700 focus:border-[#1DB954]'
                      : 'bg-gray-50 border-gray-300 focus:border-[#1DB954]'
                  }`}
                >
                  <option value="public">Public</option>
                  <option value="hidden">Private</option>
                  <option value="premium">Premium Only</option>
                </select>
              </div>

              <div>
                <label className={`block mb-2 font-medium ${theme === 'dark' ? 'text-gray-300' : 'text-gray-700'}`}>
                  Status
                </label>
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

              <div className="flex gap-3 pt-4">
                <button
                  onClick={onCreatePlaylist}
                  disabled={isSubmitting}
                  className="flex-1 bg-[#1DB954] hover:bg-[#1ed760] text-white py-3 rounded-xl font-medium transition-all disabled:opacity-70"
                >
                  {isSubmitting ? 'Creating...' : 'Create Playlist'}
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
    </div>
  );
}
