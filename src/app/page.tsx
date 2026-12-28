'use client';

import { Flame, Moon, Play, Plus, Square, Sun, Target, Zap } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';

import { AuthOnboardingGate } from '@/components/AuthOnboardingGate';
import { useGateBuddy } from '@/context/GateBuddyContext';
import { useTheme } from '@/context/ThemeContext';
import { GATE_CS_SYLLABUS, TOTAL_GATE_TOPICS } from '@/data/gateCsSyllabus';

const formatDuration = (totalSeconds: number) => {
  const hrs = Math.floor(totalSeconds / 3600);
  const mins = Math.floor((totalSeconds % 3600) / 60);
  const secs = totalSeconds % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  return hrs > 0 ? `${pad(hrs)}:${pad(mins)}:${pad(secs)}` : `${pad(mins)}:${pad(secs)}`;
};

const getDaysToGate = (targetYear: number, nowMs: number) => {
  if (nowMs === 0) return 0;
  const examDate = new Date(targetYear, 1, 7);
  return Math.max(0, Math.ceil((examDate.getTime() - nowMs) / (1000 * 60 * 60 * 24)));
};

export default function FocusHomePage() {
  const { theme, toggleTheme } = useTheme();
  const {
    profile,
    friends,
    todayMinutes,
    weeklyMinutes,
    topicsMasteredCount,
    startFocusSession,
    stopFocusSession,
    logManualSession,
    nudgeFriend,
  } = useGateBuddy();

  const [selectedSubjectId, setSelectedSubjectId] = useState(GATE_CS_SYLLABUS[5].id);
  const selectedSubject = useMemo(
    () => GATE_CS_SYLLABUS.find((s) => s.id === selectedSubjectId) ?? GATE_CS_SYLLABUS[0],
    [selectedSubjectId]
  );
  const [selectedTopicId, setSelectedTopicId] = useState(selectedSubject.topics[0].id);

  const selectedTopic =
    selectedSubject.topics.find((t) => t.id === selectedTopicId) ?? selectedSubject.topics[0];

  const [timerMode, setTimerMode] = useState<'pomodoro' | 'stopwatch'>('pomodoro');
  const [pomodoroMinutes, setPomodoroMinutes] = useState(50);
  const [nowMs, setNowMs] = useState(0);
  const [busy, setBusy] = useState(false);

  const [manualOpen, setManualOpen] = useState(false);
  const [manualMins, setManualMins] = useState('45');
  const [manualNotes, setManualNotes] = useState('');

  const activeSession = profile?.activeSession ?? null;

  useEffect(() => {
    const t = setTimeout(() => setNowMs(Date.now()), 0);
    return () => clearTimeout(t);
  }, []);

  useEffect(() => {
    if (!activeSession) return;
    const id = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(id);
  }, [activeSession]);

  const elapsedSeconds = activeSession
    ? Math.max(0, Math.floor((nowMs - activeSession.startedAt) / 1000))
    : 0;

  const displaySeconds =
    timerMode === 'pomodoro' && activeSession
      ? Math.max(0, pomodoroMinutes * 60 - elapsedSeconds)
      : elapsedSeconds;

  const goalPercent = profile
    ? Math.min(100, Math.round((todayMinutes / Math.max(1, profile.dailyGoalMinutes)) * 100))
    : 0;
  const daysToGate = profile ? getDaysToGate(profile.targetYear, nowMs) : 0;
  const sortedFriends = [...friends].sort((a, b) => {
    if (a.activeSession && !b.activeSession) return -1;
    if (!a.activeSession && b.activeSession) return 1;
    return b.todayMinutes - a.todayMinutes;
  });

  const handleToggleTimer = async () => {
    setBusy(true);
    try {
      if (activeSession) {
        await stopFocusSession(timerMode);
        setNowMs(Date.now());
      } else {
        await startFocusSession(selectedSubject.id, selectedTopic.id, selectedTopic.name);
        setNowMs(Date.now());
      }
    } finally {
      setBusy(false);
    }
  };

  const handleSaveManual = async () => {
    const mins = parseInt(manualMins, 10);
    if (isNaN(mins) || mins <= 0 || mins > 600) return;
    setBusy(true);
    try {
      await logManualSession({
        subjectId: selectedSubject.id,
        topicId: selectedTopic.id,
        topicName: selectedTopic.name,
        durationMinutes: mins,
        notes: manualNotes.trim() || undefined,
      });
      setManualOpen(false);
      setManualNotes('');
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthOnboardingGate>
      {profile && (
        <div className="space-y-4">
      {/* Header */}
      <header className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-extrabold tracking-tight">GateBuddy CS</h1>
          <p className="text-xs font-mono text-stone-500 dark:text-zinc-400">
            @{profile.username}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <div className="inline-flex items-center gap-1.5 rounded-full bg-stone-900 dark:bg-zinc-800 text-stone-50 dark:text-zinc-200 px-3 py-1.5 text-[11px] font-bold">
            <Target className="w-3.5 h-3.5 text-orange-400" />
            GATE {profile.targetYear} · {daysToGate}d
          </div>
          <button
            type="button"
            onClick={toggleTheme}
            aria-label="Toggle theme"
            className="p-2 rounded-full border border-stone-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-stone-600 dark:text-zinc-300">
            {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
        </div>
      </header>

      {/* Compact Stats Strip */}
      <div className="grid grid-cols-4 gap-2">
        <div className="rounded-2xl bg-white dark:bg-[#15171C] border border-stone-200 dark:border-zinc-800 p-3 text-center">
          <div className="text-[11px] font-semibold text-stone-500 dark:text-zinc-400">Streak</div>
          <div className="text-base font-extrabold font-mono mt-0.5">{profile.streakDays}d</div>
        </div>
        <div className="rounded-2xl bg-white dark:bg-[#15171C] border border-stone-200 dark:border-zinc-800 p-3 text-center">
          <div className="text-[11px] font-semibold text-stone-500 dark:text-zinc-400">Week</div>
          <div className="text-base font-extrabold font-mono mt-0.5">
            {(weeklyMinutes / 60).toFixed(1)}h
          </div>
        </div>
        <div className="rounded-2xl bg-white dark:bg-[#15171C] border border-stone-200 dark:border-zinc-800 p-3 text-center">
          <div className="text-[11px] font-semibold text-stone-500 dark:text-zinc-400">Topics</div>
          <div className="text-base font-extrabold font-mono mt-0.5">
            {topicsMasteredCount}/{TOTAL_GATE_TOPICS}
          </div>
        </div>
        <div className="rounded-2xl bg-white dark:bg-[#15171C] border border-stone-200 dark:border-zinc-800 p-3 text-center">
          <div className="text-[11px] font-semibold text-stone-500 dark:text-zinc-400">XP</div>
          <div className="text-base font-extrabold font-mono mt-0.5">{profile.xp}</div>
        </div>
      </div>

      {/* Daily Goal */}
      <section className="rounded-2xl bg-white dark:bg-[#15171C] border border-stone-200 dark:border-zinc-800 p-4">
        <div className="flex items-center justify-between text-xs">
          <span className="font-bold text-stone-700 dark:text-zinc-200">Today’s Goal</span>
          <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400">
            {(todayMinutes / 60).toFixed(1)}h / {(profile.dailyGoalMinutes / 60).toFixed(1)}h (
            {goalPercent}%)
          </span>
        </div>
        <div className="mt-2.5 h-2 w-full rounded-full bg-stone-100 dark:bg-zinc-800 overflow-hidden">
          <div
            className="h-full rounded-full bg-emerald-600 dark:bg-emerald-500 transition-all duration-500"
            style={{ width: `${goalPercent}%` }}
          />
        </div>
      </section>

      {/* Focus Timer Card */}
      <section className="rounded-2xl bg-white dark:bg-[#15171C] border border-stone-200 dark:border-zinc-800 p-4 space-y-3.5">
        <div className="flex items-center justify-between">
          <h2 className="font-bold text-sm tracking-tight">Focus Timer</h2>
          <div className="flex gap-1 p-0.5 rounded-lg bg-stone-100 dark:bg-zinc-800">
            {(['pomodoro', 'stopwatch'] as const).map((m) => (
              <button
                key={m}
                type="button"
                disabled={Boolean(activeSession)}
                onClick={() => setTimerMode(m)}
                className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition-colors ${
                  timerMode === m
                    ? 'bg-white dark:bg-zinc-950 text-stone-900 dark:text-zinc-100 shadow-xs'
                    : 'text-stone-500 dark:text-zinc-400'
                }`}>
                {m === 'pomodoro' ? `${pomodoroMinutes}m` : 'Stopwatch'}
              </button>
            ))}
          </div>
        </div>

        {timerMode === 'pomodoro' && !activeSession && (
          <div className="flex gap-2">
            {[25, 50, 90].map((mins) => (
              <button
                key={mins}
                type="button"
                onClick={() => setPomodoroMinutes(mins)}
                className={`px-3 py-1 rounded-lg text-xs font-semibold border transition-colors ${
                  pomodoroMinutes === mins
                    ? 'border-orange-600 bg-orange-50 dark:bg-orange-950/50 text-orange-700 dark:text-orange-300'
                    : 'border-stone-200 dark:border-zinc-700 text-stone-500 dark:text-zinc-400'
                }`}>
                {mins} min
              </button>
            ))}
          </div>
        )}

        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wider text-stone-400 dark:text-zinc-500 mb-1.5">
            Subject
          </p>
          <div className="flex gap-1.5 overflow-x-auto pb-1 no-scrollbar">
            {GATE_CS_SYLLABUS.map((subj) => {
              const active = subj.id === (activeSession?.subjectId ?? selectedSubject.id);
              return (
                <button
                  key={subj.id}
                  type="button"
                  disabled={Boolean(activeSession)}
                  onClick={() => {
                    setSelectedSubjectId(subj.id);
                    setSelectedTopicId(subj.topics[0].id);
                  }}
                  style={active ? { backgroundColor: subj.color } : undefined}
                  className={`shrink-0 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                    active
                      ? 'text-white'
                      : 'bg-stone-100 dark:bg-zinc-800 text-stone-700 dark:text-zinc-300'
                  }`}>
                  {subj.shortName}
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wider text-stone-400 dark:text-zinc-500 mb-1.5">
            Topic
          </p>
          <select
            disabled={Boolean(activeSession)}
            value={activeSession?.topicId ?? selectedTopic.id}
            onChange={(e) => setSelectedTopicId(e.target.value)}
            className="w-full rounded-xl border border-stone-200 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-900 px-3 py-2.5 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-orange-500">
            {selectedSubject.topics.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
        </div>

        <div className="rounded-2xl bg-stone-100 dark:bg-zinc-900 py-6 px-4 text-center border border-stone-200/70 dark:border-zinc-800">
          <div className="font-mono text-5xl font-extrabold tracking-tight tabular-nums">
            {activeSession
              ? formatDuration(displaySeconds)
              : timerMode === 'pomodoro'
              ? formatDuration(pomodoroMinutes * 60)
              : '00:00'}
          </div>
          <p className="mt-2 text-xs text-stone-500 dark:text-zinc-400 truncate">
            {activeSession
              ? `Live · ${activeSession.topicName}`
              : `${selectedSubject.shortName} · ${selectedTopic.name}`}
          </p>
        </div>

        <div className="flex gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={handleToggleTimer}
            className={`flex-1 flex items-center justify-center gap-2 rounded-xl py-3.5 text-sm font-bold text-white transition-colors disabled:opacity-60 ${
              activeSession
                ? 'bg-rose-600 hover:bg-rose-700'
                : 'bg-orange-600 hover:bg-orange-700'
            }`}>
            {activeSession ? (
              <>
                <Square className="w-4 h-4 fill-current" /> Finish &amp; Log Verified
              </>
            ) : (
              <>
                <Play className="w-4 h-4 fill-current" /> Start Focus
              </>
            )}
          </button>
          {!activeSession && (
            <button
              type="button"
              onClick={() => setManualOpen(true)}
              className="px-4 rounded-xl border border-stone-200 dark:border-zinc-700 text-xs font-bold flex items-center gap-1 hover:bg-stone-100 dark:hover:bg-zinc-800">
              <Plus className="w-4 h-4" /> Manual
            </button>
          )}
        </div>
      </section>

      {/* Friends Today — Today's Hours & Topic */}
      <section className="rounded-2xl bg-white dark:bg-[#15171C] border border-stone-200 dark:border-zinc-800 p-4">
        <div className="flex items-center justify-between mb-2.5">
          <h2 className="font-bold text-sm flex items-center gap-1.5">
            <Flame className="w-4 h-4 text-orange-500" /> Friends Today ({sortedFriends.length})
          </h2>
          <span className="text-[11px] text-stone-400 dark:text-zinc-500">Live &amp; Daily</span>
        </div>

        {sortedFriends.length === 0 ? (
          <p className="text-xs text-stone-500 dark:text-zinc-400">
            Add friends by @username in the Friends tab to see their daily hours and current topic.
          </p>
        ) : (
          <div className="divide-y divide-stone-100 dark:divide-zinc-800">
            {sortedFriends.map((f) => {
              const minsIn = f.activeSession
                ? Math.max(1, Math.round((nowMs - f.activeSession.startedAt) / 60000))
                : 0;
              const todayHrs = (f.todayMinutes / 60).toFixed(1);
              return (
                <div key={f.uid} className="py-2.5 flex items-center justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <p className="text-xs font-bold flex items-center gap-1.5">
                        <span
                          className={`w-2 h-2 rounded-full inline-block ${
                            f.activeSession
                              ? 'bg-emerald-500 animate-pulse'
                              : 'bg-stone-300 dark:bg-zinc-600'
                          }`}
                        />
                        @{f.username}
                      </p>
                      <span className="rounded-md bg-stone-100 dark:bg-zinc-800 px-1.5 py-0.5 text-[10px] font-mono font-bold text-stone-600 dark:text-zinc-300">
                        {todayHrs}h today
                      </span>
                    </div>
                    <p className="text-xs text-stone-500 dark:text-zinc-400 truncate mt-0.5">
                      {f.activeSession
                        ? `Studying now: ${f.activeSession.topicName} (${minsIn}m)`
                        : f.lastTopicToday
                        ? `Last studied: ${f.lastTopicToday}`
                        : 'No sessions logged today'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void nudgeFriend(f.uid, f.username)}
                    className="shrink-0 inline-flex items-center gap-1 rounded-lg bg-orange-50 dark:bg-orange-950/60 text-orange-700 dark:text-orange-300 px-2.5 py-1.5 text-xs font-bold">
                    <Zap className="w-3.5 h-3.5" /> Nudge
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Manual Log Modal */}
      {manualOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-end sm:items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl bg-white dark:bg-[#15171C] border border-stone-200 dark:border-zinc-800 p-5 space-y-3">
            <h3 className="font-bold text-base">Log Offline Study</h3>
            <p className="text-xs text-stone-500 dark:text-zinc-400">
              Manual logs update your daily goal and syllabus, while 1v1 challenges only count
              Verified Timer hours.
            </p>
            <div>
              <label className="block text-xs font-semibold text-stone-500 mb-1">
                Minutes Studied
              </label>
              <input
                type="number"
                value={manualMins}
                onChange={(e) => setManualMins(e.target.value)}
                className="w-full rounded-xl border border-stone-200 dark:border-zinc-700 bg-transparent px-3 py-2.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-stone-500 mb-1">
                Notes (optional)
              </label>
              <input
                type="text"
                value={manualNotes}
                onChange={(e) => setManualNotes(e.target.value)}
                placeholder="Solved 15 GATE PYQs"
                className="w-full rounded-xl border border-stone-200 dark:border-zinc-700 bg-transparent px-3 py-2.5 text-sm"
              />
            </div>
            <div className="flex gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setManualOpen(false)}
                className="flex-1 rounded-xl border border-stone-200 dark:border-zinc-700 py-3 text-xs font-bold">
                Cancel
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={handleSaveManual}
                className="flex-1 rounded-xl bg-stone-900 dark:bg-stone-100 text-stone-50 dark:text-stone-900 py-3 text-xs font-bold">
                Save Log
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
