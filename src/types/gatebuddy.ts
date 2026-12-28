export type TopicStatus = 'not_started' | 'in_progress' | 'revised' | 'mastered';

export interface GateTopic {
  id: string;
  name: string;
}

export interface GateSubject {
  id: string;
  name: string;
  shortName: string;
  color: string;
  targetWeightage: string;
  topics: GateTopic[];
}

export interface ActiveSession {
  subjectId: string;
  topicId: string;
  topicName: string;
  startedAt: number;
}

export interface UserProfile {
  uid: string;
  email: string;
  username: string;
  displayName: string;
  targetYear: number;
  dailyGoalMinutes: number;
  streakDays: number;
  longestStreak: number;
  xp: number;
  totalVerifiedMinutes: number;
  lastStudyDate: string | null;
  activeSession: ActiveSession | null;
}

export interface StudySession {
  id: string;
  uid: string;
  subjectId: string;
  topicId: string;
  topicName: string;
  durationMinutes: number;
  verified: boolean;
  mode: 'pomodoro' | 'stopwatch' | 'manual';
  startedAt: number;
  endedAt: number;
  notes?: string;
}

export interface TopicProgress {
  topicId: string;
  subjectId: string;
  status: TopicStatus;
  minutesStudied: number;
  pyqsSolved: number;
  lastStudiedAt: number | null;
}

export interface FriendRecord {
  uid: string;
  username: string;
  displayName: string;
  targetYear: number;
  streakDays: number;
  todayMinutes: number;
  weeklyMinutes: number;
  totalVerifiedMinutes: number;
  topicsMastered: number;
  lastTopicToday: string | null;
  activeSession: ActiveSession | null;
}

export interface FriendRequest {
  id: string;
  fromUid: string;
  fromUsername: string;
  fromDisplayName: string;
  toUid: string;
  toUsername: string;
  status: 'pending' | 'accepted' | 'declined';
  createdAt: number;
}

export type ChallengeType = 'hours_duel' | 'topic_sprint' | 'streak_battle';

export interface Challenge {
  id: string;
  title: string;
  type: ChallengeType;
  creatorUid: string;
  creatorUsername: string;
  opponentUid: string;
  opponentUsername: string;
  targetValue: number;
  subjectId?: string;
  startDate: number;
  endDate: number;
  status: 'active' | 'completed';
  progress: Record<string, number>;
}

export interface ActivityItem {
  id: string;
  uid: string;
  username: string;
  text: string;
  kudosCount: number;
  createdAt: number;
}

export interface NudgeItem {
  id: string;
  fromUsername: string;
  message: string;
  createdAt: number;
}
