import { NextResponse } from 'next/server';
import { ObjectId } from 'mongodb';
import { getDb } from '@/lib/mongodb';
import { normalizeRole, normalizeWallet } from '@/lib/constants';

export const dynamic = 'force-dynamic';

export async function PATCH(request, { params }) {
  try {
    const { id } = await params;
    if (!ObjectId.isValid(id)) {
      return NextResponse.json({ error: 'ID transaksi tidak valid.' }, { status: 400 });
    }

    const body = await request.json();
    const type = body.type === 'income' ? 'income' : 'expense';
    const amount = Math.round(Number(body.amount) || 0);
    const category = String(body.category || '').trim() || 'Lainnya';
    const date = String(body.date || '').trim();
    const note = String(body.note || '').trim().slice(0, 140);
    const role = normalizeRole(body.role || body.createdBy, 'Suami');
    const wallet = normalizeWallet(body.wallet);
    const createdBy = String(body.createdBy || role).trim().slice(0, 30) || role;

    if (amount <= 0 || !Number.isFinite(amount)) {
      return NextResponse.json({ error: 'Nominal harus lebih dari 0.' }, { status: 400 });
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      return NextResponse.json({ error: 'Format tanggal tidak valid.' }, { status: 400 });
    }

    const updateFields = {
      date,
      month: date.slice(0, 7),
      type,
      category,
      amount,
      note,
      role,
      wallet,
      createdBy,
      updatedAt: new Date().toISOString()
    };

    const db = await getDb();
    const result = await db
      .collection('transactions')
      .updateOne({ _id: new ObjectId(id) }, { $set: updateFields });

    if (result.matchedCount === 0) {
      return NextResponse.json({ error: 'Transaksi tidak ditemukan.' }, { status: 404 });
    }

    return NextResponse.json({ ok: true, id, ...updateFields });
  } catch (err) {
    return NextResponse.json(
      { error: err.message || 'Gagal memperbarui transaksi.' },
      { status: 500 }
    );
  }
}

export async function DELETE(_request, { params }) {
  try {
    const { id } = await params;
    if (!ObjectId.isValid(id)) {
      return NextResponse.json({ error: 'ID transaksi tidak valid.' }, { status: 400 });
    }

    const db = await getDb();
    const result = await db
      .collection('transactions')
      .deleteOne({ _id: new ObjectId(id) });

    if (result.deletedCount === 0) {
      return NextResponse.json({ error: 'Transaksi tidak ditemukan.' }, { status: 404 });
    }

    return NextResponse.json({ ok: true, id });
  } catch (err) {
    return NextResponse.json(
      { error: err.message || 'Gagal menghapus transaksi.' },
      { status: 500 }
    );
  }
}
