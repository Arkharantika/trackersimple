import { NextResponse } from 'next/server';
import { clearSessionCookie, getSessionUser } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const user = await getSessionUser();
    if (!user) {
      const res = NextResponse.json({ authenticated: false, user: null }, { status: 401 });
      return clearSessionCookie(res);
    }
    return NextResponse.json({ authenticated: true, user });
  } catch (err) {
    return NextResponse.json(
      { error: err.message || 'Gagal memeriksa sesi login.' },
      { status: 500 }
    );
  }
}
