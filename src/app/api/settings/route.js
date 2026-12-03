import { NextResponse } from 'next/server';
import { requireAuth } from '@/lib/auth';
import { normalizeCycleStartDay } from '@/lib/constants';

export const dynamic = 'force-dynamic';

const SETTINGS_KEY = 'app_settings';

export async function GET() {
  try {
    const { db, errorResponse } = await requireAuth();
    if (errorResponse) return errorResponse;

    const doc = await db.collection('settings').findOne({ key: SETTINGS_KEY });
    return NextResponse.json({
      cycleStartDay: normalizeCycleStartDay(doc ? doc.cycleStartDay : 1)
    });
  } catch (err) {
    return NextResponse.json(
      { error: err.message || 'Gagal memuat pengaturan.' },
      { status: 500 }
    );
  }
}

export async function PUT(request) {
  try {
    const { db, user, errorResponse } = await requireAuth();
    if (errorResponse) return errorResponse;

    const body = await request.json();
    const cycleStartDay = normalizeCycleStartDay(body.cycleStartDay);
    const updatedBy = String(body.updatedBy || user.name || user.role || '').trim().slice(0, 40);

    await db.collection('settings').updateOne(
      { key: SETTINGS_KEY },
      {
        $set: {
          key: SETTINGS_KEY,
          cycleStartDay,
          updatedBy,
          updatedAt: new Date().toISOString()
        }
      },
      { upsert: true }
    );

    return NextResponse.json({ ok: true, cycleStartDay });
  } catch (err) {
    return NextResponse.json(
      { error: err.message || 'Gagal menyimpan pengaturan.' },
      { status: 500 }
    );
  }
}
