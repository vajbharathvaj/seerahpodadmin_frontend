import React, { useEffect, useState } from 'react';
import { Globe, Lock, Bell, Palette } from 'lucide-react';
import { useTheme } from '../contexts/ThemeContext';
import * as Switch from '@radix-ui/react-switch';
import * as Tabs from '@radix-ui/react-tabs';
import { getPlatformSettings, updatePlatformSettings } from '../lib/settingsApi';

type SettingsState = {
  platformVisible: boolean;
  allowPublicSignup: boolean;
  maintenanceMode: boolean;
  emailNotifications: boolean;
  pushNotifications: boolean;
  requireEmailVerification: boolean;
  allowGuestAccess: boolean;
  displayAdvertisement: boolean;
};

const DEFAULT_SETTINGS: SettingsState = {
  platformVisible: true,
  allowPublicSignup: true,
  maintenanceMode: false,
  emailNotifications: true,
  pushNotifications: true,
  requireEmailVerification: true,
  allowGuestAccess: false,
  displayAdvertisement: false,
};

export function Settings() {
  const { theme, toggleTheme } = useTheme();
  const [settings, setSettings] = useState<SettingsState>(DEFAULT_SETTINGS);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    const load = async () => {
      setIsLoading(true);
      setError(null);
      setSaveMessage(null);
      try {
        const payload = await getPlatformSettings();
        if (!mounted) {
          return;
        }
        setSettings({
          platformVisible: payload.platform_visible,
          allowPublicSignup: payload.allow_public_signup,
          maintenanceMode: payload.maintenance_mode,
          emailNotifications: payload.enable_email_notifications,
          pushNotifications: payload.enable_push_notifications,
          requireEmailVerification: payload.require_email_verification,
          allowGuestAccess: payload.allow_guest_access,
          displayAdvertisement: payload.display_advertisement,
        });
      } catch (err) {
        if (mounted) {
          setError(err instanceof Error ? err.message : 'Failed to load settings.');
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

  const saveSettings = async () => {
    setIsSaving(true);
    setError(null);
    setSaveMessage(null);
    try {
      const payload = await updatePlatformSettings({
        platform_visible: settings.platformVisible,
        allow_public_signup: settings.allowPublicSignup,
        maintenance_mode: settings.maintenanceMode,
        enable_email_notifications: settings.emailNotifications,
        enable_push_notifications: settings.pushNotifications,
        require_email_verification: settings.requireEmailVerification,
        allow_guest_access: settings.allowGuestAccess,
        display_advertisement: settings.displayAdvertisement,
      });

      setSettings({
        platformVisible: payload.platform_visible,
        allowPublicSignup: payload.allow_public_signup,
        maintenanceMode: payload.maintenance_mode,
        emailNotifications: payload.enable_email_notifications,
        pushNotifications: payload.enable_push_notifications,
        requireEmailVerification: payload.require_email_verification,
        allowGuestAccess: payload.allow_guest_access,
        displayAdvertisement: payload.display_advertisement,
      });
      setSaveMessage('Settings saved.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save settings.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold mb-2">Settings</h1>
        <p className={theme === 'dark' ? 'text-gray-400' : 'text-gray-600'}>
          Configure platform settings and preferences.
        </p>
      </div>

      {isLoading && <div className="text-sm text-gray-500">Loading settings...</div>}
      {!isLoading && error && <div className="text-sm text-red-500">{error}</div>}
      {!isLoading && saveMessage && <div className="text-sm text-green-600">{saveMessage}</div>}

      <Tabs.Root
        defaultValue="general"
        className={`rounded-2xl border overflow-hidden ${
          theme === 'dark' ? 'bg-[#1a1a1a] border-gray-800' : 'bg-white border-gray-200 shadow-sm'
        }`}
      >
        <Tabs.List className={`flex border-b ${theme === 'dark' ? 'border-gray-800' : 'border-gray-200'}`}>
          <Tabs.Trigger
            value="general"
            className={`flex-1 px-6 py-4 font-medium transition-all border-b-2 border-transparent ${
              theme === 'dark'
                ? 'text-gray-400 hover:text-white data-[state=active]:text-white data-[state=active]:border-[#1DB954]'
                : 'text-gray-600 hover:text-gray-900 data-[state=active]:text-gray-900 data-[state=active]:border-[#1DB954]'
            }`}
          >
            General
          </Tabs.Trigger>
          <Tabs.Trigger
            value="access"
            className={`flex-1 px-6 py-4 font-medium transition-all border-b-2 border-transparent ${
              theme === 'dark'
                ? 'text-gray-400 hover:text-white data-[state=active]:text-white data-[state=active]:border-[#1DB954]'
                : 'text-gray-600 hover:text-gray-900 data-[state=active]:text-gray-900 data-[state=active]:border-[#1DB954]'
            }`}
          >
            Access Control
          </Tabs.Trigger>
          <Tabs.Trigger
            value="appearance"
            className={`flex-1 px-6 py-4 font-medium transition-all border-b-2 border-transparent ${
              theme === 'dark'
                ? 'text-gray-400 hover:text-white data-[state=active]:text-white data-[state=active]:border-[#1DB954]'
                : 'text-gray-600 hover:text-gray-900 data-[state=active]:text-gray-900 data-[state=active]:border-[#1DB954]'
            }`}
          >
            Appearance
          </Tabs.Trigger>
        </Tabs.List>

        <Tabs.Content value="general" className="p-6">
          <div className="space-y-6">
            <div>
              <h3 className="text-lg font-semibold mb-4 flex items-center gap-2">
                <Globe className="w-5 h-5" />
                Platform Visibility
              </h3>
              <div className="space-y-4">
                <div className={`flex items-center justify-between p-4 rounded-xl ${theme === 'dark' ? 'bg-gray-800/50' : 'bg-gray-50'}`}>
                  <div>
                    <p className="font-medium">Platform Visible</p>
                    <p className={`text-sm ${theme === 'dark' ? 'text-gray-400' : 'text-gray-600'}`}>Make the platform publicly accessible</p>
                  </div>
                  <Switch.Root
                    checked={settings.platformVisible}
                    disabled={isLoading || isSaving}
                    onCheckedChange={(checked) => setSettings({ ...settings, platformVisible: checked })}
                    className={`w-11 h-6 rounded-full relative transition-colors ${settings.platformVisible ? 'bg-[#1DB954]' : theme === 'dark' ? 'bg-gray-700' : 'bg-gray-300'}`}
                  >
                    <Switch.Thumb className="block w-5 h-5 bg-white rounded-full transition-transform translate-x-0.5 data-[state=checked]:translate-x-[22px]" />
                  </Switch.Root>
                </div>

                <div className={`flex items-center justify-between p-4 rounded-xl ${theme === 'dark' ? 'bg-gray-800/50' : 'bg-gray-50'}`}>
                  <div>
                    <p className="font-medium">Allow Public Signup</p>
                    <p className={`text-sm ${theme === 'dark' ? 'text-gray-400' : 'text-gray-600'}`}>Let new users register for accounts</p>
                  </div>
                  <Switch.Root
                    checked={settings.allowPublicSignup}
                    disabled={isLoading || isSaving}
                    onCheckedChange={(checked) => setSettings({ ...settings, allowPublicSignup: checked })}
                    className={`w-11 h-6 rounded-full relative transition-colors ${settings.allowPublicSignup ? 'bg-[#1DB954]' : theme === 'dark' ? 'bg-gray-700' : 'bg-gray-300'}`}
                  >
                    <Switch.Thumb className="block w-5 h-5 bg-white rounded-full transition-transform translate-x-0.5 data-[state=checked]:translate-x-[22px]" />
                  </Switch.Root>
                </div>

                <div className={`flex items-center justify-between p-4 rounded-xl ${theme === 'dark' ? 'bg-gray-800/50' : 'bg-gray-50'}`}>
                  <div>
                    <p className="font-medium">Maintenance Mode</p>
                    <p className={`text-sm ${theme === 'dark' ? 'text-gray-400' : 'text-gray-600'}`}>Temporarily disable platform access</p>
                  </div>
                  <Switch.Root
                    checked={settings.maintenanceMode}
                    disabled={isLoading || isSaving}
                    onCheckedChange={(checked) => setSettings({ ...settings, maintenanceMode: checked })}
                    className={`w-11 h-6 rounded-full relative transition-colors ${settings.maintenanceMode ? 'bg-[#1DB954]' : theme === 'dark' ? 'bg-gray-700' : 'bg-gray-300'}`}
                  >
                    <Switch.Thumb className="block w-5 h-5 bg-white rounded-full transition-transform translate-x-0.5 data-[state=checked]:translate-x-[22px]" />
                  </Switch.Root>
                </div>

                <div className={`flex items-center justify-between p-4 rounded-xl ${theme === 'dark' ? 'bg-gray-800/50' : 'bg-gray-50'}`}>
                  <div>
                    <p className="font-medium">Display Advertisement</p>
                    <p className={`text-sm ${theme === 'dark' ? 'text-gray-400' : 'text-gray-600'}`}>Show an ad banner on each song card in the mobile app</p>
                  </div>
                  <Switch.Root
                    checked={settings.displayAdvertisement}
                    disabled={isLoading || isSaving}
                    onCheckedChange={(checked) => setSettings({ ...settings, displayAdvertisement: checked })}
                    className={`w-11 h-6 rounded-full relative transition-colors ${settings.displayAdvertisement ? 'bg-[#1DB954]' : theme === 'dark' ? 'bg-gray-700' : 'bg-gray-300'}`}
                  >
                    <Switch.Thumb className="block w-5 h-5 bg-white rounded-full transition-transform translate-x-0.5 data-[state=checked]:translate-x-[22px]" />
                  </Switch.Root>
                </div>
              </div>
            </div>

            <div>
              <h3 className="text-lg font-semibold mb-4 flex items-center gap-2">
                <Bell className="w-5 h-5" />
                Notifications
              </h3>
              <div className="space-y-4">
                <div className={`flex items-center justify-between p-4 rounded-xl ${theme === 'dark' ? 'bg-gray-800/50' : 'bg-gray-50'}`}>
                  <div>
                    <p className="font-medium">Email Notifications</p>
                    <p className={`text-sm ${theme === 'dark' ? 'text-gray-400' : 'text-gray-600'}`}>Send email alerts for important events</p>
                  </div>
                  <Switch.Root
                    checked={settings.emailNotifications}
                    disabled={isLoading || isSaving}
                    onCheckedChange={(checked) => setSettings({ ...settings, emailNotifications: checked })}
                    className={`w-11 h-6 rounded-full relative transition-colors ${settings.emailNotifications ? 'bg-[#1DB954]' : theme === 'dark' ? 'bg-gray-700' : 'bg-gray-300'}`}
                  >
                    <Switch.Thumb className="block w-5 h-5 bg-white rounded-full transition-transform translate-x-0.5 data-[state=checked]:translate-x-[22px]" />
                  </Switch.Root>
                </div>

                <div className={`flex items-center justify-between p-4 rounded-xl ${theme === 'dark' ? 'bg-gray-800/50' : 'bg-gray-50'}`}>
                  <div>
                    <p className="font-medium">Push Notifications</p>
                    <p className={`text-sm ${theme === 'dark' ? 'text-gray-400' : 'text-gray-600'}`}>Enable browser push notifications</p>
                  </div>
                  <Switch.Root
                    checked={settings.pushNotifications}
                    disabled={isLoading || isSaving}
                    onCheckedChange={(checked) => setSettings({ ...settings, pushNotifications: checked })}
                    className={`w-11 h-6 rounded-full relative transition-colors ${settings.pushNotifications ? 'bg-[#1DB954]' : theme === 'dark' ? 'bg-gray-700' : 'bg-gray-300'}`}
                  >
                    <Switch.Thumb className="block w-5 h-5 bg-white rounded-full transition-transform translate-x-0.5 data-[state=checked]:translate-x-[22px]" />
                  </Switch.Root>
                </div>
              </div>
            </div>
          </div>
        </Tabs.Content>

        <Tabs.Content value="access" className="p-6">
          <div className="space-y-6">
            <div>
              <h3 className="text-lg font-semibold mb-4 flex items-center gap-2">
                <Lock className="w-5 h-5" />
                Content Access Rules
              </h3>
              <div className="space-y-4">
                <div className={`flex items-center justify-between p-4 rounded-xl ${theme === 'dark' ? 'bg-gray-800/50' : 'bg-gray-50'}`}>
                  <div>
                    <p className="font-medium">Require Email Verification</p>
                    <p className={`text-sm ${theme === 'dark' ? 'text-gray-400' : 'text-gray-600'}`}>Users must verify email before accessing content</p>
                  </div>
                  <Switch.Root
                    checked={settings.requireEmailVerification}
                    disabled={isLoading || isSaving}
                    onCheckedChange={(checked) => setSettings({ ...settings, requireEmailVerification: checked })}
                    className={`w-11 h-6 rounded-full relative transition-colors ${settings.requireEmailVerification ? 'bg-[#1DB954]' : theme === 'dark' ? 'bg-gray-700' : 'bg-gray-300'}`}
                  >
                    <Switch.Thumb className="block w-5 h-5 bg-white rounded-full transition-transform translate-x-0.5 data-[state=checked]:translate-x-[22px]" />
                  </Switch.Root>
                </div>

                <div className={`flex items-center justify-between p-4 rounded-xl ${theme === 'dark' ? 'bg-gray-800/50' : 'bg-gray-50'}`}>
                  <div>
                    <p className="font-medium">Allow Guest Access</p>
                    <p className={`text-sm ${theme === 'dark' ? 'text-gray-400' : 'text-gray-600'}`}>Let users browse without creating an account</p>
                  </div>
                  <Switch.Root
                    checked={settings.allowGuestAccess}
                    disabled={isLoading || isSaving}
                    onCheckedChange={(checked) => setSettings({ ...settings, allowGuestAccess: checked })}
                    className={`w-11 h-6 rounded-full relative transition-colors ${settings.allowGuestAccess ? 'bg-[#1DB954]' : theme === 'dark' ? 'bg-gray-700' : 'bg-gray-300'}`}
                  >
                    <Switch.Thumb className="block w-5 h-5 bg-white rounded-full transition-transform translate-x-0.5 data-[state=checked]:translate-x-[22px]" />
                  </Switch.Root>
                </div>
              </div>
            </div>
          </div>
        </Tabs.Content>

        <Tabs.Content value="appearance" className="p-6">
          <div className="space-y-6">
            <div>
              <h3 className="text-lg font-semibold mb-4 flex items-center gap-2">
                <Palette className="w-5 h-5" />
                Theme & Display
              </h3>

              <div className={`p-6 rounded-xl ${theme === 'dark' ? 'bg-gray-800/50' : 'bg-gray-50'}`}>
                <div className="flex items-center justify-between mb-6">
                  <div>
                    <p className="font-medium">Dark Mode</p>
                    <p className={`text-sm ${theme === 'dark' ? 'text-gray-400' : 'text-gray-600'}`}>Toggle between light and dark themes</p>
                  </div>
                  <Switch.Root
                    checked={theme === 'dark'}
                    onCheckedChange={toggleTheme}
                    className={`w-11 h-6 rounded-full relative transition-colors ${theme === 'dark' ? 'bg-[#1DB954]' : 'bg-gray-300'}`}
                  >
                    <Switch.Thumb className="block w-5 h-5 bg-white rounded-full transition-transform translate-x-0.5 data-[state=checked]:translate-x-[22px]" />
                  </Switch.Root>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className={`p-4 rounded-lg border-2 cursor-pointer transition-all ${theme === 'light' ? 'border-[#1DB954] bg-white' : 'border-gray-600 bg-gray-700'}`}>
                    <div className="w-full h-20 bg-white rounded mb-2 border border-gray-200"></div>
                    <p className="text-sm font-medium text-center">Light Mode</p>
                  </div>
                  <div className={`p-4 rounded-lg border-2 cursor-pointer transition-all ${theme === 'dark' ? 'border-[#1DB954] bg-[#1a1a1a]' : 'border-gray-300 bg-gray-100'}`}>
                    <div className="w-full h-20 bg-[#0a0a0a] rounded mb-2 border border-gray-800"></div>
                    <p className="text-sm font-medium text-center">Dark Mode</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </Tabs.Content>
      </Tabs.Root>

      <div className="flex justify-end">
        <button
          type="button"
          onClick={saveSettings}
          disabled={isLoading || isSaving}
          className={`text-white px-8 py-3 rounded-xl font-medium transition-all ${
            isLoading || isSaving
              ? 'bg-[#1DB954]/60 cursor-not-allowed'
              : 'bg-[#1DB954] hover:bg-[#1ed760]'
          }`}
        >
          {isSaving ? 'Saving...' : 'Save All Changes'}
        </button>
      </div>
    </div>
  );
}
