import { NextRequest, NextResponse } from 'next/server';

import { GATE_CS_SYLLABUS } from '@/data/gateCsSyllabus';
import { getAuthenticatedUser } from '@/lib/auth/requireSession';
import { sql } from '@/lib/db';

export async function POST(req: NextRequest) {
  try {
    const authUser = await getAuthenticatedUser();
    if (!authUser) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = (await req.json()) as {
      action: 'start' | 'stop' | 'manual';
      subjectId?: string;
      topicId?: string;
      topicName?: string;
      mode?: 'pomodoro' | 'stopwatch' | 'manual';
      durationMinutes?: number;
      notes?: string;
    };

    const uid = authUser.userId;

    if (body.action === 'start' || body.action === 'manual') {
      const subj = GATE_CS_SYLLABUS.find((s) => s.id === body.subjectId);
      const topic = subj?.topics.find((t) => t.id === body.topicId);
      if (!subj || !topic) {
        return NextResponse.json({ error: 'Invalid GATE CS subject or topic.' }, { status: 400 });
      }
      body.topicName = topic.name;
    }

    if (body.action === 'start') {
      await sql`
        UPDATE profiles
        SET
          active_subject_id = ${body.subjectId ?? null},
          active_topic_id = ${body.topicId ?? null},
          active_topic_name = ${body.topicName ?? null},
          active_started_at = NOW()
        WHERE user_id = ${uid}
      `;
      return NextResponse.json({ ok: true });
    }

    let subjectId = body.subjectId ?? '';
    let topicId = body.topicId ?? '';
    let topicName = body.topicName ?? '';
    let durationMinutes = Number(body.durationMinutes ?? 0);
    let verified = false;
    const mode = body.mode ?? 'pomodoro';
    let startedAtIso = new Date().toISOString();

    if (body.action === 'stop') {
      const rows = await sql`
        SELECT active_subject_id, active_topic_id, active_topic_name, active_started_at,
               EXTRACT(EPOCH FROM (NOW() - active_started_at)) AS elapsed_sec
        FROM profiles
        WHERE user_id = ${uid}
        LIMIT 1
      `;
      const active = rows[0];
      if (!active || !active.active_started_at) {
        return NextResponse.json({ error: 'No active session' }, { status: 400 });
      }
      subjectId = active.active_subject_id as string;
      topicId = active.active_topic_id as string;
      topicName = active.active_topic_name as string;
      durationMinutes = Math.max(1, Math.round(Number(active.elapsed_sec) / 60));
      startedAtIso = new Date(active.active_started_at as string).toISOString();
      verified = true;
    } else {
      if (!Number.isFinite(durationMinutes) || durationMinutes <= 0 || durationMinutes > 600) {
        return NextResponse.json(
          { error: 'Duration must be between 1 and 600 minutes.' },
          { status: 400 }
        );
      }
      durationMinutes = Math.round(durationMinutes);
      startedAtIso = new Date(Date.now() - durationMinutes * 60000).toISOString();
      verified = false;
    }
    const cleanNotes = body.notes ? body.notes.trim().slice(0, 240) : null;

    // Record session
    await sql`
      INSERT INTO study_sessions (user_id, subject_id, topic_id, topic_name, duration_minutes, verified, mode, notes, started_at, ended_at)
      VALUES (${uid}, ${subjectId}, ${topicId}, ${topicName}, ${durationMinutes}, ${verified}, ${mode}, ${cleanNotes}, ${startedAtIso}, NOW())
    `;

    // Update profile XP, streak, verified minutes, and clear active session
    const xpGain = durationMinutes * (verified ? 2 : 1);
    const verifiedGain = verified ? durationMinutes : 0;

    await sql`
      UPDATE profiles
      SET
        active_subject_id = NULL,
        active_topic_id = NULL,
        active_topic_name = NULL,
        active_started_at = NULL,
        total_verified_minutes = total_verified_minutes + ${verifiedGain},
        xp = xp + ${xpGain},
        streak_days = CASE
          WHEN last_study_date IS NULL THEN 1
          WHEN last_study_date = CURRENT_DATE THEN GREATEST(streak_days, 1)
          WHEN last_study_date = CURRENT_DATE - INTERVAL '1 day' THEN streak_days + 1
          ELSE 1
        END,
        longest_streak = GREATEST(
          longest_streak,
          CASE
            WHEN last_study_date IS NULL THEN 1
            WHEN last_study_date = CURRENT_DATE THEN GREATEST(streak_days, 1)
            WHEN last_study_date = CURRENT_DATE - INTERVAL '1 day' THEN streak_days + 1
            ELSE 1
          END
        ),
        last_study_date = CURRENT_DATE
      WHERE user_id = ${uid}
    `;

    // Upsert topic_progress
    await sql`
      INSERT INTO topic_progress (user_id, topic_id, subject_id, status, minutes_studied, last_studied_at)
      VALUES (${uid}, ${topicId}, ${subjectId}, 'in_progress', ${durationMinutes}, NOW())
      ON CONFLICT (user_id, topic_id) DO UPDATE SET
        minutes_studied = topic_progress.minutes_studied + ${durationMinutes},
        status = CASE WHEN topic_progress.status = 'not_started' THEN 'in_progress' ELSE topic_progress.status END,
        last_studied_at = NOW()
    `;

    // Update active hours_duel challenges if verified
    if (verified) {
      const hoursAdded = Number((durationMinutes / 60).toFixed(2));
      await sql`
        UPDATE challenges
        SET creator_progress = creator_progress + ${hoursAdded}
        WHERE status = 'active' AND type = 'hours_duel' AND creator_id = ${uid}
      `;
      await sql`
        UPDATE challenges
        SET opponent_progress = opponent_progress + ${hoursAdded}
        WHERE status = 'active' AND type = 'hours_duel' AND opponent_id = ${uid}
      `;
    }

    const subj = GATE_CS_SYLLABUS.find((s) => s.id === subjectId);
    const activityText = `studied ${topicName} (${subj?.shortName ?? 'GATE CS'}) for ${durationMinutes}m${verified ? '' : ' [Manual]'}`;
    await sql`
      INSERT INTO activity_feed (user_id, text) VALUES (${uid}, ${activityText})
    `;

    return NextResponse.json({ ok: true, durationMinutes, xpGain });
  } catch (err) {
    console.error('POST /api/sessions error:', err);
    return NextResponse.json({ error: 'Failed to save session' }, { status: 500 });
  }
}
