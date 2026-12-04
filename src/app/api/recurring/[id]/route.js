import { NextResponse } from 'next/server';
import { ObjectId } from 'mongodb';
import { requireAuth } from '@/lib/auth';
import { normalizeRole, normalizeWallet } from '@/lib/constants';

export const dynamic = 'force-dynamic';

export async function PATCH(request, { params }) {
  try {
    const { db, user, errorResponse } = await requireAuth();
    if (errorResponse) return errorResponse;

    const { id } = await params;
    if (!ObjectId.isValid(id)) {
      return NextResponse.json({ error: 'ID tidak valid.' }, { status: 400 });
    }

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

    if (!title || amount <= 0) {
      return NextResponse.json({ error: 'Nama dan nominal wajib valid.' }, { status: 400 });
    }

    const updateFields = {
      title,
      type,
      amount,
      category,
      subCategory,
      wallet,
      role,
      dayOfMonth,
      updatedAt: new Date().toISOString()
    };

    const result = await db
      .collection('recurring')
      .updateOne({ _id: new ObjectId(id) }, { $set: updateFields });

    if (result.matchedCount === 0) {
      return NextResponse.json({ error: 'Data rutin tidak ditemukan.' }, { status: 404 });
    }
    return NextResponse.json({ ok: true, id, ...updateFields });
  } catch (err) {
    return NextResponse.json(
      { error: err.message || 'Gagal memperbarui data rutin.' },
      { status: 500 }
    );
  }
}

export async function DELETE(_request, { params }) {
  try {
    const { db, errorResponse } = await requireAuth();
    if (errorResponse) return errorResponse;

    const { id } = await params;
    if (!ObjectId.isValid(id)) {
      return NextResponse.json({ error: 'ID tidak valid.' }, { status: 400 });
    }

    const result = await db.collection('recurring').deleteOne({ _id: new ObjectId(id) });
    if (result.deletedCount === 0) {
      return NextResponse.json({ error: 'Data rutin tidak ditemukan.' }, { status: 404 });
    }
    return NextResponse.json({ ok: true, id });
  } catch (err) {
    return NextResponse.json(
      { error: err.message || 'Gagal menghapus data rutin.' },
      { status: 500 }
    );
  }
}
