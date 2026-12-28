import { NextRequest, NextResponse } from 'next/server';

import { getAuthenticatedUser } from '@/lib/auth/requireSession';
import { sql } from '@/lib/db';
import { ChallengeType } from '@/types/gatebuddy';

const VALID_TYPES: ChallengeType[] = ['hours_duel', 'topic_sprint', 'streak_battle'];

export async function POST(req: NextRequest) {
  try {
    const authUser = await getAuthenticatedUser();
    if (!authUser) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = (await req.json()) as {
      title: string;
      type: ChallengeType;
      opponentUid: string;
      targetValue: number;
      durationDays: number;
      subjectId?: string;
    };

    if (!VALID_TYPES.includes(body.type)) {
      return NextResponse.json({ error: 'Invalid challenge type.' }, { status: 400 });
    }
    if (!body.opponentUid || body.opponentUid === authUser.userId) {
      return NextResponse.json({ error: 'Invalid opponent.' }, { status: 400 });
    }

    // Verify accepted friendship before allowing challenge creation
    const friendship = await sql`
      SELECT 1 FROM friendships
      WHERE status = 'accepted'
        AND (
          (requester_id = ${authUser.userId} AND addressee_id = ${body.opponentUid})
          OR (requester_id = ${body.opponentUid} AND addressee_id = ${authUser.userId})
        )
      LIMIT 1
    `;
    if (friendship.length === 0) {
      return NextResponse.json(
        { error: 'You can only challenge accepted friends.' },
        { status: 403 }
      );
    }

    const days = Math.max(1, Math.min(90, Math.round(Number(body.durationDays) || 7)));
    const target = Math.max(1, Math.min(500, Number(body.targetValue) || 10));
    const endDate = new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString();
    const title = (body.title ?? '').trim().slice(0, 80) || 'GATE CS Showdown';

    await sql`
      INSERT INTO challenges (title, type, creator_id, opponent_id, target_value, subject_id, end_date)
      VALUES (${title}, ${body.type}, ${authUser.userId}, ${body.opponentUid}, ${target}, ${body.subjectId ?? null}, ${endDate})
    `;

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error('POST /api/challenges error:', err);
    return NextResponse.json({ error: 'Failed to create challenge' }, { status: 500 });
  }
}
