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
      action: 'request' | 'respond';
      username?: string;
      requestId?: string;
      accept?: boolean;
    };

    const uid = authUser.userId;

    if (body.action === 'request') {
      const clean = (body.username ?? '').trim().toLowerCase().replace(/^@/, '');
      if (!clean) {
        return NextResponse.json({ error: 'Enter a @username.' }, { status: 400 });
      }

      const targetRows = await sql`
        SELECT user_id, username FROM profiles WHERE username = ${clean} LIMIT 1
      `;
      if (targetRows.length === 0) {
        return NextResponse.json({ error: `No aspirant found with @${clean}.` }, { status: 404 });
      }

      const targetUid = targetRows[0].user_id as string;
      if (targetUid === uid) {
        return NextResponse.json({ error: "You can't send a request to yourself." }, { status: 400 });
      }

      const existing = await sql`
        SELECT id, status FROM friendships
        WHERE (requester_id = ${uid} AND addressee_id = ${targetUid})
           OR (requester_id = ${targetUid} AND addressee_id = ${uid})
        LIMIT 1
      `;
      if (existing.length > 0) {
        const st = existing[0].status as string;
        if (st === 'accepted') {
          return NextResponse.json({ error: `@${clean} is already your friend.` }, { status: 409 });
        }
        if (st === 'pending') {
          return NextResponse.json({ error: `Friend request already pending with @${clean}.` }, { status: 409 });
        }
      }

      await sql`
        INSERT INTO friendships (requester_id, addressee_id, status)
        VALUES (${uid}, ${targetUid}, 'pending')
        ON CONFLICT (requester_id, addressee_id) DO UPDATE SET status = 'pending', created_at = NOW()
      `;

      return NextResponse.json({ ok: true, message: `Friend request sent to @${clean}` });
    }

    if (body.action === 'respond' && body.requestId) {
      const status = body.accept ? 'accepted' : 'declined';
      await sql`
        UPDATE friendships
        SET status = ${status}
        WHERE id = ${body.requestId} AND addressee_id = ${uid}
      `;
      return NextResponse.json({ ok: true });
    }

    return NextResponse.json({ error: 'Invalid action' }, { status: 400 });
  } catch (err) {
    console.error('POST /api/friends error:', err);
    return NextResponse.json({ error: 'Failed to process friend action' }, { status: 500 });
  }
}
