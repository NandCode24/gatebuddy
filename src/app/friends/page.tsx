'use client';

import { Download, Flame, LogOut, Moon, Sun, UserPlus } from 'lucide-react';
import { useState } from 'react';

import { AuthOnboardingGate } from '@/components/AuthOnboardingGate';
import { InstallAppModal, usePwaInstall } from '@/components/InstallAppBanner';
import { useGateBuddy } from '@/context/GateBuddyContext';
import { useTheme } from '@/context/ThemeContext';

export default function FriendsPage() {
  const { theme, toggleTheme } = useTheme();
  const {
    profile,
    friends,
    friendRequests,
    activity,
    sendFriendRequest,
    respondFriendRequest,
    giveKudos,
    updateProfileSettings,
    signOut,
    showToast,
  } = useGateBuddy();

  const [searchUsername, setSearchUsername] = useState('');
  const [busy, setBusy] = useState(false);
  const { isIos, isStandalone, iosGuideOpen, setIosGuideOpen, triggerInstall } = usePwaInstall();

  const handleAddFriend = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await sendFriendRequest(searchUsername);
      setSearchUsername('');
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Could not send request');
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthOnboardingGate>
      {profile && (
        <div className="space-y-4">
      <header className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-extrabold tracking-tight">Friends &amp; Profile</h1>
          <p className="text-xs font-mono text-stone-500 dark:text-zinc-400">
            @{profile.username} · {profile.email}
          </p>
        </div>
        <button
          type="button"
          onClick={toggleTheme}
          aria-label="Toggle theme"
          className="p-2 rounded-full border border-stone-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-stone-600 dark:text-zinc-300">
          {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
        </button>
      </header>

      {/* Add Friend by @username */}
      <section className="rounded-2xl bg-white dark:bg-[#15171C] border border-stone-200 dark:border-zinc-800 p-4">
        <h2 className="font-bold text-sm mb-2.5 flex items-center gap-1.5">
          <UserPlus className="w-4 h-4 text-orange-500" /> Add Friend by @username
        </h2>
        <form onSubmit={handleAddFriend} className="flex gap-2">
          <input
            type="text"
            value={searchUsername}
            onChange={(e) => setSearchUsername(e.target.value.toLowerCase())}
            placeholder="e.g., arjun_cs"
            className="flex-1 rounded-xl border border-stone-200 dark:border-zinc-700 bg-transparent px-3 py-2.5 text-sm font-mono"
          />
          <button
            type="submit"
            disabled={busy}
            className="rounded-xl bg-stone-900 dark:bg-stone-100 text-stone-50 dark:text-stone-900 px-4 py-2.5 text-xs font-bold disabled:opacity-50">
            Send
          </button>
        </form>
      </section>

      {/* Incoming Friend Requests */}
      {friendRequests.length > 0 && (
        <section className="rounded-2xl bg-white dark:bg-[#15171C] border border-stone-200 dark:border-zinc-800 p-4">
          <h2 className="font-bold text-sm mb-2">
            Friend Requests ({friendRequests.length})
          </h2>
          <div className="divide-y divide-stone-100 dark:divide-zinc-800">
            {friendRequests.map((req) => (
              <div key={req.id} className="py-2.5 flex items-center justify-between gap-2">
                <div>
                  <p className="text-sm font-bold font-mono">@{req.fromUsername}</p>
                  <p className="text-[11px] text-stone-500">{req.fromDisplayName}</p>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => void respondFriendRequest(req.id, true)}
                    className="rounded-lg bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300 px-3 py-1.5 text-xs font-bold">
                    Accept
                  </button>
                  <button
                    type="button"
                    onClick={() => void respondFriendRequest(req.id, false)}
                    className="rounded-lg bg-rose-100 dark:bg-rose-950 text-rose-800 dark:text-rose-300 px-3 py-1.5 text-xs font-bold">
                    Decline
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Your Friends */}
      <section className="rounded-2xl bg-white dark:bg-[#15171C] border border-stone-200 dark:border-zinc-800 p-4">
        <h2 className="font-bold text-sm mb-2">Your Friends ({friends.length})</h2>
        {friends.length === 0 ? (
          <p className="text-xs text-stone-500 dark:text-zinc-400">
            No friends added yet. Share your handle <strong>@{profile.username}</strong> or send a
            request above!
          </p>
        ) : (
          <div className="divide-y divide-stone-100 dark:divide-zinc-800">
            {friends.map((f) => (
              <div key={f.uid} className="py-2.5 flex items-center justify-between">
                <div>
                  <p className="text-xs font-bold font-mono">@{f.username}</p>
                  <p className="text-[11px] text-stone-500 dark:text-zinc-400">
                    GATE {f.targetYear} · {f.streakDays}d streak
                  </p>
                </div>
                <span className="text-xs font-mono font-bold text-stone-600 dark:text-zinc-300">
                  {(f.weeklyMinutes / 60).toFixed(1)}h / wk
                </span>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Study Activity Feed */}
      <section className="rounded-2xl bg-white dark:bg-[#15171C] border border-stone-200 dark:border-zinc-800 p-4">
        <h2 className="font-bold text-sm mb-2">Live Activity Feed</h2>
        {activity.length === 0 ? (
          <p className="text-xs text-stone-500 dark:text-zinc-400">
            Complete a focus session to see activity here.
          </p>
        ) : (
          <div className="divide-y divide-stone-100 dark:divide-zinc-800">
            {activity.slice(0, 8).map((item) => (
              <div key={item.id} className="py-2.5 flex items-center justify-between gap-2">
                <p className="text-xs leading-relaxed">
                  <span className="font-bold font-mono">@{item.username}</span> {item.text}
                </p>
                <button
                  type="button"
                  onClick={() => void giveKudos(item.id)}
                  className="shrink-0 inline-flex items-center gap-1 rounded-lg bg-orange-50 dark:bg-orange-950/60 text-orange-700 dark:text-orange-300 px-2.5 py-1 text-xs font-bold">
                  <Flame className="w-3.5 h-3.5" /> {item.kudosCount}
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* GATE CS Goals */}
      <section className="rounded-2xl bg-white dark:bg-[#15171C] border border-stone-200 dark:border-zinc-800 p-4 space-y-3">
        <h2 className="font-bold text-sm">GATE CS Targets</h2>
        <div>
          <p className="text-xs text-stone-500 dark:text-zinc-400 mb-1.5">Daily Study Goal</p>
          <div className="grid grid-cols-4 gap-2">
            {[120, 240, 360, 480].map((mins) => (
              <button
                key={mins}
                type="button"
                onClick={() => void updateProfileSettings({ dailyGoalMinutes: mins })}
                className={`py-2 rounded-xl text-xs font-bold ${
                  profile.dailyGoalMinutes === mins
                    ? 'bg-orange-600 text-white'
                    : 'bg-stone-100 dark:bg-zinc-800'
                }`}>
                {mins / 60}h
              </button>
            ))}
          </div>
        </div>
        <div>
          <p className="text-xs text-stone-500 dark:text-zinc-400 mb-1.5">Target GATE Year</p>
          <div className="grid grid-cols-3 gap-2">
            {[2027, 2028, 2029].map((yr) => (
              <button
                key={yr}
                type="button"
                onClick={() => void updateProfileSettings({ targetYear: yr })}
                className={`py-2 rounded-xl text-xs font-bold ${
                  profile.targetYear === yr
                    ? 'bg-orange-600 text-white'
                    : 'bg-stone-100 dark:bg-zinc-800'
                }`}>
                GATE {yr}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Install App (Android & iPhone) */}
      {!isStandalone && (
        <section className="rounded-2xl bg-white dark:bg-[#15171C] border border-stone-200 dark:border-zinc-800 p-4 flex items-center justify-between gap-3">
          <div>
            <h2 className="font-bold text-sm">Install GateBuddy App</h2>
            <p className="text-[11px] text-stone-500 dark:text-zinc-400">
              Add to Home Screen on Android &amp; iPhone
            </p>
          </div>
          <button
            type="button"
            onClick={() => void triggerInstall()}
            className="shrink-0 inline-flex items-center gap-1.5 rounded-xl bg-stone-900 dark:bg-stone-100 text-stone-50 dark:text-stone-900 px-3.5 py-2 text-xs font-bold">
            <Download className="w-3.5 h-3.5" /> Install
          </button>
        </section>
      )}

      {/* Sign Out */}
      <button
        type="button"
        onClick={() => void signOut()}
        className="w-full flex items-center justify-center gap-2 rounded-2xl border border-stone-200 dark:border-zinc-800 bg-white dark:bg-[#15171C] py-3 text-xs font-bold text-rose-600 dark:text-rose-400">
        <LogOut className="w-4 h-4" /> Sign Out
      </button>
      <InstallAppModal
        open={iosGuideOpen}
        isIos={isIos}
        onClose={() => setIosGuideOpen(false)}
      />
    </div>
      )}
    </AuthOnboardingGate>
  );
}
