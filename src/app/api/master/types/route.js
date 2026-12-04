import { NextResponse } from 'next/server';
import { requireAdmin, requireAuth } from '@/lib/auth';
import { CAT_COLORS, slugifyTypeKey } from '@/lib/constants';
import { serializeTransactionType } from '@/lib/serializers';

export const dynamic = 'force-dynamic';

const RESERVED_KEYS = new Set(['transfer', 'all']);

export async function GET(request) {
  try {
    const { db, errorResponse } = await requireAuth();
    if (errorResponse) return errorResponse;

    const { searchParams } = new URL(request.url);
    const includeInactive = searchParams.get('includeInactive') === '1';
    const filter = includeInactive ? {} : { active: { $ne: false } };

    const docs = await db
      .collection('transaction_types')
      .find(filter)
      .sort({ sortOrder: 1, name: 1 })
      .toArray();

    return NextResponse.json({
      transactionTypes: docs.map(serializeTransactionType)
    });
  } catch (err) {
    return NextResponse.json(
      { error: err.message || 'Gagal memuat master jenis transaksi.' },
      { status: 500 }
    );
  }
}

export async function POST(request) {
  try {
    const { db, errorResponse } = await requireAdmin();
    if (errorResponse) return errorResponse;

    const body = await request.json();
    const name = String(body.name || '').trim().slice(0, 50);
    const direction = body.direction === 'in' ? 'in' : 'out';
    const includeInDailyAvg = direction === 'in' ? false : Boolean(body.includeInDailyAvg);
    const isSaving = direction === 'in' ? false : Boolean(body.isSaving);
    const color = /^#[0-9a-fA-F]{6}$/.test(String(body.color || '').trim())
      ? String(body.color).trim()
      : direction === 'in'
        ? CAT_COLORS[2]
        : CAT_COLORS[0];

    if (!name) {
      return NextResponse.json({ error: 'Nama jenis transaksi wajib diisi.' }, { status: 400 });
    }

    const dupName = await db.collection('transaction_types').findOne({
      name: { $regex: `^${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, $options: 'i' }
    });
    if (dupName) {
      return NextResponse.json(
        { error: `Jenis transaksi "${name}" sudah terdaftar.` },
        { status: 409 }
      );
    }

    // Generate unique key slug
    let baseKey = slugifyTypeKey(body.key || name);
    if (RESERVED_KEYS.has(baseKey)) baseKey = `${baseKey}_custom`;
    let key = baseKey;
    let suffix = 2;
    while (await db.collection('transaction_types').findOne({ key })) {
      key = `${baseKey}_${suffix}`;
      suffix += 1;
    }

    const count = await db.collection('transaction_types').countDocuments({});
    const now = new Date().toISOString();
    const doc = {
      key,
      name,
      direction,
      includeInDailyAvg,
      isSaving,
      color,
      sortOrder: count + 1,
      active: true,
      createdAt: now,
      updatedAt: now
    };

    const result = await db.collection('transaction_types').insertOne(doc);
    return NextResponse.json(
      { transactionType: serializeTransactionType({ _id: result.insertedId, ...doc }) },
      { status: 201 }
    );
  } catch (err) {
    if (err?.code === 11000) {
      return NextResponse.json({ error: 'Kode/nama jenis transaksi sudah terdaftar.' }, { status: 409 });
    }
    return NextResponse.json(
      { error: err.message || 'Gagal menambah jenis transaksi.' },
      { status: 500 }
    );
  }
}
