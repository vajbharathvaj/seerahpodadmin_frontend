import React, { useEffect, useState } from 'react';
import { ArrowLeft, Loader2, Plus } from 'lucide-react';
import { useNavigate } from 'react-router';

import { useTheme } from '../contexts/ThemeContext';
import { CategoryItem, createCategory, createTrack, listCategories } from '../lib/tracksApi';

interface FormState {
  title: string;
  speakerName: string;
  description: string;
  categoryName: string;
  durationSeconds: string;
  isPremium: boolean;
  audioFile: File | null;
  coverMediaType: 'image' | 'video';
  coverVideoFile: File | null;
  coverImageFiles: File[];
}

const initialForm: FormState = {
  title: '',
  speakerName: '',
  description: '',
  categoryName: '',
  durationSeconds: '',
  isPremium: false,
  audioFile: null,
  coverMediaType: 'image',
  coverVideoFile: null,
  coverImageFiles: [],
};

export function AddTrack() {
  const { theme } = useTheme();
  const navigate = useNavigate();
  const [form, setForm] = useState<FormState>(initialForm);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [categories, setCategories] = useState<CategoryItem[]>([]);
  const [isLoadingCategories, setIsLoadingCategories] = useState(true);
  const [isCreatingCategory, setIsCreatingCategory] = useState(false);

  const updateField = <K extends keyof FormState>(field: K, value: FormState[K]) => {
    setForm((prev) => ({ ...prev, [field]: value }));
  };

  const handleAddCoverImages = (files: File[]) => {
    if (!files || files.length === 0) {
      return;
    }

    setForm((prev) => {
      const existing = prev.coverImageFiles;
      const existingKeys = new Set(existing.map((file) => `${file.name}:${file.size}:${file.lastModified}`));
      const additions = files.filter((file) => {
        const key = `${file.name}:${file.size}:${file.lastModified}`;
        return !existingKeys.has(key);
      });
      return { ...prev, coverImageFiles: [...existing, ...additions] };
    });
  };

  const handleRemoveCoverImage = (indexToRemove: number) => {
    setForm((prev) => ({
      ...prev,
      coverImageFiles: prev.coverImageFiles.filter((_, index) => index !== indexToRemove),
    }));
  };

  const detectMediaDurationSeconds = (file: File, mediaTag: 'audio' | 'video'): Promise<number> =>
    new Promise((resolve, reject) => {
      const media = document.createElement(mediaTag);
      const objectUrl = URL.createObjectURL(file);

      const cleanup = () => {
        media.removeAttribute('src');
        media.load();
        URL.revokeObjectURL(objectUrl);
      };

      media.preload = 'metadata';
      media.onloadedmetadata = () => {
        const duration = Number(media.duration);
        cleanup();
        if (!Number.isFinite(duration) || duration < 0) {
          reject(new Error('Unable to detect media duration.'));
          return;
        }
        resolve(Math.round(duration));
      };
      media.onerror = () => {
        cleanup();
        reject(new Error('Unable to detect media duration.'));
      };
      media.src = objectUrl;
    });

  const handleAudioFileChange = async (file: File | null) => {
    updateField('audioFile', file);
    if (!file) {
      return;
    }

    try {
      const durationSeconds = await detectMediaDurationSeconds(file, 'audio');
      updateField('durationSeconds', String(durationSeconds));
    } catch {
      setErrorMessage('Unable to auto-detect duration. Please enter it manually.');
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
    void loadCategories();
  }, []);

  const handleCreateCategory = async () => {
    const categoryName = window.prompt('Enter new category name');
    if (!categoryName) {
      return;
    }

    setIsCreatingCategory(true);
    setErrorMessage('');
    try {
      const created = await createCategory(categoryName);
      await loadCategories();
      updateField('categoryName', created.name);
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : 'Unable to create category.');
    } finally {
      setIsCreatingCategory(false);
    }
  };

  const onSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setErrorMessage('');

    const duration = Number(form.durationSeconds);
    if (!Number.isInteger(duration) || duration < 0) {
      setErrorMessage('Duration must be a non-negative integer (in seconds).');
      return;
    }
    if (!form.audioFile) {
      setErrorMessage('Please choose an audio file.');
      return;
    }
    if (form.coverMediaType === 'image' && form.coverImageFiles.length === 0) {
      setErrorMessage('Please choose at least one cover image.');
      return;
    }
    if (form.coverMediaType === 'video' && !form.coverVideoFile) {
      setErrorMessage('Please choose a cover video.');
      return;
    }

    setIsSubmitting(true);
    try {
      await createTrack({
        title: form.title.trim(),
        speaker_name: form.speakerName.trim(),
        description: form.description.trim() || undefined,
        category_name: form.categoryName.trim() || undefined,
        duration_seconds: duration,
        is_premium: form.isPremium,
        visibility: 'public',
        audio_file: form.audioFile ?? undefined,
        video_file: form.coverMediaType === 'video' ? form.coverVideoFile ?? undefined : undefined,
        cover_image_files:
          form.coverMediaType === 'image' && form.coverImageFiles.length
            ? form.coverImageFiles
            : undefined,
      });
      navigate('/audio');
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : 'Unable to create track.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="max-w-3xl space-y-6">
      <button
        onClick={() => navigate('/audio')}
        className={`inline-flex items-center gap-2 px-3 py-2 rounded-lg transition-all ${
          theme === 'dark' ? 'hover:bg-gray-800 text-gray-300' : 'hover:bg-gray-100 text-gray-600'
        }`}
      >
        <ArrowLeft className="w-4 h-4" />
        Back to audio content
      </button>

      <div>
        <h1 className="text-3xl font-bold mb-2">Add New Track</h1>
        <p className={theme === 'dark' ? 'text-gray-400' : 'text-gray-600'}>
          Create an audio track and choose one cover type: image(s) or video.
        </p>
      </div>

      <form
        onSubmit={onSubmit}
        className={`rounded-2xl border p-6 md:p-8 space-y-5 ${
          theme === 'dark' ? 'bg-[#1a1a1a] border-gray-800' : 'bg-white border-gray-200 shadow-sm'
        }`}
      >
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div className="md:col-span-2">
            <label className={`block mb-2 font-medium ${theme === 'dark' ? 'text-gray-300' : 'text-gray-700'}`}>
              Title *
            </label>
            <input
              required
              value={form.title}
              onChange={(e) => updateField('title', e.target.value)}
              className={`w-full px-4 py-3 rounded-xl border outline-none transition-all ${
                theme === 'dark'
                  ? 'bg-[#0a0a0a] border-gray-700 focus:border-[#1DB954]'
                  : 'bg-gray-50 border-gray-300 focus:border-[#1DB954]'
              }`}
              placeholder="Enter track title"
            />
          </div>

          <div>
            <label className={`block mb-2 font-medium ${theme === 'dark' ? 'text-gray-300' : 'text-gray-700'}`}>
              Speaker Name *
            </label>
            <input
              required
              value={form.speakerName}
              onChange={(e) => updateField('speakerName', e.target.value)}
              className={`w-full px-4 py-3 rounded-xl border outline-none transition-all ${
                theme === 'dark'
                  ? 'bg-[#0a0a0a] border-gray-700 focus:border-[#1DB954]'
                  : 'bg-gray-50 border-gray-300 focus:border-[#1DB954]'
              }`}
              placeholder="Enter speaker name"
            />
          </div>

          <div>
            <label className={`block mb-2 font-medium ${theme === 'dark' ? 'text-gray-300' : 'text-gray-700'}`}>
              Category
            </label>
            <div className="flex gap-2">
              <select
                value={form.categoryName}
                onChange={(e) => updateField('categoryName', e.target.value)}
                className={`w-full px-4 py-3 rounded-xl border outline-none transition-all ${
                  theme === 'dark'
                    ? 'bg-[#0a0a0a] border-gray-700 focus:border-[#1DB954]'
                    : 'bg-gray-50 border-gray-300 focus:border-[#1DB954]'
                }`}
              >
                <option value="">{isLoadingCategories ? 'Loading categories...' : 'Select category'}</option>
                {categories.map((category) => (
                  <option key={category.id} value={category.name}>
                    {category.name}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={handleCreateCategory}
                disabled={isCreatingCategory}
                className={`px-4 rounded-xl border whitespace-nowrap transition-all ${
                  theme === 'dark'
                    ? 'border-gray-700 hover:bg-gray-800'
                    : 'border-gray-300 hover:bg-gray-100'
                }`}
              >
                {isCreatingCategory ? 'Creating...' : 'Create Category'}
              </button>
            </div>
          </div>

          <div className="md:col-span-2">
            <label className={`block mb-2 font-medium ${theme === 'dark' ? 'text-gray-300' : 'text-gray-700'}`}>
              Description
            </label>
            <textarea
              value={form.description}
              onChange={(e) => updateField('description', e.target.value)}
              rows={4}
              className={`w-full px-4 py-3 rounded-xl border outline-none transition-all resize-none ${
                theme === 'dark'
                  ? 'bg-[#0a0a0a] border-gray-700 focus:border-[#1DB954]'
                  : 'bg-gray-50 border-gray-300 focus:border-[#1DB954]'
              }`}
              placeholder="Optional track description"
            />
          </div>

          <div className="md:col-span-2">
            <label className={`block mb-2 font-medium ${theme === 'dark' ? 'text-gray-300' : 'text-gray-700'}`}>
              Audio File *
            </label>
            <input
              required
              type="file"
              accept="audio/*"
              onChange={(e) => {
                const file = e.target.files?.[0] ?? null;
                void handleAudioFileChange(file);
              }}
              className={`w-full px-4 py-3 rounded-xl border outline-none transition-all ${
                theme === 'dark'
                  ? 'bg-[#0a0a0a] border-gray-700 focus:border-[#1DB954]'
                  : 'bg-gray-50 border-gray-300 focus:border-[#1DB954]'
              }`}
            />
            {form.audioFile && (
              <div className={`text-xs mt-2 space-y-1 ${theme === 'dark' ? 'text-gray-400' : 'text-gray-600'}`}>
                <p>Selected: {form.audioFile.name}</p>
                {form.durationSeconds && <p>Detected duration: {form.durationSeconds}s</p>}
              </div>
            )}
          </div>

          <div className="md:col-span-2">
            <label className={`block mb-2 font-medium ${theme === 'dark' ? 'text-gray-300' : 'text-gray-700'}`}>
              Cover Media *
            </label>
            <div className="flex gap-2 mb-3">
              <button
                type="button"
                onClick={() => {
                  updateField('coverMediaType', 'image');
                  updateField('coverVideoFile', null);
                }}
                className={`px-4 py-2 rounded-xl border text-sm transition-all ${
                  form.coverMediaType === 'image'
                    ? 'bg-[#1DB954]/20 border-[#1DB954] text-[#1DB954]'
                    : theme === 'dark'
                      ? 'border-gray-700 hover:bg-gray-800 text-gray-300'
                      : 'border-gray-300 hover:bg-gray-100 text-gray-700'
                }`}
              >
                Images
              </button>
              <button
                type="button"
                onClick={() => {
                  updateField('coverMediaType', 'video');
                  updateField('coverImageFiles', []);
                }}
                className={`px-4 py-2 rounded-xl border text-sm transition-all ${
                  form.coverMediaType === 'video'
                    ? 'bg-[#1DB954]/20 border-[#1DB954] text-[#1DB954]'
                    : theme === 'dark'
                      ? 'border-gray-700 hover:bg-gray-800 text-gray-300'
                      : 'border-gray-300 hover:bg-gray-100 text-gray-700'
                }`}
              >
                Video
              </button>
            </div>

            {form.coverMediaType === 'image' ? (
              <div
                className={`rounded-xl border p-3 space-y-3 ${
                  theme === 'dark' ? 'bg-[#0a0a0a] border-gray-700' : 'bg-gray-50 border-gray-300'
                }`}
              >
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  onChange={(e) => {
                    const selectedFiles = Array.from(e.currentTarget.files ?? []);
                    handleAddCoverImages(selectedFiles);
                    e.currentTarget.value = '';
                  }}
                  className={`w-full text-sm ${
                    theme === 'dark' ? 'text-gray-300 file:bg-gray-800 file:text-gray-200' : 'text-gray-700'
                  }`}
                />
                <p className={`text-xs ${theme === 'dark' ? 'text-gray-400' : 'text-gray-600'}`}>
                  You can add multiple images. Pick files again to add more.
                </p>
                <div className="space-y-2">
                  {form.coverImageFiles.length === 0 && (
                    <p className={`text-xs ${theme === 'dark' ? 'text-gray-500' : 'text-gray-500'}`}>
                      No images selected yet.
                    </p>
                  )}
                  {form.coverImageFiles.length > 0 && (
                    <>
                      <p className={`text-xs ${theme === 'dark' ? 'text-gray-400' : 'text-gray-600'}`}>
                        Selected: {form.coverImageFiles.length} image(s)
                      </p>
                      {form.coverImageFiles.map((file, index) => (
                        <div
                          key={`${file.name}-${file.size}-${file.lastModified}-${index}`}
                          className={`flex items-center justify-between gap-3 px-3 py-2 rounded-lg border ${
                            theme === 'dark' ? 'border-gray-700 bg-[#121212]' : 'border-gray-200 bg-white'
                          }`}
                        >
                          <p className="text-sm truncate">{file.name}</p>
                          <button
                            type="button"
                            onClick={() => handleRemoveCoverImage(index)}
                            className={`text-xs px-2 py-1 rounded border ${
                              theme === 'dark'
                                ? 'border-gray-600 hover:bg-gray-800 text-gray-300'
                                : 'border-gray-300 hover:bg-gray-100 text-gray-700'
                            }`}
                          >
                            Remove
                          </button>
                        </div>
                      ))}
                    </>
                  )}
                </div>
              </div>
            ) : (
              <div
                className={`rounded-xl border p-3 space-y-2 ${
                  theme === 'dark' ? 'bg-[#0a0a0a] border-gray-700' : 'bg-gray-50 border-gray-300'
                }`}
              >
                <input
                  type="file"
                  accept="video/*"
                  onChange={(e) => updateField('coverVideoFile', e.target.files?.[0] ?? null)}
                  className={`w-full px-4 py-3 rounded-xl border outline-none transition-all ${
                    theme === 'dark'
                      ? 'bg-[#0a0a0a] border-gray-700 focus:border-[#1DB954]'
                      : 'bg-gray-50 border-gray-300 focus:border-[#1DB954]'
                  }`}
                />
                {form.coverVideoFile ? (
                  <p className={`text-xs ${theme === 'dark' ? 'text-gray-400' : 'text-gray-600'}`}>
                    Selected: {form.coverVideoFile.name}
                  </p>
                ) : (
                  <p className={`text-xs ${theme === 'dark' ? 'text-gray-500' : 'text-gray-500'}`}>
                    No cover video selected yet.
                  </p>
                )}
              </div>
            )}
          </div>

          <div>
            <label className={`block mb-2 font-medium ${theme === 'dark' ? 'text-gray-300' : 'text-gray-700'}`}>
              Duration (seconds) *
            </label>
            <input
              required
              type="number"
              min={0}
              step={1}
              value={form.durationSeconds}
              onChange={(e) => updateField('durationSeconds', e.target.value)}
              className={`w-full px-4 py-3 rounded-xl border outline-none transition-all ${
                theme === 'dark'
                  ? 'bg-[#0a0a0a] border-gray-700 focus:border-[#1DB954]'
                  : 'bg-gray-50 border-gray-300 focus:border-[#1DB954]'
              }`}
              placeholder="1200"
            />
          </div>
        </div>

        <label className="inline-flex items-center gap-3 cursor-pointer">
          <input
            type="checkbox"
            checked={form.isPremium}
            onChange={(e) => updateField('isPremium', e.target.checked)}
            className="w-4 h-4 accent-[#1DB954]"
          />
          <span className={theme === 'dark' ? 'text-gray-200' : 'text-gray-700'}>Premium content</span>
        </label>

        {errorMessage && (
          <div
            className={`rounded-lg px-4 py-3 text-sm ${
              theme === 'dark' ? 'bg-red-500/10 text-red-300 border border-red-500/20' : 'bg-red-50 text-red-700 border border-red-200'
            }`}
          >
            {errorMessage}
          </div>
        )}

        <div className="flex gap-3">
          <button
            type="submit"
            disabled={isSubmitting}
            className="inline-flex items-center justify-center gap-2 bg-[#1DB954] hover:bg-[#1ed760] disabled:opacity-70 text-white px-6 py-3 rounded-xl font-medium transition-all"
          >
            {isSubmitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
            {isSubmitting ? 'Creating...' : 'Create Track'}
          </button>
          <button
            type="button"
            onClick={() => navigate('/audio')}
            className={`px-6 py-3 rounded-xl font-medium transition-all ${
              theme === 'dark' ? 'bg-gray-800 hover:bg-gray-700' : 'bg-gray-200 hover:bg-gray-300'
            }`}
          >
            Cancel
          </button>
        </div>
      </form>
    </div>
  );
}
