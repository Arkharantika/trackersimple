import { NextResponse } from 'next/server';
import { requireAuth } from '@/lib/auth';
import { normalizeRole, normalizeWallet } from '@/lib/constants';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const { db, errorResponse } = await requireAuth();
    if (errorResponse) return errorResponse;

    const docs = await db
      .collection('recurring')
      .find({})
      .sort({ dayOfMonth: 1, createdAt: 1 })
      .toArray();

    return NextResponse.json({
      recurring: docs.map((doc) => ({
        id: doc._id.toString(),
        title: doc.title || '',
        type: String(doc.type || 'expense').trim() || 'expense',
        amount: Math.round(Number(doc.amount) || 0),
        category: doc.category || 'Tagihan & Utilitas',
        subCategory: String(doc.subCategory || ''),
        wallet: normalizeWallet(doc.wallet),
        role: normalizeRole(doc.role, 'Suami'),
        dayOfMonth: Math.min(28, Math.max(1, Number(doc.dayOfMonth) || 1))
      }))
    });
  } catch (err) {
    return NextResponse.json(
      { error: err.message || 'Gagal memuat daftar tagihan rutin.' },
      { status: 500 }
    );
  }
}

export async function POST(request) {
  try {
    const { db, user, errorResponse } = await requireAuth();
    if (errorResponse) return errorResponse;

    const body = await request.json();
    const title = String(body.title || '').trim().slice(0, 80);
    const rawType = String(body.type || 'expense').trim();
    const typeDoc = await db.collection('transaction_types').findOne({ key: rawType });
    const type = typeDoc ? typeDoc.key : rawType === 'income' ? 'income' : 'expense';
    const amount = Math.round(Number(body.amount) || 0);
    const category = String(body.category || '').trim().slice(0, 60) || 'Tagihan & Utilitas';
    const subCategory = String(body.subCategory || '').trim().slice(0, 60);
    const wallet = normalizeWallet(body.wallet);
    const role = normalizeRole(body.role || user.role, user.role);
    const dayOfMonth = Math.min(28, Math.max(1, Math.round(Number(body.dayOfMonth) || 1)));

    if (!title) {
      return NextResponse.json({ error: 'Nama tagihan/rutin wajib diisi.' }, { status: 400 });
    }
    if (amount <= 0 || !Number.isFinite(amount)) {
      return NextResponse.json({ error: 'Nominal harus lebih dari 0.' }, { status: 400 });
    }

    const doc = {
      title,
      type,
      amount,
      category,
      subCategory,
      wallet,
      role,
      dayOfMonth,
      createdAt: new Date().toISOString()
    };

    const result = await db.collection('recurring').insertOne(doc);
    return NextResponse.json({ id: result.insertedId.toString(), ...doc }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err.message || 'Gagal menyimpan transaksi rutin.' },
      { status: 500 }
    );
  }
}
