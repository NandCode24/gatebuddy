import { NextRequest, NextResponse } from 'next/server';

import { getAuthenticatedUser } from '@/lib/auth/requireSession';
import { sql } from '@/lib/db';

export async function POST(req: NextRequest) {
  try {
    const authUser = await getAuthenticatedUser();
    if (!authUser) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = (await req.json()) as {
      action: 'kudos' | 'nudge' | 'mark_nudges_seen';
      activityId?: string;
      toUid?: string;
      message?: string;
    };

    const uid = authUser.userId;

    if (body.action === 'kudos' && body.activityId) {
      // Only allow kudos on own or accepted friends' activity
      const updated = await sql`
        UPDATE activity_feed a
        SET kudos_count = kudos_count + 1
        WHERE a.id = ${body.activityId}
          AND (
            a.user_id = ${uid}
            OR EXISTS (
              SELECT 1 FROM friendships f
              WHERE f.status = 'accepted'
                AND ((f.requester_id = ${uid} AND f.addressee_id = a.user_id)
                  OR (f.requester_id = a.user_id AND f.addressee_id = ${uid}))
            )
          )
        RETURNING a.id
      `;
      if (updated.length === 0) {
        return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
      }
      return NextResponse.json({ ok: true });
    }

    if (body.action === 'nudge' && body.toUid) {
      if (body.toUid === uid) {
        return NextResponse.json({ error: "You can't nudge yourself." }, { status: 400 });
      }
      const friendship = await sql`
        SELECT 1 FROM friendships
        WHERE status = 'accepted'
          AND ((requester_id = ${uid} AND addressee_id = ${body.toUid})
            OR (requester_id = ${body.toUid} AND addressee_id = ${uid}))
        LIMIT 1
      `;
      if (friendship.length === 0) {
        return NextResponse.json({ error: 'You can only nudge friends.' }, { status: 403 });
      }

      const msg = (body.message?.trim() || 'Time to lock in a GATE CS focus session!').slice(
        0,
        160
      );
      await sql`
        INSERT INTO nudges (from_user_id, to_user_id, message)
        VALUES (${uid}, ${body.toUid}, ${msg})
      `;
      return NextResponse.json({ ok: true });
    }

    if (body.action === 'mark_nudges_seen') {
      await sql`
        UPDATE nudges SET seen = TRUE WHERE to_user_id = ${uid} AND seen = FALSE
      `;
      return NextResponse.json({ ok: true });
    }

    return NextResponse.json({ error: 'Invalid social action' }, { status: 400 });
  } catch (err) {
    console.error('POST /api/social error:', err);
    return NextResponse.json({ error: 'Failed to process social action' }, { status: 500 });
  }
}
