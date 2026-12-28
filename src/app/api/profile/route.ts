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
      action?: 'onboard' | 'update';
      username?: string;
      displayName?: string;
      targetYear?: number;
      dailyGoalMinutes?: number;
    };

    if (body.action === 'onboard') {
      const clean = (body.username ?? '').trim().toLowerCase().replace(/[^a-z0-9_]/g, '');
      if (clean.length < 3 || clean.length > 24) {
        return NextResponse.json(
          { error: 'Username must be 3–24 characters (letters, numbers, underscore).' },
          { status: 400 }
        );
      }

      const existing = await sql`
        SELECT user_id FROM profiles WHERE username = ${clean} LIMIT 1
      `;
      if (existing.length > 0 && existing[0].user_id !== authUser.userId) {
        return NextResponse.json({ error: `@${clean} is already taken.` }, { status: 409 });
      }

      const displayName = ((body.displayName ?? '').trim() || authUser.name || clean).slice(0, 50);
      const rawYear = Number(body.targetYear);
      const targetYear =
        Number.isInteger(rawYear) && rawYear >= 2026 && rawYear <= 2030 ? rawYear : 2027;
      const rawGoal = Number(body.dailyGoalMinutes);
      const dailyGoalMinutes =
        Number.isFinite(rawGoal) && rawGoal >= 30 && rawGoal <= 720 ? Math.round(rawGoal) : 240;

      await sql`
        INSERT INTO profiles (user_id, email, username, display_name, target_year, daily_goal_minutes)
        VALUES (${authUser.userId}, ${authUser.email}, ${clean}, ${displayName}, ${targetYear}, ${dailyGoalMinutes})
        ON CONFLICT (user_id) DO UPDATE SET
          username = EXCLUDED.username,
          display_name = EXCLUDED.display_name,
          target_year = EXCLUDED.target_year,
          daily_goal_minutes = EXCLUDED.daily_goal_minutes
      `;

      return NextResponse.json({ ok: true });
    }

    const rawYear = body.targetYear ? Number(body.targetYear) : null;
    const targetYear =
      rawYear !== null && Number.isInteger(rawYear) && rawYear >= 2026 && rawYear <= 2030
        ? rawYear
        : null;
    const rawGoal = body.dailyGoalMinutes ? Number(body.dailyGoalMinutes) : null;
    const dailyGoalMinutes =
      rawGoal !== null && Number.isFinite(rawGoal) && rawGoal >= 30 && rawGoal <= 720
        ? Math.round(rawGoal)
        : null;
    const displayName = body.displayName?.trim().slice(0, 50) || null;

    await sql`
      UPDATE profiles
      SET
        target_year = COALESCE(${targetYear}, target_year),
        daily_goal_minutes = COALESCE(${dailyGoalMinutes}, daily_goal_minutes),
        display_name = COALESCE(${displayName}, display_name)
      WHERE user_id = ${authUser.userId}
    `;

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error('POST /api/profile error:', err);
    return NextResponse.json({ error: 'Failed to save profile' }, { status: 500 });
  }
}
