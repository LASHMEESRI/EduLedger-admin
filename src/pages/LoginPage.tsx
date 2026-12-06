import {
  AlertTriangle,
  Database,
  Eye,
  EyeOff,
  GraduationCap,
  Lock,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';
import React, { useState } from 'react';
import { ThemeSwitcher } from '../components/ui/ThemeSwitcher';
import { useAuth } from '../context/AuthContext';

export function LoginPage() {
  const { setupStatus, refreshSetupStatus, login, setupFirstAdmin } = useAuth();

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [checkingDb, setCheckingDb] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isFirstRunSetup = setupStatus.dbConnected && setupStatus.setupRequired;

  const handleDbRetry = async () => {
    setCheckingDb(true);
    await refreshSetupStatus();
    setCheckingDb(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!setupStatus.dbConnected) {
      setError('MongoDB Atlas is not connected yet. Configure MONGODB_URI in environment secrets.');
      return;
    }

    if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError('Please enter a valid administrator email address.');
      return;
    }

    if (isFirstRunSetup) {
      if (fullName.trim().length < 2) {
        setError('Full name must be at least 2 characters.');
        return;
      }
      if (password.length < 8) {
        setError('Password must be at least 8 characters long.');
        return;
      }
      if (password !== confirmPassword) {
        setError('Passwords do not match.');
        return;
      }
    } else if (!password) {
      setError('Password is required.');
      return;
    }

    setSubmitting(true);
    try {
      if (isFirstRunSetup) {
        await setupFirstAdmin(fullName.trim(), email.trim(), password);
      } else {
        await login(email.trim(), password);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      <header className="h-14 flex items-center justify-between px-6 border-b border-slate-200/90 dark:border-slate-800 bg-white/90 dark:bg-slate-900/90 backdrop-blur-md">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-600 text-white shadow-xs ring-1 ring-indigo-500/30">
            <GraduationCap className="h-4 w-4" />
          </div>
          <span className="font-display text-sm font-bold tracking-tight">
            EduLedger
          </span>
        </div>
        <ThemeSwitcher />
      </header>

      <main className="flex-1 flex items-center justify-center p-4 sm:p-6 bg-[radial-gradient(ellipse_at_top,rgba(79,70,229,0.08),transparent_60%)]">
        <div className="w-full max-w-md space-y-4">
          {!setupStatus.dbConnected && (
            <div className="rounded-xl border border-amber-300 dark:border-amber-800/80 bg-amber-50 dark:bg-amber-950/40 p-4 text-xs">
              <div className="flex items-start gap-3">
                <Database className="h-4 w-4 text-amber-700 dark:text-amber-400 shrink-0 mt-0.5" />
                <div className="flex-1 space-y-2">
                  <p className="font-semibold text-amber-900 dark:text-amber-200">
                    {setupStatus.dbConfigured
                      ? 'MongoDB Atlas Network Access Required'
                      : 'MongoDB Atlas Connection Pending'}
                  </p>
                  {setupStatus.dbConfigured ? (
                    <div className="space-y-1.5 text-amber-800 dark:text-amber-300 leading-relaxed">
                      <p>
                        Your <span className="font-mono font-medium">MONGODB_URI</span> secret is configured, but MongoDB Atlas blocked the connection from this cloud server&apos;s IP address.
                      </p>
                      <ol className="list-decimal list-inside space-y-1">
                        <li>Open MongoDB Atlas → <strong>Security → Network Access</strong>.</li>
                        <li>Click <strong>Add IP Address</strong> and choose <strong>Allow Access from Anywhere (<span className="font-mono">0.0.0.0/0</span>)</strong>.</li>
                        <li>Wait ~60 seconds for Atlas to apply the rule, then click <strong>Retry Connection Check</strong> below.</li>
                      </ol>
                    </div>
                  ) : (
                    <p className="text-amber-800 dark:text-amber-300 leading-relaxed">
                      Configure the <span className="font-mono font-medium">MONGODB_URI</span> environment secret in Settings to connect your MongoDB Atlas cluster.
                    </p>
                  )}
                  <button
                    type="button"
                    onClick={handleDbRetry}
                    disabled={checkingDb}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 dark:border-amber-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-medium text-amber-900 dark:text-amber-200 hover:bg-amber-100/60 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                  >
                    <RefreshCw className={`h-3.5 w-3.5 ${checkingDb ? 'animate-spin' : ''}`} />
                    <span>{checkingDb ? 'Checking...' : 'Retry Connection Check'}</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          <div className="rounded-xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-8 shadow-sm ring-1 ring-slate-950/5 dark:ring-white/5">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800 text-indigo-600 dark:text-indigo-400">
                {isFirstRunSetup ? (
                  <ShieldCheck className="h-4 w-4" />
                ) : (
                  <Lock className="h-4 w-4" />
                )}
              </div>
              <div>
                <h1 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
                  {isFirstRunSetup
                    ? 'Claim Administrator Account'
                    : 'Administrator Sign In'}
                </h1>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {isFirstRunSetup
                    ? 'Create the primary administrator credentials for this portal.'
                    : 'Sign in with your authorized administrator credentials.'}
                </p>
              </div>
            </div>

            {error && (
              <div className="mt-4 flex items-start gap-2.5 rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 px-3.5 py-2.5 text-xs text-red-700 dark:text-red-300">
                <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="mt-5 space-y-4">
              {isFirstRunSetup && (
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                    Full Name
                  </label>
                  <input
                    type="text"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="e.g., Arjun Mehta"
                    disabled={!setupStatus.dbConnected || submitting}
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 disabled:opacity-50"
                    required
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  Email Address
                </label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="admin@institution.edu"
                  disabled={!setupStatus.dbConnected || submitting}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 disabled:opacity-50"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  Password
                </label>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={isFirstRunSetup ? 'Minimum 8 characters' : 'Enter password'}
                    disabled={!setupStatus.dbConnected || submitting}
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2 pr-10 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 disabled:opacity-50"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
              </div>

              {isFirstRunSetup && (
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                    Confirm Password
                  </label>
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Re-enter password"
                    disabled={!setupStatus.dbConnected || submitting}
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 disabled:opacity-50"
                    required
                  />
                </div>
              )}

              <button
                type="submit"
                disabled={!setupStatus.dbConnected || submitting}
                className="w-full rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-500/40 disabled:opacity-50 disabled:cursor-not-allowed transition-colors cursor-pointer"
              >
                {submitting
                  ? 'Authenticating...'
                  : isFirstRunSetup
                  ? 'Create Admin Account & Continue'
                  : 'Sign In to Admin Portal'}
              </button>
            </form>
          </div>
        </div>
      </main>
    </div>
  );
}
