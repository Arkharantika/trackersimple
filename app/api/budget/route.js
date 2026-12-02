import { NextResponse } from 'next/server';
import { getDb } from '@/lib/mongodb';

export const dynamic = 'force-dynamic';

export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const month = String(searchParams.get('month') || '').trim();
    if (!/^\d{4}-\d{2}$/.test(month)) {
      return NextResponse.json({ error: 'Format bulan harus YYYY-MM.' }, { status: 400 });
    }

    const db = await getDb();
    const doc = await db.collection('budgets').findOne({ month });

    return NextResponse.json({
      month,
      limit: doc ? Math.round(Number(doc.limit) || 0) : 0
    });
  } catch (err) {
    return NextResponse.json(
      { error: err.message || 'Gagal mengambil target budget.' },
      { status: 500 }
    );
  }
}

export async function PUT(request) {
  try {
    const body = await request.json();
    const month = String(body.month || '').trim();
    const limit = Math.round(Number(body.limit) || 0);
    const updatedBy = String(body.updatedBy || '').trim().slice(0, 30);

    if (!/^\d{4}-\d{2}$/.test(month)) {
      return NextResponse.json({ error: 'Format bulan harus YYYY-MM.' }, { status: 400 });
    }
    if (limit < 0 || !Number.isFinite(limit)) {
      return NextResponse.json({ error: 'Target budget harus 0 atau lebih.' }, { status: 400 });
    }

    const db = await getDb();
    await db.collection('budgets').updateOne(
      { month },
      {
        $set: {
          month,
          limit,
          updatedBy,
          updatedAt: new Date().toISOString()
        }
      },
      { upsert: true }
    );

    return NextResponse.json({ ok: true, month, limit });
  } catch (err) {
    return NextResponse.json(
      { error: err.message || 'Gagal menyimpan target budget.' },
      { status: 500 }
    );
  }
}
