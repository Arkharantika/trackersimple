import { NextResponse } from 'next/server';
import { requireAdmin, requireAuth } from '@/lib/auth';
import { CAT_COLORS } from '@/lib/constants';
import { cleanSubCategories, serializeCategory } from '@/lib/serializers';

export const dynamic = 'force-dynamic';

export async function GET(request) {
  try {
    const { db, errorResponse } = await requireAuth();
    if (errorResponse) return errorResponse;

    const { searchParams } = new URL(request.url);
    const includeInactive = searchParams.get('includeInactive') === '1';
    const filter = includeInactive ? {} : { active: { $ne: false } };

    const docs = await db
      .collection('categories')
      .find(filter)
      .sort({ type: 1, sortOrder: 1, name: 1 })
      .toArray();

    return NextResponse.json({
      categories: docs.map(serializeCategory)
    });
  } catch (err) {
    return NextResponse.json(
      { error: err.message || 'Gagal memuat master kategori.' },
      { status: 500 }
    );
  }
}

export async function POST(request) {
  try {
    const { db, errorResponse } = await requireAdmin();
    if (errorResponse) return errorResponse;

    const body = await request.json();
    const rawType = String(body.type || 'expense').trim();
    const typeDoc = await db.collection('transaction_types').findOne({ key: rawType });
    const type = typeDoc ? typeDoc.key : rawType === 'income' ? 'income' : 'expense';
    const typeLabel = typeDoc ? typeDoc.name : type === 'income' ? 'Pemasukan' : 'Pengeluaran';
    const name = String(body.name || '').trim().slice(0, 60);
    const color = /^#[0-9a-fA-F]{6}$/.test(String(body.color || '').trim())
      ? String(body.color).trim()
      : CAT_COLORS[0];
    const subCategories = cleanSubCategories(body.subCategories);

    if (!name) {
      return NextResponse.json({ error: 'Nama kategori wajib diisi.' }, { status: 400 });
    }

    const existing = await db.collection('categories').findOne({
      type,
      name: { $regex: `^${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, $options: 'i' }
    });
    if (existing) {
      return NextResponse.json(
        { error: `Kategori "${name}" sudah ada pada jenis ${typeLabel}.` },
        { status: 409 }
      );
    }

    const count = await db.collection('categories').countDocuments({ type });
    const now = new Date().toISOString();
    const doc = {
      type,
      name,
      color,
      subCategories,
      sortOrder: count + 1,
      active: true,
      createdAt: now,
      updatedAt: now
    };

    const result = await db.collection('categories').insertOne(doc);
    return NextResponse.json(
      { category: serializeCategory({ _id: result.insertedId, ...doc }) },
      { status: 201 }
    );
  } catch (err) {
    if (err?.code === 11000) {
      return NextResponse.json({ error: 'Nama kategori sudah terdaftar.' }, { status: 409 });
    }
    return NextResponse.json(
      { error: err.message || 'Gagal menambah kategori.' },
      { status: 500 }
    );
  }
}
