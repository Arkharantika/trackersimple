import { NextResponse } from 'next/server';
import { getDb } from '@/lib/mongodb';
import {
  checkLoginRateLimit,
  computePinLookup,
  ensureSeedData,
  isValidPin,
  recordFailedLogin,
  resetLoginRateLimit,
  serializeUser,
  setSessionCookie,
  verifyPinHash
} from '@/lib/auth';

export const dynamic = 'force-dynamic';

function getClientIp(request) {
  const fwd = request.headers.get('x-forwarded-for');
  if (fwd) return fwd.split(',')[0].trim();
  return request.headers.get('x-real-ip') || 'local';
}

export async function POST(request) {
  try {
    const ip = getClientIp(request);
    const rate = checkLoginRateLimit(ip);
    if (!rate.allowed) {
      return NextResponse.json(
        { error: `Terlalu banyak percobaan PIN. Coba lagi dalam ${rate.retrySec} detik.` },
        { status: 429 }
      );
    }

    const body = await request.json().catch(() => ({}));
    const pin = String(body.pin || '').trim();

    if (!isValidPin(pin)) {
      return NextResponse.json({ error: 'PIN harus terdiri dari 6 digit angka.' }, { status: 400 });
    }

    const db = await getDb();
    await ensureSeedData(db);

    const lookup = computePinLookup(pin);
    const userDoc = await db.collection('users').findOne({ pinLookup: lookup });

    if (!userDoc || !verifyPinHash(pin, userDoc.pinHash)) {
      recordFailedLogin(ip);
      return NextResponse.json({ error: 'PIN salah atau tidak terdaftar.' }, { status: 401 });
    }

    if (userDoc.active === false) {
      return NextResponse.json(
        { error: 'Akun ini sedang dinonaktifkan oleh Admin.' },
        { status: 403 }
      );
    }

    resetLoginRateLimit(ip);
    const user = serializeUser(userDoc);
    const res = NextResponse.json({ ok: true, user });
    return setSessionCookie(res, user.id);
  } catch (err) {
    return NextResponse.json(
      { error: err.message || 'Gagal memproses login PIN.' },
      { status: 500 }
    );
  }
}
