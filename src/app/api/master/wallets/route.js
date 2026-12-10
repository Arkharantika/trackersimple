import { NextResponse } from 'next/server';
import { requireAdmin, requireAuth } from '@/lib/auth';
import { CAT_COLORS, slugifyTypeKey } from '@/lib/constants';
import { serializeWallet } from '@/lib/serializers';

export const dynamic = 'force-dynamic';

export async function GET(request) {
  try {
    const { db, errorResponse } = await requireAuth();
    if (errorResponse) return errorResponse;

    const { searchParams } = new URL(request.url);
    const includeInactive = searchParams.get('includeInactive') === '1';
    const filter = includeInactive ? {} : { active: { $ne: false } };

    const docs = await db
      .collection('wallets')
      .find(filter)
      .sort({ sortOrder: 1, name: 1 })
      .toArray();

    return NextResponse.json({
      wallets: docs.map(serializeWallet)
    });
  } catch (err) {
    return NextResponse.json(
      { error: err.message || 'Gagal memuat master dompet.' },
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
    const rawType = String(body.type || 'other').trim().slice(0, 40);
    const type = rawType ? slugifyTypeKey(rawType) : 'other';
    const initialBalance = Math.round(Number(body.initialBalance) || 0);
    const color = /^#[0-9a-fA-F]{6}$/.test(String(body.color || '').trim())
      ? String(body.color).trim()
      : CAT_COLORS[1];

    if (!name) {
      return NextResponse.json({ error: 'Nama dompet wajib diisi.' }, { status: 400 });
    }
    if (!Number.isFinite(initialBalance)) {
      return NextResponse.json({ error: 'Saldo awal tidak valid.' }, { status: 400 });
    }

    const existing = await db.collection('wallets').findOne({
      name: { $regex: `^${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, $options: 'i' }
    });
    if (existing) {
      return NextResponse.json({ error: `Dompet "${name}" sudah ada.` }, { status: 409 });
    }

    const count = await db.collection('wallets').countDocuments({});
    const now = new Date().toISOString();
    const doc = {
      name,
      type,
      initialBalance,
      color,
      sortOrder: count + 1,
      active: true,
      createdAt: now,
      updatedAt: now
    };

    const result = await db.collection('wallets').insertOne(doc);
    return NextResponse.json(
      { wallet: serializeWallet({ _id: result.insertedId, ...doc }) },
      { status: 201 }
    );
  } catch (err) {
    if (err?.code === 11000) {
      return NextResponse.json({ error: 'Nama dompet sudah terdaftar.' }, { status: 409 });
    }
    return NextResponse.json(
      { error: err.message || 'Gagal menambahkan dompet.' },
      { status: 500 }
    );
  }
}
