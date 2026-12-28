'use client';

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

import { authClient } from '@/lib/auth/client';
import {
  ActivityItem,
  Challenge,
  ChallengeType,
  FriendRecord,
  FriendRequest,
  NudgeItem,
  StudySession,
  TopicProgress,
  TopicStatus,
  UserProfile,
} from '@/types/gatebuddy';

export type AuthStage = 'loading' | 'unauthenticated' | 'onboarding' | 'ready';

interface StatePayload {
  needsOnboarding: boolean;
  email?: string;
  suggestedName?: string;
  profile?: UserProfile;
  sessions?: StudySession[];
  topicProgress?: Record<string, TopicProgress>;
  friends?: FriendRecord[];
  friendRequests?: FriendRequest[];
  challenges?: Challenge[];
  activity?: ActivityItem[];
  nudges?: NudgeItem[];
}

interface GateBuddyContextValue {
  authStage: AuthStage;
  onboardingEmail: string;
  onboardingSuggestedName: string;
  toastMessage: string | null;
  showToast: (msg: string) => void;
  refreshState: () => Promise<void>;
  profile: UserProfile | null;
  sessions: StudySession[];
  topicProgress: Record<string, TopicProgress>;
  friends: FriendRecord[];
  friendRequests: FriendRequest[];
  challenges: Challenge[];
  activity: ActivityItem[];
  todayMinutes: number;
  weeklyMinutes: number;
  topicsMasteredCount: number;
  // Actions
  completeOnboarding: (params: {
    username: string;
    displayName: string;
    targetYear: number;
    dailyGoalMinutes: number;
  }) => Promise<void>;
  signOut: () => Promise<void>;
  updateProfileSettings: (patch: {
    targetYear?: number;
    dailyGoalMinutes?: number;
    displayName?: string;
  }) => Promise<void>;
  startFocusSession: (subjectId: string, topicId: string, topicName: string) => Promise<void>;
  stopFocusSession: (mode: 'pomodoro' | 'stopwatch', notes?: string) => Promise<void>;
  logManualSession: (params: {
    subjectId: string;
    topicId: string;
    topicName: string;
    durationMinutes: number;
    notes?: string;
  }) => Promise<void>;
  setTopicStatus: (subjectId: string, topicId: string, status: TopicStatus) => Promise<void>;
  incrementTopicPyqs: (subjectId: string, topicId: string, delta: number) => Promise<void>;
  sendFriendRequest: (username: string) => Promise<void>;
  respondFriendRequest: (requestId: string, accept: boolean) => Promise<void>;
  createChallenge: (params: {
    title: string;
    type: ChallengeType;
    opponentUid: string;
    targetValue: number;
    durationDays: number;
    subjectId?: string;
  }) => Promise<void>;
  giveKudos: (activityId: string) => Promise<void>;
  nudgeFriend: (toUid: string, toUsername: string) => Promise<void>;
}

const GateBuddyContext = createContext<GateBuddyContextValue | null>(null);

async function apiPost<T = { ok: boolean }>(url: string, body: unknown): Promise<T> {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const data = (await res.json()) as T & { error?: string };
  if (!res.ok) {
    throw new Error(data.error || 'Request failed');
  }
  return data;
}

