import { NextRequest, NextResponse } from 'next/server';

import { getAuthenticatedUser } from '@/lib/auth/requireSession';
import { sql } from '@/lib/db';

export async function GET(req: NextRequest) {
  const authUser = await getAuthenticatedUser();
  if (!authUser) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const raw = req.nextUrl.searchParams.get('username') ?? '';
  const clean = raw.trim().toLowerCase().replace(/[^a-z0-9_]/g, '');

  if (clean.length < 3 || clean.length > 24) {
    return NextResponse.json({ available: false, reason: '3–24 characters required' });
  }

  const rows = await sql`
    SELECT 1 FROM profiles WHERE username = ${clean} LIMIT 1
  `;

  return NextResponse.json({
    available: rows.length === 0,
    username: clean,
  });
}
