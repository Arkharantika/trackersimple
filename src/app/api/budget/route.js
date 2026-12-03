import { NextResponse } from 'next/server';
import { requireAuth } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export async function GET(request) {
  try {
    const { db, errorResponse } = await requireAuth();
    if (errorResponse) return errorResponse;

    const { searchParams } = new URL(request.url);
    const month = String(searchParams.get('month') || '').trim();
    if (!/^\d{4}-\d{2}$/.test(month)) {
      return NextResponse.json({ error: 'Format bulan harus YYYY-MM.' }, { status: 400 });
    }

    const doc = await db.collection('budgets').findOne({ month });

    return NextResponse.json({
      month,
      limit: doc ? Math.round(Number(doc.limit) || 0) : 0,
      categoryLimits: (doc && doc.categoryLimits) || {}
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
    const { db, user, errorResponse } = await requireAuth();
    if (errorResponse) return errorResponse;

    const body = await request.json();
    const month = String(body.month || '').trim();
    const updatedBy = String(body.updatedBy || user.name || user.role || '').trim().slice(0, 40);

    if (!/^\d{4}-\d{2}$/.test(month)) {
      return NextResponse.json({ error: 'Format bulan harus YYYY-MM.' }, { status: 400 });
    }

    // Mode salin budget dari bulan sebelumnya
    if (body.copyFromMonth) {
      const sourceMonth = String(body.copyFromMonth).trim();
      if (!/^\d{4}-\d{2}$/.test(sourceMonth)) {
        return NextResponse.json({ error: 'Format bulan sumber tidak valid.' }, { status: 400 });
      }
      const sourceDoc = await db.collection('budgets').findOne({ month: sourceMonth });
      if (!sourceDoc) {
        return NextResponse.json(
          { error: `Belum ada pengaturan budget di bulan ${sourceMonth} untuk disalin.` },
          { status: 404 }
        );
      }

      const cleanLimits = {};
      if (sourceDoc.categoryLimits && typeof sourceDoc.categoryLimits === 'object') {
        Object.entries(sourceDoc.categoryLimits).forEach(([cat, val]) => {
          const num = Math.round(Number(val) || 0);
          if (cat && num > 0) cleanLimits[cat] = num;
        });
      }

      const limit = Math.round(Number(sourceDoc.limit) || 0);
      await db.collection('budgets').updateOne(
        { month },
        {
          $set: {
            month,
            limit,
            categoryLimits: cleanLimits,
            updatedBy,
            updatedAt: new Date().toISOString()
          }
        },
        { upsert: true }
      );

      return NextResponse.json({
        ok: true,
        month,
        limit,
        categoryLimits: cleanLimits
      });
    }

    const setFields = {
      month,
      updatedBy,
      updatedAt: new Date().toISOString()
    };

    if (body.limit !== undefined) {
      const limit = Math.round(Number(body.limit) || 0);
      if (limit < 0 || !Number.isFinite(limit)) {
        return NextResponse.json({ error: 'Target budget harus 0 atau lebih.' }, { status: 400 });
      }
      setFields.limit = limit;
    }

    if (body.categoryLimits && typeof body.categoryLimits === 'object') {
      const cleanMap = {};
      Object.entries(body.categoryLimits).forEach(([cat, val]) => {
        const num = Math.round(Number(val) || 0);
        if (cat && num > 0 && Number.isFinite(num)) {
          cleanMap[cat] = num;
        }
      });
      setFields.categoryLimits = cleanMap;
    }

    await db.collection('budgets').updateOne(
      { month },
      { $set: setFields },
      { upsert: true }
    );

    const updated = await db.collection('budgets').findOne({ month });
    return NextResponse.json({
      ok: true,
      month,
      limit: updated ? Math.round(Number(updated.limit) || 0) : 0,
      categoryLimits: (updated && updated.categoryLimits) || {}
    });
  } catch (err) {
    return NextResponse.json(
      { error: err.message || 'Gagal menyimpan target budget.' },
      { status: 500 }
    );
  }
}