export function GateBuddyProvider({ children }: { children: React.ReactNode }) {
  const { data: sessionData, isPending: sessionPending } = authClient.useSession();

  const [authStage, setAuthStage] = useState<AuthStage>('loading');
  const [onboardingEmail, setOnboardingEmail] = useState('');
  const [onboardingSuggestedName, setOnboardingSuggestedName] = useState('');
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [sessions, setSessions] = useState<StudySession[]>([]);
  const [topicProgress, setTopicProgress] = useState<Record<string, TopicProgress>>({});
  const [friends, setFriends] = useState<FriendRecord[]>([]);
  const [friendRequests, setFriendRequests] = useState<FriendRequest[]>([]);
  const [challenges, setChallenges] = useState<Challenge[]>([]);
  const [activity, setActivity] = useState<ActivityItem[]>([]);
  const [nowMs, setNowMs] = useState(0);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage((curr) => (curr === msg ? null : curr));
    }, 3400);
  }, []);

  const refreshState = useCallback(async () => {
    try {
      setNowMs(Date.now());
      const res = await fetch('/api/state', { cache: 'no-store' });
      if (res.status === 401) {
        setAuthStage('unauthenticated');
        setProfile(null);
        return;
      }
      if (!res.ok) return;
      const data = (await res.json()) as StatePayload;

      if (data.needsOnboarding) {
        setOnboardingEmail(data.email ?? '');
        setOnboardingSuggestedName(data.suggestedName ?? '');
        setAuthStage('onboarding');
        return;
      }

      setProfile(data.profile ?? null);
      setSessions(data.sessions ?? []);
      setTopicProgress(data.topicProgress ?? {});
      setFriends(data.friends ?? []);
      setFriendRequests(data.friendRequests ?? []);
      setChallenges(data.challenges ?? []);
      setActivity(data.activity ?? []);
      setAuthStage('ready');

      if (data.nudges && data.nudges.length > 0) {
        const latest = data.nudges[0];
        showToast(`@${latest.fromUsername}: ${latest.message}`);
        void apiPost('/api/social', { action: 'mark_nudges_seen' }).catch(() => {});
      }
    } catch {
      // keep existing state on transient network glitch
    }
  }, [showToast]);

  useEffect(() => {
    const t = setTimeout(() => setNowMs(Date.now()), 0);
    return () => clearTimeout(t);
  }, []);

  useEffect(() => {
    if (sessionPending) return;
    if (!sessionData?.user) {
      const t = setTimeout(() => {
        setAuthStage('unauthenticated');
        setProfile(null);
      }, 0);
      return () => clearTimeout(t);
    }
    const t = setTimeout(() => {
      void refreshState();
    }, 0);
    return () => clearTimeout(t);
  }, [sessionPending, sessionData?.user, refreshState]);

  // Realtime polling every 4s when active and authenticated
  useEffect(() => {
    if (authStage !== 'ready') return;
    const interval = setInterval(() => {
      if (document.visibilityState === 'visible') {
        void refreshState();
      }
    }, 4000);

    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        void refreshState();
      }
    };
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      clearInterval(interval);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [authStage, refreshState]);

  const todayMinutes = useMemo(() => {
    if (nowMs === 0) return 0;
    const start = new Date(nowMs);
    start.setHours(0, 0, 0, 0);
    return sessions
      .filter((s) => s.endedAt >= start.getTime())
      .reduce((acc, s) => acc + s.durationMinutes, 0);
  }, [sessions, nowMs]);

  const weeklyMinutes = useMemo(() => {
    if (nowMs === 0) return 0;
    const cutoff = nowMs - 7 * 24 * 60 * 60 * 1000;
    return sessions
      .filter((s) => s.endedAt >= cutoff && s.verified)
      .reduce((acc, s) => acc + s.durationMinutes, 0);
  }, [sessions, nowMs]);

  const topicsMasteredCount = useMemo(() => {
    return Object.values(topicProgress).filter(
      (t) => t.status === 'mastered' || t.status === 'revised'
    ).length;
  }, [topicProgress]);

  const completeOnboarding = async (params: {
    username: string;
    displayName: string;
    targetYear: number;
    dailyGoalMinutes: number;
  }) => {
    await apiPost('/api/profile', { action: 'onboard', ...params });
    await refreshState();
    showToast(`Welcome @${params.username.toLowerCase()}!`);
  };

  const signOut = async () => {
    await authClient.signOut();
    setProfile(null);
    setAuthStage('unauthenticated');
  };

  const updateProfileSettings = async (patch: {
    targetYear?: number;
    dailyGoalMinutes?: number;
    displayName?: string;
  }) => {
    await apiPost('/api/profile', { action: 'update', ...patch });
    await refreshState();
    showToast('Settings saved');
  };

  const startFocusSession = async (subjectId: string, topicId: string, topicName: string) => {
    setProfile((prev) =>
      prev
        ? {
            ...prev,
            activeSession: { subjectId, topicId, topicName, startedAt: Date.now() },
          }
        : prev
    );
    await apiPost('/api/sessions', { action: 'start', subjectId, topicId, topicName });
    await refreshState();
  };

  const stopFocusSession = async (mode: 'pomodoro' | 'stopwatch', notes?: string) => {
    const res = await apiPost<{ ok: boolean; durationMinutes: number; xpGain: number }>(
      '/api/sessions',
      { action: 'stop', mode, notes }
    );
    await refreshState();
    showToast(`Verified ${res.durationMinutes}m logged (+${res.xpGain} XP)`);
  };

  const logManualSession = async (params: {
    subjectId: string;
    topicId: string;
    topicName: string;
    durationMinutes: number;
    notes?: string;
  }) => {
    await apiPost('/api/sessions', { action: 'manual', mode: 'manual', ...params });
    await refreshState();
    showToast(`Logged ${params.durationMinutes}m manual study`);
  };

  const setTopicStatus = async (subjectId: string, topicId: string, status: TopicStatus) => {
    setTopicProgress((prev) => ({
      ...prev,
      [topicId]: {
        topicId,
        subjectId,
        status,
        minutesStudied: prev[topicId]?.minutesStudied ?? 0,
        pyqsSolved: prev[topicId]?.pyqsSolved ?? 0,
        lastStudiedAt: Date.now(),
      },
    }));
    await apiPost('/api/syllabus', { action: 'status', subjectId, topicId, status });
    await refreshState();
  };

  const incrementTopicPyqs = async (subjectId: string, topicId: string, delta: number) => {
    setTopicProgress((prev) => ({
      ...prev,
      [topicId]: {
        topicId,
        subjectId,
        status: prev[topicId]?.status ?? 'in_progress',
        minutesStudied: prev[topicId]?.minutesStudied ?? 0,
        pyqsSolved: Math.max(0, (prev[topicId]?.pyqsSolved ?? 0) + delta),
        lastStudiedAt: Date.now(),
      },
    }));
    await apiPost('/api/syllabus', { action: 'pyq', subjectId, topicId, delta });
    await refreshState();
  };

  const sendFriendRequest = async (username: string) => {
    const res = await apiPost<{ ok: boolean; message: string }>('/api/friends', {
      action: 'request',
      username,
    });
    await refreshState();
    showToast(res.message);
  };

  const respondFriendRequest = async (requestId: string, accept: boolean) => {
    await apiPost('/api/friends', { action: 'respond', requestId, accept });
    await refreshState();
    showToast(accept ? 'Friend request accepted!' : 'Friend request declined');
  };

  const createChallenge = async (params: {
    title: string;
    type: ChallengeType;
    opponentUid: string;
    targetValue: number;
    durationDays: number;
    subjectId?: string;
  }) => {
    await apiPost('/api/challenges', params);
    await refreshState();
    showToast('Challenge launched!');
  };

  const giveKudos = async (activityId: string) => {
    setActivity((prev) =>
      prev.map((a) => (a.id === activityId ? { ...a, kudosCount: a.kudosCount + 1 } : a))
    );
    await apiPost('/api/social', { action: 'kudos', activityId });
  };

  const nudgeFriend = async (toUid: string, toUsername: string) => {
    await apiPost('/api/social', {
      action: 'nudge',
      toUid,
      message: 'sent you a study nudge — time to start a session!',
    });
    showToast(`Nudge sent to @${toUsername}`);
  };

  return (
    <GateBuddyContext.Provider
      value={{
        authStage,
        onboardingEmail,
        onboardingSuggestedName,
        toastMessage,
        showToast,
        refreshState,
        profile,
        sessions,
        topicProgress,
        friends,
        friendRequests,
        challenges,
        activity,
        todayMinutes,
        weeklyMinutes,
        topicsMasteredCount,
        completeOnboarding,
        signOut,
        updateProfileSettings,
        startFocusSession,
        stopFocusSession,
        logManualSession,
        setTopicStatus,
        incrementTopicPyqs,
        sendFriendRequest,
        respondFriendRequest,
        createChallenge,
        giveKudos,
        nudgeFriend,
      }}>
      {children}
    </GateBuddyContext.Provider>
  );
}

export function useGateBuddy() {
  const ctx = useContext(GateBuddyContext);
  if (!ctx) throw new Error('useGateBuddy must be used inside GateBuddyProvider');
  return ctx;
}
