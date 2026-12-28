'use client';

import { Plus, Swords, Trophy } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';

import { AuthOnboardingGate } from '@/components/AuthOnboardingGate';
import { useGateBuddy } from '@/context/GateBuddyContext';
import { ChallengeType } from '@/types/gatebuddy';

export default function ChallengesPage() {
  const {
    profile,
    friends,
    challenges,
    weeklyMinutes,
    topicsMasteredCount,
    createChallenge,
    nudgeFriend,
    showToast,
  } = useGateBuddy();

  const [modalOpen, setModalOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [type, setType] = useState<ChallengeType>('hours_duel');
  const [opponentUid, setOpponentUid] = useState('');
  const [targetValue, setTargetValue] = useState('20');
  const [durationDays, setDurationDays] = useState('7');
  const [nowMs, setNowMs] = useState(0);

  useEffect(() => {
    const t = setTimeout(() => setNowMs(Date.now()), 0);
    return () => clearTimeout(t);
  }, []);

  const leaderboard = useMemo(() => {
    if (!profile) return [];
    const me = {
      uid: profile.uid,
      username: profile.username,
      weeklyMinutes,
      streakDays: profile.streakDays,
      topicsMastered: topicsMasteredCount,
      isMe: true,
    };
    const others = friends.map((f) => ({
      uid: f.uid,
      username: f.username,
      weeklyMinutes: f.weeklyMinutes,
      streakDays: f.streakDays,
      topicsMastered: f.topicsMastered,
      isMe: false,
    }));
    return [me, ...others].sort((a, b) => b.weeklyMinutes - a.weeklyMinutes);
  }, [profile, friends, weeklyMinutes, topicsMasteredCount]);

  const handleCreate = async () => {
    if (!profile) return;
    const target = parseFloat(targetValue);
    const days = parseInt(durationDays, 10);
    if (isNaN(target) || target <= 0 || isNaN(days) || days <= 0) {
      showToast('Enter positive numbers for target and duration.');
      return;
    }
    try {
      await createChallenge({
        title:
          title.trim() ||
          (type === 'hours_duel'
            ? `${target}h Study Duel`
            : type === 'topic_sprint'
            ? `${target} Topics Sprint`
            : `${days}-Day Streak Battle`),
        type,
        opponentUid: opponentUid || friends[0]?.uid || '',
        targetValue: target,
        durationDays: days,
      });
      setModalOpen(false);
      setTitle('');
    } catch (e: unknown) {
      showToast(e instanceof Error ? e.message : 'Could not create challenge');
    }
  };

  return (
    <AuthOnboardingGate>
      {profile && (
        <div className="space-y-4">
      <header className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-extrabold tracking-tight">Compete</h1>
          <p className="text-xs text-stone-500 dark:text-zinc-400">
            Weekly friend leaderboard &amp; 1v1 duels
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            if (friends.length === 0) {
              showToast('Add a friend first in the Friends tab!');
              return;
            }
            setOpponentUid(friends[0].uid);
            setModalOpen(true);
          }}
          className="inline-flex items-center gap-1 rounded-xl bg-stone-900 dark:bg-stone-100 text-stone-50 dark:text-stone-900 px-3.5 py-2 text-xs font-bold">
          <Plus className="w-4 h-4" /> New Duel
        </button>
      </header>

      {/* Weekly Leaderboard */}
      <section className="rounded-2xl bg-white dark:bg-[#15171C] border border-stone-200 dark:border-zinc-800 p-4">
        <div className="flex items-center justify-between mb-2">
          <h2 className="font-bold text-sm flex items-center gap-1.5">
            <Trophy className="w-4 h-4 text-amber-500" /> Weekly Leaderboard
          </h2>
          <span className="text-[11px] font-semibold text-stone-400">7-day verified</span>
        </div>
        <div className="divide-y divide-stone-100 dark:divide-zinc-800">
          {leaderboard.map((entry, idx) => (
            <div
              key={entry.uid}
              className={`py-2.5 px-2 flex items-center gap-3 ${
                entry.isMe ? 'bg-orange-50 dark:bg-orange-950/30 rounded-xl my-1' : ''
              }`}>
              <span className="w-6 text-center font-mono font-bold text-xs text-stone-500">
                #{idx + 1}
              </span>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-bold truncate">
                  @{entry.username} {entry.isMe ? '(You)' : ''}
                </p>
                <p className="text-[11px] text-stone-500 dark:text-zinc-400">
                  {entry.streakDays}d streak · {entry.topicsMastered} topics
                </p>
              </div>
              <span className="text-sm font-mono font-extrabold text-orange-600 dark:text-orange-400">
                {(entry.weeklyMinutes / 60).toFixed(1)}h
              </span>
            </div>
          ))}
        </div>
      </section>

      {/* Active Challenges */}
      <h2 className="font-bold text-sm flex items-center gap-1.5 pt-1">
        <Swords className="w-4 h-4 text-orange-500" /> Active Duels ({challenges.length})
      </h2>

      {challenges.length === 0 ? (
        <div className="rounded-2xl bg-white dark:bg-[#15171C] border border-stone-200 dark:border-zinc-800 p-5 text-center">
          <p className="text-xs text-stone-500 dark:text-zinc-400">
            No active duels yet. Add a friend and tap <strong>New Duel</strong> to start competing.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {challenges.map((chal) => {
            const myVal = chal.progress[profile.uid] ?? 0;
            const oppUid = chal.creatorUid === profile.uid ? chal.opponentUid : chal.creatorUid;
            const oppName =
              chal.creatorUid === profile.uid ? chal.opponentUsername : chal.creatorUsername;
            const oppVal = chal.progress[oppUid] ?? 0;

            const unit =
              chal.type === 'hours_duel' ? 'h' : chal.type === 'topic_sprint' ? ' topics' : 'd';

            const myPct = Math.min(100, Math.round((myVal / Math.max(1, chal.targetValue)) * 100));
            const oppPct = Math.min(
              100,
              Math.round((oppVal / Math.max(1, chal.targetValue)) * 100)
            );
            const daysLeft =
              nowMs === 0
                ? 0
                : Math.max(0, Math.ceil((chal.endDate - nowMs) / (1000 * 60 * 60 * 24)));
            const diff = myVal - oppVal;

            return (
              <div
                key={chal.id}
                className="rounded-2xl bg-white dark:bg-[#15171C] border border-stone-200 dark:border-zinc-800 p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="font-bold text-sm">{chal.title}</h3>
                    <p className="text-xs text-stone-500 dark:text-zinc-400">
                      Goal: {chal.targetValue}
                      {unit} · vs @{oppName}
                    </p>
                  </div>
                  <span className="rounded-full bg-stone-100 dark:bg-zinc-800 px-2.5 py-1 text-[11px] font-mono font-bold text-stone-500">
                    {daysLeft}d left
                  </span>
                </div>

                <div className="space-y-2">
                  <div>
                    <div className="flex justify-between text-xs font-bold mb-1">
                      <span>You (@{profile.username})</span>
                      <span className="font-mono text-orange-600 dark:text-orange-400">
                        {myVal}
                        {unit}
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-stone-100 dark:bg-zinc-800 overflow-hidden">
                      <div
                        className="h-full bg-orange-600 rounded-full"
                        style={{ width: `${myPct}%` }}
                      />
                    </div>
                  </div>

                  <div>
                    <div className="flex justify-between text-xs font-bold mb-1">
                      <span>@{oppName}</span>
                      <span className="font-mono text-stone-600 dark:text-zinc-300">
                        {oppVal}
                        {unit}
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-stone-100 dark:bg-zinc-800 overflow-hidden">
                      <div
                        className="h-full bg-stone-500 dark:bg-zinc-400 rounded-full"
                        style={{ width: `${oppPct}%` }}
                      />
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between pt-1">
                  <span
                    className={`text-xs font-bold ${
                      diff >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-500'
                    }`}>
                    {diff >= 0
                      ? `Leading by ${diff.toFixed(1)}${unit}`
                      : `Behind by ${Math.abs(diff).toFixed(1)}${unit}`}
                  </span>
                  <button
                    type="button"
                    onClick={() => void nudgeFriend(oppUid, oppName)}
                    className="rounded-lg bg-stone-100 dark:bg-zinc-800 px-2.5 py-1.5 text-[11px] font-bold">
                    Nudge @{oppName}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Create Challenge Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-end sm:items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl bg-white dark:bg-[#15171C] border border-stone-200 dark:border-zinc-800 p-5 space-y-3">
            <h3 className="font-bold text-base">Challenge a Friend</h3>

            <div>
              <label className="block text-xs font-semibold text-stone-500 mb-1">Opponent</label>
              <div className="flex gap-2 overflow-x-auto pb-1">
                {friends.map((f) => (
                  <button
                    key={f.uid}
                    type="button"
                    onClick={() => setOpponentUid(f.uid)}
                    className={`shrink-0 px-3 py-1.5 rounded-xl text-xs font-bold ${
                      opponentUid === f.uid
                        ? 'bg-orange-600 text-white'
                        : 'bg-stone-100 dark:bg-zinc-800'
                    }`}>
                    @{f.username}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-stone-500 mb-1">
                Challenge Type
              </label>
              <div className="flex gap-2">
                {(
                  [
                    { id: 'hours_duel', label: 'Hours Duel' },
                    { id: 'topic_sprint', label: 'Topic Sprint' },
                    { id: 'streak_battle', label: 'Streak' },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setType(item.id);
                      setTargetValue(
                        item.id === 'hours_duel' ? '25' : item.id === 'topic_sprint' ? '5' : '7'
                      );
                    }}
                    className={`flex-1 py-2 rounded-xl text-xs font-bold ${
                      type === item.id
                        ? 'bg-orange-600 text-white'
                        : 'bg-stone-100 dark:bg-zinc-800'
                    }`}>
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-stone-500 mb-1">Title</label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Sunday Algo Grind"
                className="w-full rounded-xl border border-stone-200 dark:border-zinc-700 bg-transparent px-3 py-2.5 text-sm"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-stone-500 mb-1">
                  Target (
                  {type === 'hours_duel' ? 'Hours' : type === 'topic_sprint' ? 'Topics' : 'Days'})
                </label>
                <input
                  type="number"
                  value={targetValue}
                  onChange={(e) => setTargetValue(e.target.value)}
                  className="w-full rounded-xl border border-stone-200 dark:border-zinc-700 bg-transparent px-3 py-2.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-stone-500 mb-1">
                  Duration (Days)
                </label>
                <input
                  type="number"
                  value={durationDays}
                  onChange={(e) => setDurationDays(e.target.value)}
                  className="w-full rounded-xl border border-stone-200 dark:border-zinc-700 bg-transparent px-3 py-2.5 text-sm"
                />
              </div>
            </div>

            <div className="flex gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="flex-1 rounded-xl border border-stone-200 dark:border-zinc-700 py-3 text-xs font-bold">
                Cancel
              </button>
              <button
                type="button"
                onClick={handleCreate}
                className="flex-1 rounded-xl bg-stone-900 dark:bg-stone-100 text-stone-50 dark:text-stone-900 py-3 text-xs font-bold">
                Send Challenge
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
      )}
    </AuthOnboardingGate>
  );
}
