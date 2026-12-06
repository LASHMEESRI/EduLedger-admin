import { CheckCircle2, KeyRound, Palette, User } from 'lucide-react';
import React, { useState } from 'react';
import { ThemeSwitcher } from '../components/ui/ThemeSwitcher';
import { useAuth } from '../context/AuthContext';
import { apiRequest } from '../services/api';

export function SettingsPage() {
  const { admin, updateAdminProfile } = useAuth();
  const [fullName, setFullName] = useState(admin?.fullName || '');
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileMsg, setProfileMsg] = useState<string | null>(null);
  const [profileErr, setProfileErr] = useState<string | null>(null);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [savingPw, setSavingPw] = useState(false);
  const [pwMsg, setPwMsg] = useState<string | null>(null);
  const [pwErr, setPwErr] = useState<string | null>(null);

  const handleProfileSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileMsg(null);
    setProfileErr(null);
    setSavingProfile(true);
    try {
      await updateAdminProfile(fullName);
      setProfileMsg('Administrator profile updated.');
    } catch (err) {
      setProfileErr(err instanceof Error ? err.message : 'Failed to update profile.');
    } finally {
      setSavingProfile(false);
    }
  };

  const handlePasswordSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwMsg(null);
    setPwErr(null);
    setSavingPw(true);
    try {
      await apiRequest('/api/auth/password', {
        method: 'PUT',
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      setCurrentPassword('');
      setNewPassword('');
      setPwMsg('Password updated successfully.');
    } catch (err) {
      setPwErr(err instanceof Error ? err.message : 'Failed to update password.');
    } finally {
      setSavingPw(false);
    }
  };

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
          Portal Settings
        </h2>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Manage administrator profile, security credentials, and appearance preferences
        </p>
      </div>

      {/* Appearance */}
      <div className="rounded-xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-2xs flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="h-7 w-7 rounded-lg bg-indigo-50 dark:bg-indigo-950/60 flex items-center justify-center shrink-0">
            <Palette className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
          </div>
          <div>
            <div className="text-sm font-semibold">Theme Preference</div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Choose Light, Dark, or follow your operating system preference automatically.
            </p>
          </div>
        </div>
        <ThemeSwitcher />
      </div>

      {/* Admin Profile */}
      <form
        onSubmit={handleProfileSave}
        className="rounded-xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-2xs space-y-4 text-xs"
      >
        <div className="flex items-center gap-2 text-sm font-semibold">
          <User className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
          <span>Administrator Profile</span>
        </div>

        {profileMsg && (
          <div className="flex items-center gap-2 text-emerald-600 dark:text-emerald-400">
            <CheckCircle2 className="h-4 w-4" />
            <span>{profileMsg}</span>
          </div>
        )}
        {profileErr && <div className="text-red-600 dark:text-red-400">{profileErr}</div>}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block font-medium mb-1">Admin ID</label>
            <input
              type="text"
              value={admin?.adminId || ''}
              disabled
              className="w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 px-3 py-2 font-mono opacity-75"
            />
          </div>
          <div>
            <label className="block font-medium mb-1">Email Address</label>
            <input
              type="email"
              value={admin?.email || ''}
              disabled
              className="w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 px-3 py-2 opacity-75"
            />
          </div>
        </div>

        <div>
          <label className="block font-medium mb-1">Full Name</label>
          <input
            type="text"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            className="w-full max-w-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2"
            required
          />
        </div>

        <button
          type="submit"
          disabled={savingProfile}
          className="rounded-lg bg-indigo-600 px-4 py-2 font-medium text-white hover:bg-indigo-700 disabled:opacity-50 cursor-pointer"
        >
          {savingProfile ? 'Saving...' : 'Update Profile'}
        </button>
      </form>

      {/* Change Password */}
      <form
        onSubmit={handlePasswordSave}
        className="rounded-xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-2xs space-y-4 text-xs"
      >
        <div className="flex items-center gap-2 text-sm font-semibold">
          <KeyRound className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
          <span>Security & Password</span>
        </div>

        {pwMsg && (
          <div className="flex items-center gap-2 text-emerald-600 dark:text-emerald-400">
            <CheckCircle2 className="h-4 w-4" />
            <span>{pwMsg}</span>
          </div>
        )}
        {pwErr && <div className="text-red-600 dark:text-red-400">{pwErr}</div>}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block font-medium mb-1">Current Password</label>
            <input
              type="password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2"
              required
            />
          </div>
          <div>
            <label className="block font-medium mb-1">New Password (min 8 chars)</label>
            <input
              type="password"
              minLength={8}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2"
              required
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={savingPw}
          className="rounded-lg bg-slate-900 dark:bg-slate-100 px-4 py-2 font-medium text-white dark:text-slate-900 hover:opacity-90 disabled:opacity-50 cursor-pointer"
        >
          {savingPw ? 'Updating...' : 'Change Password'}
        </button>
      </form>
    </div>
  );
}
