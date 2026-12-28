import { NextRequest, NextResponse } from 'next/server';

import { GATE_CS_SYLLABUS } from '@/data/gateCsSyllabus';
import { getAuthenticatedUser } from '@/lib/auth/requireSession';
import { sql } from '@/lib/db';
import { TopicStatus } from '@/types/gatebuddy';

const VALID_STATUSES: TopicStatus[] = ['not_started', 'in_progress', 'revised', 'mastered'];

export async function POST(req: NextRequest) {
  try {
    const authUser = await getAuthenticatedUser();
    if (!authUser) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = (await req.json()) as {
      action: 'status' | 'pyq';
      subjectId: string;
      topicId: string;
      status?: TopicStatus;
      delta?: number;
    };

    const subj = GATE_CS_SYLLABUS.find((s) => s.id === body.subjectId);
    const topic = subj?.topics.find((t) => t.id === body.topicId);
    if (!subj || !topic) {
      return NextResponse.json({ error: 'Invalid subject or topic.' }, { status: 400 });
    }

    const uid = authUser.userId;

    if (body.action === 'pyq') {
      const rawDelta = Number(body.delta ?? 5);
      if (!Number.isFinite(rawDelta) || rawDelta < -50 || rawDelta > 50) {
        return NextResponse.json({ error: 'Invalid PYQ delta.' }, { status: 400 });
      }
      const delta = Math.round(rawDelta);

      await sql`
        INSERT INTO topic_progress (user_id, topic_id, subject_id, status, pyqs_solved, last_studied_at)
        VALUES (${uid}, ${body.topicId}, ${body.subjectId}, 'in_progress', ${Math.max(0, delta)}, NOW())
        ON CONFLICT (user_id, topic_id) DO UPDATE SET
          pyqs_solved = GREATEST(0, topic_progress.pyqs_solved + ${delta}),
          status = CASE WHEN topic_progress.status = 'not_started' THEN 'in_progress' ELSE topic_progress.status END,
          last_studied_at = NOW()
      `;
      return NextResponse.json({ ok: true });
    }

    const nextStatus = body.status ?? 'in_progress';
    if (!VALID_STATUSES.includes(nextStatus)) {
      return NextResponse.json({ error: 'Invalid topic status.' }, { status: 400 });
    }

    const prevRows = await sql`
      SELECT status FROM topic_progress WHERE user_id = ${uid} AND topic_id = ${body.topicId} LIMIT 1
    `;
    const prevStatus = (prevRows[0]?.status as TopicStatus | undefined) ?? 'not_started';

    const wasDone = prevStatus === 'revised' || prevStatus === 'mastered';
    const isNowDone = nextStatus === 'revised' || nextStatus === 'mastered';
    const deltaTopics = !wasDone && isNowDone ? 1 : wasDone && !isNowDone ? -1 : 0;

    await sql`
      INSERT INTO topic_progress (user_id, topic_id, subject_id, status, last_studied_at)
      VALUES (${uid}, ${body.topicId}, ${body.subjectId}, ${nextStatus}, NOW())
      ON CONFLICT (user_id, topic_id) DO UPDATE SET
        status = ${nextStatus},
        last_studied_at = NOW()
    `;

    if (deltaTopics !== 0) {
      await sql`
        UPDATE challenges
        SET creator_progress = GREATEST(0, creator_progress + ${deltaTopics})
        WHERE status = 'active' AND type = 'topic_sprint' AND creator_id = ${uid}
      `;
      await sql`
        UPDATE challenges
        SET opponent_progress = GREATEST(0, opponent_progress + ${deltaTopics})
        WHERE status = 'active' AND type = 'topic_sprint' AND opponent_id = ${uid}
      `;
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error('POST /api/syllabus error:', err);
    return NextResponse.json({ error: 'Failed to update syllabus' }, { status: 500 });
  }
}
