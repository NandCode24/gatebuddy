import { NextResponse } from 'next/server';

import { getAuthenticatedUser } from '@/lib/auth/requireSession';
import { sql } from '@/lib/db';

export async function GET() {
  try {
    const authUser = await getAuthenticatedUser();
    if (!authUser) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const profileRows = await sql`
      SELECT * FROM profiles WHERE user_id = ${authUser.userId} LIMIT 1
    `;

    if (profileRows.length === 0) {
      return NextResponse.json({
        needsOnboarding: true,
        email: authUser.email,
        suggestedName: authUser.name,
      });
    }

    const p = profileRows[0];
    const uid = p.user_id as string;

    const [sessions, topicProgress, friendRows, requestRows, challengeRows, activityRows, nudgeRows] =
      await Promise.all([
        sql`
          SELECT id, user_id, subject_id, topic_id, topic_name, duration_minutes, verified, mode, notes,
                 EXTRACT(EPOCH FROM started_at) * 1000 AS started_at_ms,
                 EXTRACT(EPOCH FROM ended_at) * 1000 AS ended_at_ms
          FROM study_sessions
          WHERE user_id = ${uid}
          ORDER BY ended_at DESC
          LIMIT 50
        `,
        sql`
          SELECT topic_id, subject_id, status, minutes_studied, pyqs_solved,
                 EXTRACT(EPOCH FROM last_studied_at) * 1000 AS last_studied_ms
          FROM topic_progress
          WHERE user_id = ${uid}
        `,
        sql`
          SELECT
            fp.user_id,
            fp.username,
            fp.display_name,
            fp.target_year,
            fp.streak_days,
            fp.total_verified_minutes,
            fp.active_subject_id,
            fp.active_topic_id,
            fp.active_topic_name,
            EXTRACT(EPOCH FROM fp.active_started_at) * 1000 AS active_started_ms,
            COALESCE((
              SELECT SUM(s.duration_minutes)
              FROM study_sessions s
              WHERE s.user_id = fp.user_id
                AND s.ended_at >= CURRENT_DATE
            ), 0) AS today_minutes,
            (
              SELECT s.topic_name
              FROM study_sessions s
              WHERE s.user_id = fp.user_id
                AND s.ended_at >= CURRENT_DATE
              ORDER BY s.ended_at DESC
              LIMIT 1
            ) AS last_topic_today,
            COALESCE((
              SELECT SUM(s.duration_minutes)
              FROM study_sessions s
              WHERE s.user_id = fp.user_id
                AND s.verified = TRUE
                AND s.ended_at >= NOW() - INTERVAL '7 days'
            ), 0) AS weekly_minutes,
            COALESCE((
              SELECT COUNT(*)
              FROM topic_progress tp
              WHERE tp.user_id = fp.user_id
                AND tp.status IN ('revised', 'mastered')
            ), 0) AS topics_mastered
          FROM friendships f
          JOIN profiles fp
            ON fp.user_id = CASE
              WHEN f.requester_id = ${uid} THEN f.addressee_id
              ELSE f.requester_id
            END
          WHERE f.status = 'accepted'
            AND (f.requester_id = ${uid} OR f.addressee_id = ${uid})
        `,
        sql`
          SELECT
            f.id,
            f.requester_id,
            rp.username AS from_username,
            rp.display_name AS from_display_name,
            f.addressee_id,
            f.status,
            EXTRACT(EPOCH FROM f.created_at) * 1000 AS created_at_ms
          FROM friendships f
          JOIN profiles rp ON rp.user_id = f.requester_id
          WHERE f.addressee_id = ${uid}
            AND f.status = 'pending'
          ORDER BY f.created_at DESC
        `,
        sql`
          SELECT
            c.id,
            c.title,
            c.type,
            c.creator_id,
            cp.username AS creator_username,
            c.opponent_id,
            op.username AS opponent_username,
            c.target_value,
            c.subject_id,
            EXTRACT(EPOCH FROM c.start_date) * 1000 AS start_date_ms,
            EXTRACT(EPOCH FROM c.end_date) * 1000 AS end_date_ms,
            c.status,
            c.creator_progress,
            c.opponent_progress
          FROM challenges c
          JOIN profiles cp ON cp.user_id = c.creator_id
          JOIN profiles op ON op.user_id = c.opponent_id
          WHERE c.creator_id = ${uid} OR c.opponent_id = ${uid}
          ORDER BY c.created_at DESC
        `,
        sql`
          SELECT
            a.id,
            a.user_id,
            ap.username,
            a.text,
            a.kudos_count,
            EXTRACT(EPOCH FROM a.created_at) * 1000 AS created_at_ms
          FROM activity_feed a
          JOIN profiles ap ON ap.user_id = a.user_id
          WHERE a.user_id = ${uid}
             OR a.user_id IN (
               SELECT CASE WHEN f.requester_id = ${uid} THEN f.addressee_id ELSE f.requester_id END
               FROM friendships f
               WHERE f.status = 'accepted' AND (f.requester_id = ${uid} OR f.addressee_id = ${uid})
             )
          ORDER BY a.created_at DESC
          LIMIT 25
        `,
        sql`
          SELECT
            n.id,
            fp.username AS from_username,
            n.message,
            EXTRACT(EPOCH FROM n.created_at) * 1000 AS created_at_ms
          FROM nudges n
          JOIN profiles fp ON fp.user_id = n.from_user_id
          WHERE n.to_user_id = ${uid}
            AND n.seen = FALSE
          ORDER BY n.created_at DESC
          LIMIT 10
        `,
      ]);

    const profile = {
      uid: p.user_id,
      email: p.email,
      username: p.username,
      displayName: p.display_name,
      targetYear: Number(p.target_year),
      dailyGoalMinutes: Number(p.daily_goal_minutes),
      streakDays: Number(p.streak_days),
      longestStreak: Number(p.longest_streak),
      xp: Number(p.xp),
      totalVerifiedMinutes: Number(p.total_verified_minutes),
      lastStudyDate: p.last_study_date ? String(p.last_study_date).slice(0, 10) : null,
      activeSession:
        p.active_subject_id && p.active_topic_id && p.active_started_at
          ? {
              subjectId: p.active_subject_id,
              topicId: p.active_topic_id,
              topicName: p.active_topic_name,
              startedAt: Math.round(Number(p.active_started_ms ?? Date.parse(p.active_started_at))),
            }
          : null,
    };

    const topicProgressMap: Record<string, unknown> = {};
    for (const row of topicProgress) {
      topicProgressMap[row.topic_id as string] = {
        topicId: row.topic_id,
        subjectId: row.subject_id,
        status: row.status,
        minutesStudied: Number(row.minutes_studied),
        pyqsSolved: Number(row.pyqs_solved),
        lastStudiedAt: row.last_studied_ms ? Math.round(Number(row.last_studied_ms)) : null,
      };
    }

    return NextResponse.json({
      needsOnboarding: false,
      profile,
      sessions: sessions.map((s) => ({
        id: s.id,
        uid: s.user_id,
        subjectId: s.subject_id,
        topicId: s.topic_id,
        topicName: s.topic_name,
        durationMinutes: Number(s.duration_minutes),
        verified: Boolean(s.verified),
        mode: s.mode,
        notes: s.notes ?? undefined,
        startedAt: Math.round(Number(s.started_at_ms)),
        endedAt: Math.round(Number(s.ended_at_ms)),
      })),
      topicProgress: topicProgressMap,
      friends: friendRows.map((f) => ({
        uid: f.user_id,
        username: f.username,
        displayName: f.display_name,
        targetYear: Number(f.target_year),
        streakDays: Number(f.streak_days),
        todayMinutes: Number(f.today_minutes),
        weeklyMinutes: Number(f.weekly_minutes),
        totalVerifiedMinutes: Number(f.total_verified_minutes),
        topicsMastered: Number(f.topics_mastered),
        lastTopicToday: (f.last_topic_today as string | null) ?? null,
        activeSession:
          f.active_subject_id && f.active_topic_id && f.active_started_ms
            ? {
                subjectId: f.active_subject_id,
                topicId: f.active_topic_id,
                topicName: f.active_topic_name,
                startedAt: Math.round(Number(f.active_started_ms)),
              }
            : null,
      })),
      friendRequests: requestRows.map((r) => ({
        id: r.id,
        fromUid: r.requester_id,
        fromUsername: r.from_username,
        fromDisplayName: r.from_display_name,
        toUid: uid,
        toUsername: profile.username,
        status: r.status,
        createdAt: Math.round(Number(r.created_at_ms)),
      })),
      challenges: challengeRows.map((c) => ({
        id: c.id,
        title: c.title,
        type: c.type,
        creatorUid: c.creator_id,
        creatorUsername: c.creator_username,
        opponentUid: c.opponent_id,
        opponentUsername: c.opponent_username,
        targetValue: Number(c.target_value),
        subjectId: c.subject_id ?? undefined,
        startDate: Math.round(Number(c.start_date_ms)),
        endDate: Math.round(Number(c.end_date_ms)),
        status: c.status,
        progress: {
          [c.creator_id as string]: Number(c.creator_progress),
          [c.opponent_id as string]: Number(c.opponent_progress),
        },
      })),
      activity: activityRows.map((a) => ({
        id: a.id,
        uid: a.user_id,
        username: a.username,
        text: a.text,
        kudosCount: Number(a.kudos_count),
        createdAt: Math.round(Number(a.created_at_ms)),
      })),
      nudges: nudgeRows.map((n) => ({
        id: n.id,
        fromUsername: n.from_username,
        message: n.message,
        createdAt: Math.round(Number(n.created_at_ms)),
      })),
    });
  } catch (err) {
    console.error('GET /api/state error:', err);
    return NextResponse.json({ error: 'Failed to load state' }, { status: 500 });
  }
}
