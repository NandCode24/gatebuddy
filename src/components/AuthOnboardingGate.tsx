'use client';

import { ArrowRight, Check, Eye, EyeOff, Loader2, Moon, Sun, X } from 'lucide-react';
import { useEffect, useState } from 'react';

import { useGateBuddy } from '@/context/GateBuddyContext';
import { useTheme } from '@/context/ThemeContext';
import { authClient } from '@/lib/auth/client';

export function AuthOnboardingGate({ children }: { children: React.ReactNode }) {
  const {
    authStage,
    onboardingEmail,
    onboardingSuggestedName,
    refreshState,
    completeOnboarding,
    signOut,
  } = useGateBuddy();
  const { theme, toggleTheme } = useTheme();

  // Auth form state
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  // Onboarding form state
  const [username, setUsername] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [targetYear, setTargetYear] = useState(2027);
  const [dailyGoalMinutes, setDailyGoalMinutes] = useState(240);
  const [usernameStatus, setUsernameStatus] = useState<'idle' | 'checking' | 'available' | 'taken'>(
    'idle'
  );
  const [onboardError, setOnboardError] = useState<string | null>(null);
  const [onboardBusy, setOnboardBusy] = useState(false);

  // Live username availability check
  useEffect(() => {
    const clean = username.trim().toLowerCase().replace(/[^a-z0-9_]/g, '');
    if (clean.length < 3) {
      const t = setTimeout(() => setUsernameStatus('idle'), 0);
      return () => clearTimeout(t);
    }
    const checkTimer = setTimeout(async () => {
      setUsernameStatus('checking');
      try {
        const res = await fetch(
          `/api/profile/check-username?username=${encodeURIComponent(clean)}`
        );
        const data = (await res.json()) as { available: boolean };
        setUsernameStatus(data.available ? 'available' : 'taken');
      } catch {
        setUsernameStatus('idle');
      }
    }, 300);
    return () => clearTimeout(checkTimer);
  }, [username]);

  if (authStage === 'ready') {
    return <>{children}</>;
  }

  if (authStage === 'loading') {
    return (
      <div className="min-h-[80vh] flex flex-col items-center justify-center gap-3">
        <Loader2 className="w-6 h-6 animate-spin text-orange-600 dark:text-orange-400" />
        <p className="text-xs font-medium text-stone-500 dark:text-zinc-400">
          Syncing your GATE CS workspace...
        </p>
      </div>
    );
  }

  const handleGoogleSignIn = async () => {
    setAuthError(null);
    setAuthBusy(true);
    try {
      const res = await authClient.signIn.social({
        provider: 'google',
        callbackURL: '/',
      });
      if (res.error) throw new Error(res.error.message || 'Google sign-in failed');
    } catch (err: unknown) {
      setAuthError(err instanceof Error ? err.message : 'Google sign-in failed');
      setAuthBusy(false);
    }
  };

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthBusy(true);
    try {
      if (mode === 'signin') {
        const res = await authClient.signIn.email({
          email: email.trim(),
          password,
        });
        if (res.error) throw new Error(res.error.message || 'Invalid credentials');
      } else {
        const res = await authClient.signUp.email({
          email: email.trim(),
          password,
          name: email.trim().split('@')[0],
        });
        if (res.error) throw new Error(res.error.message || 'Could not create account');
      }
      await refreshState();
    } catch (err: unknown) {
      setAuthError(err instanceof Error ? err.message : 'Authentication failed');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleOnboardSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setOnboardError(null);
    setOnboardBusy(true);
    try {
      await completeOnboarding({
        username,
        displayName: displayName.trim() || onboardingSuggestedName || username,
        targetYear,
        dailyGoalMinutes,
      });
    } catch (err: unknown) {
      setOnboardError(err instanceof Error ? err.message : 'Could not complete setup');
    } finally {
      setOnboardBusy(false);
    }
  };

  return (
    <div className="min-h-[88vh] flex flex-col justify-between py-4">
      {/* Top bar with Theme toggle */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-stone-900 dark:bg-stone-100 text-stone-50 dark:text-stone-900 flex items-center justify-center font-mono text-xs font-bold">
            CS
          </div>
          <span className="font-bold text-sm tracking-tight">GateBuddy</span>
        </div>
        <button
          type="button"
          onClick={toggleTheme}
          aria-label="Toggle theme"
          className="p-2 rounded-lg border border-stone-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-stone-600 dark:text-zinc-300">
          {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
        </button>
      </div>

      {/* Main Card */}
      {authStage === 'unauthenticated' ? (
        <div className="my-auto py-8 space-y-6">
          <div className="space-y-2">
            <p className="font-mono text-[11px] uppercase tracking-widest text-orange-600 dark:text-orange-400 font-semibold">
              GATE CS Accountability
            </p>
            <h1 className="text-3xl font-extrabold tracking-tight leading-tight">
              {mode === 'signin' ? 'Welcome back.' : 'Start your prep.'}
            </h1>
            <p className="text-sm text-stone-500 dark:text-zinc-400 leading-relaxed">
              Track verified study hours, master all 11 GATE CS subjects, and compete live with
              friends.
            </p>
          </div>

          <div className="rounded-2xl bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 p-5 space-y-4 shadow-sm">
            <button
              type="button"
              disabled={authBusy}
              onClick={handleGoogleSignIn}
              className="w-full flex items-center justify-center gap-2.5 rounded-xl border border-stone-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 py-2.5 px-4 text-sm font-semibold text-stone-800 dark:text-zinc-100 hover:bg-stone-50 dark:hover:bg-zinc-900 disabled:opacity-60 transition-colors">
              <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="#4285F4"
                  d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                />
                <path
                  fill="#34A853"
                  d="M12 24c3.3 0 6.08-1.09 8.1-2.96l-3.88-3.05c-1.09.73-2.48 1.16-4.22 1.16-3.24 0-5.99-2.19-6.97-5.14H1.03v3.14C3.04 21.14 7.21 24 12 24Z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.03 14.01c-.25-.73-.39-1.51-.39-2.31s.14-1.58.39-2.31V6.25H1.03A11.98 11.98 0 0 0 0 11.7c0 1.94.46 3.77 1.03 5.45l4-3.14Z"
                />
                <path
                  fill="#EA4335"
                  d="M12 4.65c1.8 0 3.41.62 4.68 1.83l3.5-3.5C18.07 1.09 15.3 0 12 0 7.21 0 3.04 2.86 1.03 7.05l4 3.14c.98-2.95 3.73-5.54 6.97-5.54Z"
                />
              </svg>
              Continue with Google
            </button>

            <div className="relative flex items-center py-0.5">
              <div className="flex-grow border-t border-stone-200 dark:border-zinc-800" />
              <span className="shrink mx-3 text-[11px] font-medium uppercase tracking-wider text-stone-400 dark:text-zinc-500">
                or
              </span>
              <div className="flex-grow border-t border-stone-200 dark:border-zinc-800" />
            </div>

            <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-stone-100 dark:bg-zinc-800">
              {(['signin', 'signup'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => {
                    setMode(m);
                    setAuthError(null);
                  }}
                  className={`py-2 rounded-lg text-xs font-bold transition-colors ${
                    mode === m
                      ? 'bg-white dark:bg-zinc-950 text-stone-900 dark:text-zinc-100 shadow-xs'
                      : 'text-stone-500 dark:text-zinc-400'
                  }`}>
                  {m === 'signin' ? 'Sign In' : 'Create Account'}
                </button>
              ))}
            </div>

            <form onSubmit={handleAuthSubmit} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-stone-600 dark:text-zinc-400 mb-1">
                  Email address
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full rounded-xl border border-stone-200 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-orange-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-600 dark:text-zinc-400 mb-1">
                  Password
                </label>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Minimum 6 characters"
                    className="w-full rounded-xl border border-stone-200 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950 px-3.5 py-2.5 pr-10 text-sm focus:outline-none focus:ring-2 focus:ring-orange-500"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-stone-400">
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {authError && (
                <p className="text-xs font-semibold text-rose-600 dark:text-rose-400">
                  {authError}
                </p>
              )}

              <button
                type="submit"
                disabled={authBusy}
                className="w-full flex items-center justify-center gap-2 rounded-xl bg-stone-900 dark:bg-stone-100 text-stone-50 dark:text-stone-900 py-3 text-sm font-bold hover:opacity-90 disabled:opacity-60 transition-opacity">
                {authBusy ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <>
                    {mode === 'signin' ? 'Continue' : 'Create Account'}
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>
            </form>
          </div>
        </div>
      ) : (
        /* Onboarding step for new email in Neon DB */
        <div className="my-auto py-6 space-y-5">
          <div className="space-y-1.5">
            <p className="font-mono text-[11px] uppercase tracking-widest text-orange-600 dark:text-orange-400 font-semibold">
              One-Time Setup
            </p>
            <h1 className="text-2xl font-extrabold tracking-tight">Claim your @username</h1>
            <p className="text-xs text-stone-500 dark:text-zinc-400">
              Signed in as <span className="font-semibold">{onboardingEmail}</span>. Friends will
              find and challenge you using this handle.
            </p>
          </div>

          <form
            onSubmit={handleOnboardSubmit}
            className="rounded-2xl bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 p-5 space-y-4 shadow-sm">
            <div>
              <label className="block text-xs font-semibold text-stone-600 dark:text-zinc-400 mb-1">
                Username
              </label>
              <div className="relative">
                <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-mono text-stone-400">
                  @
                </span>
                <input
                  type="text"
                  required
                  value={username}
                  onChange={(e) =>
                    setUsername(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ''))
                  }
                  placeholder="arjun_cs"
                  className="w-full rounded-xl border border-stone-200 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950 pl-8 pr-9 py-2.5 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-orange-500"
                />
                <span className="absolute right-3 top-1/2 -translate-y-1/2">
                  {usernameStatus === 'checking' && (
                    <Loader2 className="w-4 h-4 animate-spin text-stone-400" />
                  )}
                  {usernameStatus === 'available' && <Check className="w-4 h-4 text-emerald-500" />}
                  {usernameStatus === 'taken' && <X className="w-4 h-4 text-rose-500" />}
                </span>
              </div>
              {usernameStatus === 'taken' && (
                <p className="text-[11px] text-rose-500 mt-1 font-medium">
                  This username is already taken.
                </p>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-stone-600 dark:text-zinc-400 mb-1">
                Display Name
              </label>
              <input
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="Arjun Mehta"
                className="w-full rounded-xl border border-stone-200 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-orange-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-stone-600 dark:text-zinc-400 mb-1.5">
                Which GATE CS year are you targeting?
              </label>
              <div className="grid grid-cols-3 gap-2">
                {[2027, 2028, 2029].map((yr) => (
                  <button
                    key={yr}
                    type="button"
                    onClick={() => setTargetYear(yr)}
                    className={`py-2.5 rounded-xl text-xs font-bold border transition-colors ${
                      targetYear === yr
                        ? 'border-orange-600 bg-orange-50 dark:bg-orange-950/50 text-orange-700 dark:text-orange-300'
                        : 'border-stone-200 dark:border-zinc-700 text-stone-600 dark:text-zinc-400'
                    }`}>
                    GATE {yr}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-stone-600 dark:text-zinc-400 mb-1.5">
                Daily Study Target
              </label>
              <div className="grid grid-cols-4 gap-2">
                {[120, 240, 360, 480].map((mins) => (
                  <button
                    key={mins}
                    type="button"
                    onClick={() => setDailyGoalMinutes(mins)}
                    className={`py-2 rounded-xl text-xs font-bold border transition-colors ${
                      dailyGoalMinutes === mins
                        ? 'border-orange-600 bg-orange-50 dark:bg-orange-950/50 text-orange-700 dark:text-orange-300'
                        : 'border-stone-200 dark:border-zinc-700 text-stone-600 dark:text-zinc-400'
                    }`}>
                    {mins / 60}h/day
                  </button>
                ))}
              </div>
            </div>

            {onboardError && (
              <p className="text-xs font-semibold text-rose-600 dark:text-rose-400">
                {onboardError}
              </p>
            )}

            <button
              type="submit"
              disabled={onboardBusy || usernameStatus === 'taken'}
              className="w-full flex items-center justify-center gap-2 rounded-xl bg-stone-900 dark:bg-stone-100 text-stone-50 dark:text-stone-900 py-3 text-sm font-bold disabled:opacity-50">
              {onboardBusy ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <>
                  Enter GateBuddy <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </form>

          <button
            type="button"
            onClick={signOut}
            className="w-full text-center text-xs text-stone-400 hover:text-stone-600 dark:hover:text-zinc-300">
            Use a different email
          </button>
        </div>
      )}

      <p className="text-center text-[11px] text-stone-400 dark:text-zinc-600">
        Powered by Neon Auth &amp; Serverless Postgres
      </p>
    </div>
  );
}
