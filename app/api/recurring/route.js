import { NextResponse } from 'next/server';
import { getDb } from '@/lib/mongodb';
import { normalizeRole, normalizeWallet } from '@/lib/constants';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const db = await getDb();
    const docs = await db
      .collection('recurring')
      .find({})
      .sort({ dayOfMonth: 1, createdAt: 1 })
      .toArray();

    return NextResponse.json({
      recurring: docs.map((doc) => ({
        id: doc._id.toString(),
        title: doc.title || '',
        type: doc.type === 'income' ? 'income' : 'expense',
        amount: Math.round(Number(doc.amount) || 0),
        category: doc.category || 'Tagihan & Utilitas',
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
    const body = await request.json();
    const title = String(body.title || '').trim().slice(0, 80);
    const type = body.type === 'income' ? 'income' : 'expense';
    const amount = Math.round(Number(body.amount) || 0);
    const category = String(body.category || '').trim() || 'Tagihan & Utilitas';
    const wallet = normalizeWallet(body.wallet);
    const role = normalizeRole(body.role, 'Suami');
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
      wallet,
      role,
      dayOfMonth,
      createdAt: new Date().toISOString()
    };

    const db = await getDb();
    const result = await db.collection('recurring').insertOne(doc);
    return NextResponse.json({ id: result.insertedId.toString(), ...doc }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err.message || 'Gagal menyimpan transaksi rutin.' },
      { status: 500 }
    );
  }
}
