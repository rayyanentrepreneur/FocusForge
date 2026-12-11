import React, { useState, useRef, useEffect } from 'react';
import {
  AlertCircle,
  Check,
  Copy,
  Download,
  LogOut,
  RefreshCw,
  Trash2,
  Upload,
  User as UserIcon,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useToast } from '../../context/ToastContext';
import { playCompletionChime } from '../../utils/sound';
import { requestNotificationPermission } from '../../utils/notifications';
import { validateAvatarFile } from '../../services/storageService';
import { ConfirmDialog } from '../common/ConfirmDialog';

export const SettingsView: React.FC = () => {
  const {
    settings,
    updateSettings,
    exportBackup,
    exportCSV,
    importBackup,
    resetAllData,
    loadSampleData,
    setOnboardingModalOpen,
    setShortcutsModalOpen,
    currentUser,
    signInWithGoogle,
    signOutUser,
    resetPassword,
    updateUserProfileInfo,
    removeUserAvatar,
    deleteUserAccount,
    setAuthModalOpen,
    setAuthModalTab,
    isOnline,
    syncStatus,
    pendingSyncCount,
    lastSyncedAt,
    syncNow,
  } = useApp();
  const { showToast } = useToast();

  const [studentName, setStudentName] = useState(
    currentUser?.displayName || settings.studentName || ''
  );
  const [dailyGoal, setDailyGoal] = useState(settings.dailyGoalMinutes || 120);
  const [weeklyGoal, setWeeklyGoal] = useState(settings.weeklyGoalMinutes || 600);
  const [focusDuration, setFocusDuration] = useState(settings.focusDurationMinutes || 25);
  const [shortBreak, setShortBreak] = useState(settings.shortBreakMinutes || 5);
  const [longBreak, setLongBreak] = useState(settings.longBreakMinutes || 15);
  const [longBreakInterval, setLongBreakInterval] = useState(settings.longBreakInterval || 4);

  const [avatarProgress, setAvatarProgress] = useState<number | null>(null);
  const [profileStatus, setProfileStatus] = useState<{ message: string; isError?: boolean } | null>(
    null
  );
  const [timingError, setTimingError] = useState<string>('');
  const [statusMessage, setStatusMessage] = useState<{ message: string; isError?: boolean } | null>(
    null
  );
  const [isResetConfirmOpen, setIsResetConfirmOpen] = useState(false);
  const [isSampleConfirmOpen, setIsSampleConfirmOpen] = useState(false);
  const [isDeleteAccountOpen, setIsDeleteAccountOpen] = useState(false);
  const [deletePassword, setDeletePassword] = useState('');
  const [deleteRequiresReauth, setDeleteRequiresReauth] = useState(false);
  const [deleteError, setDeleteError] = useState('');
  const [deletingAccount, setDeletingAccount] = useState(false);
  const [copiedDomain, setCopiedDomain] = useState(false);

  const backupInputRef = useRef<HTMLInputElement>(null);
  const avatarInputRef = useRef<HTMLInputElement>(null);

  // Sync local form state when Firestore hydrates settings / user profile asynchronously
  useEffect(() => {
    setStudentName(currentUser?.displayName || settings.studentName || '');
  }, [currentUser?.displayName, settings.studentName]);

  useEffect(() => {
    setDailyGoal(settings.dailyGoalMinutes || 120);
    setWeeklyGoal(settings.weeklyGoalMinutes || 600);
    setFocusDuration(settings.focusDurationMinutes || 25);
    setShortBreak(settings.shortBreakMinutes || 5);
    setLongBreak(settings.longBreakMinutes || 15);
    setLongBreakInterval(settings.longBreakInterval || 4);
  }, [
    settings.dailyGoalMinutes,
    settings.weeklyGoalMinutes,
    settings.focusDurationMinutes,
    settings.shortBreakMinutes,
    settings.longBreakMinutes,
    settings.longBreakInterval,
  ]);

  // Escape handler for Delete Account modal
  useEffect(() => {
    if (!isDeleteAccountOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !deletingAccount) {
        e.preventDefault();
        setIsDeleteAccountOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isDeleteAccountOpen, deletingAccount]);

  const handleCopyDomain = () => {
    navigator.clipboard.writeText('https://focusforge0.xyz');
    setCopiedDomain(true);
    showToast({ title: 'URL copied to clipboard' });
    setTimeout(() => setCopiedDomain(false), 2000);
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileStatus(null);
    const clean = studentName.trim() || 'Student';
    updateSettings({ studentName: clean });

    if (currentUser) {
      const res = await updateUserProfileInfo(clean);
      if (res.success) {
        setProfileStatus({ message: 'Profile updated.' });
        showToast({ title: 'Profile updated', variant: 'success' });
      } else {
        setProfileStatus({ message: res.error || 'Could not update profile.', isError: true });
      }
    } else {
      setProfileStatus({ message: 'Display name saved locally.' });
      showToast({ title: 'Display name saved locally', variant: 'success' });
    }
  };

  const handleAvatarSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (avatarInputRef.current) avatarInputRef.current.value = '';
    if (!file || !currentUser) return;

    const validationError = validateAvatarFile(file);
    if (validationError) {
      setProfileStatus({ message: validationError, isError: true });
      return;
    }

    setProfileStatus(null);
    setAvatarProgress(0);
    const res = await updateUserProfileInfo(studentName || currentUser.displayName || '', file, (pct) => {
      setAvatarProgress(pct);
    });
    setAvatarProgress(null);

    if (res.success) {
      setProfileStatus({ message: 'Profile picture uploaded.' });
      showToast({ title: 'Profile picture updated', variant: 'success' });
    } else {
      setProfileStatus({
        message: res.error || 'Failed to upload profile image.',
        isError: true,
      });
    }
  };

  const handleRemoveAvatar = async () => {
    setProfileStatus(null);
    const res = await removeUserAvatar();
    if (res.success) {
      setProfileStatus({ message: 'Profile picture removed.' });
      showToast({ title: 'Profile picture removed' });
    } else {
      setProfileStatus({ message: res.error || 'Could not remove avatar.', isError: true });
    }
  };

  const handleSaveTiming = (e: React.FormEvent) => {
    e.preventDefault();
    if (!Number.isFinite(dailyGoal) || dailyGoal < 15 || dailyGoal > 720) {
      setTimingError('Daily focus goal must be between 15 and 720 minutes.');
      return;
    }
    if (!Number.isFinite(weeklyGoal) || weeklyGoal < 30 || weeklyGoal > 5040) {
      setTimingError('Weekly focus goal must be between 30 and 5040 minutes.');
      return;
    }
    if (!Number.isFinite(focusDuration) || focusDuration < 1 || focusDuration > 180) {
      setTimingError('Focus duration must be between 1 and 180 minutes.');
      return;
    }
    if (!Number.isFinite(shortBreak) || shortBreak < 1 || shortBreak > 60) {
      setTimingError('Short break must be between 1 and 60 minutes.');
      return;
    }
    if (!Number.isFinite(longBreak) || longBreak < 1 || longBreak > 90) {
      setTimingError('Long break must be between 1 and 90 minutes.');
      return;
    }
    if (!Number.isFinite(longBreakInterval) || longBreakInterval < 1 || longBreakInterval > 12) {
      setTimingError('Sessions before long break must be between 1 and 12.');
      return;
    }

    setTimingError('');
    updateSettings({
      dailyGoalMinutes: Math.round(dailyGoal),
      weeklyGoalMinutes: Math.round(weeklyGoal),
      focusDurationMinutes: Math.round(focusDuration),
      shortBreakMinutes: Math.round(shortBreak),
      longBreakMinutes: Math.round(longBreak),
      longBreakInterval: Math.round(longBreakInterval),
    });
    showToast({ title: 'Timer & goal settings saved', variant: 'success' });
  };

  const handleExportJSON = () => {
    const jsonStr = exportBackup();
    const blob = new Blob([jsonStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `focusforge-backup-${new Date().toISOString().split('T')[0]}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast({ title: 'JSON backup exported', variant: 'success' });
  };

  const handleExportCSV = () => {
    const csvStr = exportCSV();
    const blob = new Blob([csvStr], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `focusforge-study-data-${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast({ title: 'CSV study log exported', variant: 'success' });
  };

  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      const content = event.target?.result as string;
      const res = importBackup(content);
      if (res.success) {
        setStatusMessage({ message: 'Backup restored successfully.' });
        showToast({ title: 'Backup restored', variant: 'success' });
      } else {
        setStatusMessage({ message: res.error || 'Failed to import backup.', isError: true });
        showToast({ title: 'Backup import failed', description: res.error, variant: 'error' });
      }
    };
    reader.readAsText(file);
    if (backupInputRef.current) backupInputRef.current.value = '';
  };

  const handleToggleNotifications = async () => {
    if (!settings.notificationsEnabled) {
      const granted = await requestNotificationPermission();
      updateSettings({ notificationsEnabled: granted });
      if (!granted) {
        setStatusMessage({
          message: 'Browser notifications were denied. Allow notifications in browser site settings.',
          isError: true,
        });
      } else {
        showToast({ title: 'Browser notifications enabled', variant: 'success' });
      }
    } else {
      updateSettings({ notificationsEnabled: false });
      showToast({ title: 'Browser notifications muted' });
    }
  };

  const handleSendPasswordReset = async () => {
    if (!currentUser?.email) return;
    const res = await resetPassword(currentUser.email);
    if (res.success) {
      setStatusMessage({ message: `Password reset email sent to ${currentUser.email}.` });
      showToast({ title: 'Password reset email sent', variant: 'success' });
    } else {
      setStatusMessage({ message: res.error || 'Failed to send reset email.', isError: true });
    }
  };

  const handleDeleteAccountConfirm = async () => {
    setDeleteError('');
    setDeletingAccount(true);
    const res = await deleteUserAccount(deletePassword || undefined);
    setDeletingAccount(false);

    if (res.success) {
      setIsDeleteAccountOpen(false);
      setDeletePassword('');
      setDeleteRequiresReauth(false);
      showToast({ title: 'Account permanently deleted' });
    } else {
      if (res.requiresReauth) setDeleteRequiresReauth(true);
      setDeleteError(res.error || 'Could not delete account.');
    }
  };

  return (
    <div className="p-4 sm:p-8 lg:p-10 max-w-4xl mx-auto space-y-8">
      <div className="pb-6 border-b border-neutral-200 dark:border-neutral-800">
        <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-neutral-950 dark:text-white">
          Settings
        </h1>
        <p className="text-xs sm:text-sm text-neutral-500 mt-1">
          Manage profile, account synchronization, Pomodoro rules, exports, and preferences.
        </p>
      </div>

      {statusMessage && (
        <div className="p-3.5 rounded-md border border-neutral-300 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900 text-xs flex items-center justify-between">
          <span>{statusMessage.message}</span>
          <button onClick={() => setStatusMessage(null)} className="text-neutral-500 hover:text-neutral-900 dark:hover:text-white">
            Dismiss
          </button>
        </div>
      )}

      {/* Profile & Avatar */}
      <section className="p-6 border border-neutral-200 dark:border-neutral-800 rounded-lg bg-white dark:bg-[#111111] space-y-5">
        <h2 className="text-sm font-semibold text-neutral-950 dark:text-white">Profile</h2>

        <div className="flex flex-col sm:flex-row sm:items-center gap-5">
          <div className="w-16 h-16 rounded-full border border-neutral-200 dark:border-neutral-800 bg-neutral-100 dark:bg-neutral-900 overflow-hidden flex items-center justify-center shrink-0">
            {currentUser?.photoURL ? (
              <img
                src={currentUser.photoURL}
                alt={currentUser.displayName || 'Profile avatar'}
                className="w-full h-full object-cover"
              />
            ) : (
              <UserIcon className="w-6 h-6 text-neutral-400" />
            )}
          </div>

          <div className="space-y-2 flex-1">
            {currentUser ? (
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="file"
                  ref={avatarInputRef}
                  accept="image/jpeg,image/png,image/webp,image/gif"
                  onChange={handleAvatarSelected}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => avatarInputRef.current?.click()}
                  disabled={avatarProgress !== null}
                  className="px-3 py-1.5 text-xs font-medium border border-neutral-200 dark:border-neutral-800 rounded-md hover:bg-neutral-50 dark:hover:bg-neutral-900 disabled:opacity-50"
                >
                  {avatarProgress !== null ? `Uploading ${avatarProgress}%` : 'Upload Photo'}
                </button>
                {currentUser.photoURL && (
                  <button
                    type="button"
                    onClick={handleRemoveAvatar}
                    className="px-3 py-1.5 text-xs text-neutral-500 hover:text-neutral-950 dark:hover:text-white"
                  >
                    Remove
                  </button>
                )}
              </div>
            ) : (
              <p className="text-xs text-neutral-500">
                Sign in to upload a profile photo to Cloud Storage.
              </p>
            )}
            <p className="text-[11px] text-neutral-500">
              Accepted formats: JPG, PNG, WebP, GIF up to 5 MB.
            </p>
          </div>
        </div>

        <form onSubmit={handleSaveProfile} className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-end">
          <div className="flex-1 max-w-sm">
            <label className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1">
              Display Name
            </label>
            <input
              type="text"
              value={studentName}
              onChange={(e) => setStudentName(e.target.value)}
              placeholder="Your name"
              className="w-full px-3 py-2 text-sm bg-white dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 rounded-md"
            />
          </div>
          <button
            type="submit"
            className="px-4 py-2 text-xs font-semibold bg-neutral-950 text-white dark:bg-white dark:text-neutral-950 rounded-md min-h-[38px]"
          >
            Save Profile
          </button>
        </form>

        {profileStatus && (
          <p className="text-xs text-neutral-700 dark:text-neutral-300">{profileStatus.message}</p>
        )}
      </section>

      {/* Account & Cloud Sync */}
      <section className="p-6 border border-neutral-200 dark:border-neutral-800 rounded-lg bg-white dark:bg-[#111111] space-y-4">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <h2 className="text-sm font-semibold text-neutral-950 dark:text-white">
            Account &amp; Cloud Sync
          </h2>
          <span className="text-xs font-mono text-neutral-500">
            {isOnline ? 'Online' : 'Offline'}
          </span>
        </div>

        <div className="p-4 rounded-md bg-neutral-50 dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="text-xs font-semibold text-neutral-950 dark:text-white">
              {currentUser
                ? currentUser.email || currentUser.displayName || 'Authenticated Account'
                : 'Local Storage Mode'}
            </div>
            <div className="text-xs text-neutral-500">
              {currentUser
                ? `${
                    pendingSyncCount === 0
                      ? 'All changes synced.'
                      : `${pendingSyncCount} action(s) queued.`
                  } Last sync: ${
                    lastSyncedAt
                      ? lastSyncedAt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
                      : 'Pending'
                  }`
                : 'Data is saved only on this browser until you sign in.'}
            </div>
          </div>

          {currentUser ? (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={syncNow}
                disabled={!isOnline || syncStatus === 'syncing'}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-neutral-950 text-white dark:bg-white dark:text-neutral-950 rounded-md disabled:opacity-50"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${syncStatus === 'syncing' ? 'animate-spin' : ''}`} />
                <span>{syncStatus === 'syncing' ? 'Syncing...' : 'Sync Now'}</span>
              </button>
              {currentUser.email && (
                <button
                  type="button"
                  onClick={handleSendPasswordReset}
                  className="px-3 py-1.5 text-xs font-medium border border-neutral-200 dark:border-neutral-800 rounded-md hover:bg-neutral-100 dark:hover:bg-neutral-900"
                >
                  Reset Password
                </button>
              )}
              <button
                type="button"
                onClick={signOutUser}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-neutral-200 dark:border-neutral-800 rounded-md hover:bg-neutral-100 dark:hover:bg-neutral-900"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Sign Out</span>
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setAuthModalTab('login');
                  setAuthModalOpen(true);
                }}
                className="px-3.5 py-2 text-xs font-semibold bg-neutral-950 text-white dark:bg-white dark:text-neutral-950 rounded-md"
              >
                Sign In / Sign Up
              </button>
              <button
                type="button"
                onClick={() => signInWithGoogle()}
                className="px-3.5 py-2 text-xs font-medium border border-neutral-200 dark:border-neutral-800 rounded-md"
              >
                Google
              </button>
            </div>
          )}
        </div>
      </section>

      {/* Timer & Study Goals */}
      <form
        onSubmit={handleSaveTiming}
        className="p-6 border border-neutral-200 dark:border-neutral-800 rounded-lg bg-white dark:bg-[#111111] space-y-5"
      >
        <h2 className="text-sm font-semibold text-neutral-950 dark:text-white">
          Goals &amp; Pomodoro Configuration
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1">
              Daily Focus Goal (min)
            </label>
            <input
              type="number"
              min={15}
              max={720}
              step={15}
              value={dailyGoal}
              onChange={(e) => setDailyGoal(Number(e.target.value))}
              className="w-full px-3 py-2 text-sm font-mono bg-white dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 rounded-md"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1">
              Weekly Focus Goal (min)
            </label>
            <input
              type="number"
              min={30}
              max={5040}
              step={30}
              value={weeklyGoal}
              onChange={(e) => setWeeklyGoal(Number(e.target.value))}
              className="w-full px-3 py-2 text-sm font-mono bg-white dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 rounded-md"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1">
              Focus Duration (min)
            </label>
            <input
              type="number"
              min={1}
              max={180}
              value={focusDuration}
              onChange={(e) => setFocusDuration(Number(e.target.value))}
              className="w-full px-3 py-2 text-sm font-mono bg-white dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 rounded-md"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1">
              Short Break (min)
            </label>
            <input
              type="number"
              min={1}
              max={60}
              value={shortBreak}
              onChange={(e) => setShortBreak(Number(e.target.value))}
              className="w-full px-3 py-2 text-sm font-mono bg-white dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 rounded-md"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1">
              Long Break (min)
            </label>
            <input
              type="number"
              min={1}
              max={90}
              value={longBreak}
              onChange={(e) => setLongBreak(Number(e.target.value))}
              className="w-full px-3 py-2 text-sm font-mono bg-white dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 rounded-md"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1">
              Sessions Before Long Break
            </label>
            <input
              type="number"
              min={1}
              max={12}
              value={longBreakInterval}
              onChange={(e) => setLongBreakInterval(Number(e.target.value))}
              className="w-full px-3 py-2 text-sm font-mono bg-white dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 rounded-md"
            />
          </div>
        </div>

        <div className="flex flex-wrap gap-6 pt-2 text-xs">
          <label className="inline-flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={settings.autoStartBreak}
              onChange={(e) => updateSettings({ autoStartBreak: e.target.checked })}
              className="accent-neutral-950 dark:accent-white"
            />
            <span>Auto-start breaks after focus completes</span>
          </label>
          <label className="inline-flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={settings.autoStartFocus}
              onChange={(e) => updateSettings({ autoStartFocus: e.target.checked })}
              className="accent-neutral-950 dark:accent-white"
            />
            <span>Auto-start next focus session after break</span>
          </label>
        </div>

        {timingError && (
          <p className="text-xs text-neutral-900 dark:text-neutral-100 border border-neutral-300 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900 px-3 py-2 rounded-md">
            {timingError}
          </p>
        )}

        <div className="flex justify-end">
          <button
            type="submit"
            className="px-5 py-2 text-xs font-semibold bg-neutral-950 text-white dark:bg-white dark:text-neutral-950 rounded-md"
          >
            Save Timer Settings
          </button>
        </div>
      </form>

      {/* Appearance, Sound & Notifications */}
      <section className="p-6 border border-neutral-200 dark:border-neutral-800 rounded-lg bg-white dark:bg-[#111111] space-y-4">
        <h2 className="text-sm font-semibold text-neutral-950 dark:text-white">
          Interface &amp; Alerts
        </h2>

        <div className="divide-y divide-neutral-100 dark:divide-neutral-800 text-xs">
          <div className="py-3 flex items-center justify-between gap-4">
            <div>
              <div className="font-medium text-neutral-950 dark:text-white">Appearance</div>
              <div className="text-neutral-500">Switch between light and dark monochrome themes.</div>
            </div>
            <div className="inline-flex p-1 bg-neutral-100 dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-md">
              <button
                type="button"
                onClick={() => updateSettings({ theme: 'light' })}
                className={`px-3 py-1 rounded ${
                  settings.theme === 'light'
                    ? 'bg-neutral-950 text-white dark:bg-white dark:text-neutral-950'
                    : 'text-neutral-500'
                }`}
              >
                Light
              </button>
              <button
                type="button"
                onClick={() => updateSettings({ theme: 'dark' })}
                className={`px-3 py-1 rounded ${
                  settings.theme === 'dark'
                    ? 'bg-neutral-950 text-white dark:bg-white dark:text-neutral-950'
                    : 'text-neutral-500'
                }`}
              >
                Dark
              </button>
            </div>
          </div>

          <div className="py-3 flex items-center justify-between gap-4">
            <div>
              <div className="font-medium text-neutral-950 dark:text-white">Audio Chimes</div>
              <div className="text-neutral-500">Play subtle synthesized tone on session transitions.</div>
            </div>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => playCompletionChime()}
                className="underline text-neutral-600 dark:text-neutral-400"
              >
                Test
              </button>
              <input
                type="checkbox"
                checked={settings.soundEnabled}
                onChange={(e) => updateSettings({ soundEnabled: e.target.checked })}
                className="w-4 h-4 accent-neutral-950 dark:accent-white"
              />
            </div>
          </div>

          <div className="py-3 flex items-center justify-between gap-4">
            <div>
              <div className="font-medium text-neutral-950 dark:text-white">
                Browser Notifications
              </div>
              <div className="text-neutral-500">Notify when a session or break concludes.</div>
            </div>
            <button
              type="button"
              onClick={handleToggleNotifications}
              className="px-3 py-1.5 border border-neutral-200 dark:border-neutral-800 rounded-md font-medium"
            >
              {settings.notificationsEnabled ? 'Enabled' : 'Enable'}
            </button>
          </div>
        </div>
      </section>

      {/* Data Export, Import & Official Domain */}
      <section className="p-6 border border-neutral-200 dark:border-neutral-800 rounded-lg bg-white dark:bg-[#111111] space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-neutral-950 dark:text-white">
              Data Export &amp; Domain
            </h2>
            <p className="text-xs text-neutral-500 mt-0.5">
              Official web address: <span className="font-mono">https://focusforge0.xyz</span>
            </p>
          </div>
          <button
            type="button"
            onClick={handleCopyDomain}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs border border-neutral-200 dark:border-neutral-800 rounded-md self-start"
          >
            {copiedDomain ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copiedDomain ? 'Copied URL' : 'Copy URL'}</span>
          </button>
        </div>

        <div className="flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={handleExportJSON}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium border border-neutral-200 dark:border-neutral-800 rounded-md hover:bg-neutral-50 dark:hover:bg-neutral-900"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export JSON</span>
          </button>

          <button
            type="button"
            onClick={handleExportCSV}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium border border-neutral-200 dark:border-neutral-800 rounded-md hover:bg-neutral-50 dark:hover:bg-neutral-900"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export CSV</span>
          </button>

          <input
            type="file"
            ref={backupInputRef}
            onChange={handleImportFile}
            accept=".json"
            className="hidden"
          />
          <button
            type="button"
            onClick={() => backupInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium border border-neutral-200 dark:border-neutral-800 rounded-md hover:bg-neutral-50 dark:hover:bg-neutral-900"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>Import JSON</span>
          </button>

          <button
            type="button"
            onClick={() => setIsSampleConfirmOpen(true)}
            className="px-3.5 py-2 text-xs font-medium border border-neutral-200 dark:border-neutral-800 rounded-md hover:bg-neutral-50 dark:hover:bg-neutral-900"
          >
            Load Sample Data
          </button>

          <button
            type="button"
            onClick={() => setOnboardingModalOpen(true)}
            className="px-3.5 py-2 text-xs font-medium border border-neutral-200 dark:border-neutral-800 rounded-md hover:bg-neutral-50 dark:hover:bg-neutral-900"
          >
            Welcome Guide
          </button>

          <button
            type="button"
            onClick={() => setShortcutsModalOpen(true)}
            className="px-3.5 py-2 text-xs font-medium border border-neutral-200 dark:border-neutral-800 rounded-md hover:bg-neutral-50 dark:hover:bg-neutral-900"
          >
            Keyboard Shortcuts
          </button>
        </div>

        {/* Danger Zone */}
        <div className="pt-4 border-t border-neutral-200 dark:border-neutral-800 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <div className="text-xs font-semibold text-neutral-950 dark:text-white">
                Reset Local Workspace
              </div>
              <div className="text-xs text-neutral-500">
                Clears tasks, plans, and session logs stored in this browser.
              </div>
            </div>
            <button
              type="button"
              onClick={() => setIsResetConfirmOpen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium border border-neutral-300 dark:border-neutral-700 rounded-md hover:bg-neutral-100 dark:hover:bg-neutral-900 self-start"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Reset Local Data</span>
            </button>
          </div>

          {currentUser && (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-3 border-t border-neutral-100 dark:border-neutral-800/70">
              <div>
                <div className="text-xs font-semibold text-neutral-950 dark:text-white">
                  Delete Account
                </div>
                <div className="text-xs text-neutral-500">
                  Permanently remove your account, avatar, and all cloud-stored study records.
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setDeleteError('');
                  setDeletePassword('');
                  setDeleteRequiresReauth(false);
                  setIsDeleteAccountOpen(true);
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-neutral-950 text-white dark:bg-white dark:text-neutral-950 rounded-md self-start"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Delete Account</span>
              </button>
            </div>
          )}
        </div>
      </section>

      <ConfirmDialog
        isOpen={isSampleConfirmOpen}
        title="Load sample study data?"
        description="Replaces current workspace items with 7 days of example tasks, plans, and sessions."
        confirmLabel="Load Data"
        onCancel={() => setIsSampleConfirmOpen(false)}
        onConfirm={() => {
          loadSampleData();
          setIsSampleConfirmOpen(false);
          showToast({ title: 'Sample data loaded', variant: 'success' });
        }}
      />

      <ConfirmDialog
        isOpen={isResetConfirmOpen}
        title="Reset local data?"
        description="This removes all locally cached tasks, sessions, and daily plans on this browser."
        confirmLabel="Reset Local Data"
        tone="destructive"
        onCancel={() => setIsResetConfirmOpen(false)}
        onConfirm={() => {
          resetAllData();
          setIsResetConfirmOpen(false);
          showToast({ title: 'Local data reset' });
        }}
      />

      {/* Delete Account Modal */}
      {isDeleteAccountOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50"
          role="dialog"
          aria-modal="true"
          onClick={() => !deletingAccount && setIsDeleteAccountOpen(false)}
        >
          <div
            className="animate-ff-modal w-full max-w-sm bg-white dark:bg-[#111111] border border-neutral-200 dark:border-neutral-800 rounded-lg p-5 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <h3 className="text-sm font-semibold">Delete FocusForge Account</h3>
            </div>
            <p className="text-xs text-neutral-600 dark:text-neutral-400">
              All tasks, focus sessions, study plans, and profile files will be permanently deleted.
            </p>
            {deleteError && (
              <p className="text-xs p-2.5 border border-neutral-300 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900 rounded">
                {deleteError}
              </p>
            )}
            {deleteRequiresReauth && (
              <div>
                <label className="block text-xs font-medium mb-1">Confirm Current Password</label>
                <input
                  type="password"
                  value={deletePassword}
                  onChange={(e) => setDeletePassword(e.target.value)}
                  placeholder="Enter password to confirm"
                  className="w-full px-3 py-2 text-xs bg-white dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 rounded-md"
                />
              </div>
            )}
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setIsDeleteAccountOpen(false)}
                disabled={deletingAccount}
                className="px-3.5 py-1.5 text-xs border border-neutral-200 dark:border-neutral-800 rounded-md disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                onClick={handleDeleteAccountConfirm}
                disabled={deletingAccount}
                className="px-3.5 py-1.5 text-xs font-semibold bg-neutral-950 text-white dark:bg-white dark:text-neutral-950 rounded-md disabled:opacity-50"
              >
                {deletingAccount ? 'Deleting...' : 'Delete Permanently'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
