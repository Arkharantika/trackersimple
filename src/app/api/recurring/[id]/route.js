import { NextResponse } from 'next/server';
import { ObjectId } from 'mongodb';
import { requireAuth, resolveActorAssignment } from '@/lib/auth';
import { TRANSFER_CATEGORY, normalizeWallet } from '@/lib/constants';
import { serializeRecurring } from '@/lib/serializers';

export const dynamic = 'force-dynamic';

export async function PATCH(request, { params }) {
  try {
    const { db, user, errorResponse } = await requireAuth();
    if (errorResponse) return errorResponse;

    const { id } = await params;
    if (!ObjectId.isValid(id)) {
      return NextResponse.json({ error: 'ID tidak valid.' }, { status: 400 });
    }

    const existing = await db.collection('recurring').findOne({ _id: new ObjectId(id) });
    if (!existing) {
      return NextResponse.json({ error: 'Data rutin tidak ditemukan.' }, { status: 404 });
    }

    const body = await request.json();
    const title = String(body.title || '').trim().slice(0, 80);
    const rawType = String(body.type || existing.type || 'expense').trim();
    let type = existing.type || 'expense';
    if (rawType === 'transfer') {
      type = 'transfer';
    } else {
      const typeDoc = await db.collection('transaction_types').findOne({ key: rawType });
      type = typeDoc ? typeDoc.key : rawType === 'income' ? 'income' : 'expense';
    }
    const amount = Math.round(Number(body.amount) || 0);
    const category =
      type === 'transfer'
        ? TRANSFER_CATEGORY
        : String(body.category || '').trim().slice(0, 60) || 'Lainnya';
    const subCategory =
      type === 'transfer' ? '' : String(body.subCategory || '').trim().slice(0, 60);
    const wallet = normalizeWallet(body.wallet);
    const toWallet = type === 'transfer' ? normalizeWallet(body.toWallet) : '';
    const tag =
      body.tag !== undefined
        ? String(body.tag || '').trim().replace(/^#+/, '').slice(0, 40)
        : String(existing.tag ?? 'Rutin');
    const note =
      body.note !== undefined ? String(body.note || '').trim().slice(0, 140) : String(existing.note || '');
    const actor = await resolveActorAssignment(db, user, body, existing);
    const dayOfMonth = Math.min(28, Math.max(1, Math.round(Number(body.dayOfMonth) || 1)));

    if (!title || amount <= 0) {
      return NextResponse.json({ error: 'Nama dan nominal wajib valid.' }, { status: 400 });
    }
    if (type === 'transfer') {
      if (!toWallet) {
        return NextResponse.json({ error: 'Pilih dompet tujuan untuk transfer rutin.' }, { status: 400 });
      }
      if (toWallet === wallet) {
        return NextResponse.json(
          { error: 'Dompet asal dan dompet tujuan tidak boleh sama.' },
          { status: 400 }
        );
      }
    }

    const updateFields = {
      title,
      type,
      amount,
      category,
      subCategory,
      wallet,
      toWallet,
      tag,
      note,
      role: actor.role,
      userId: actor.userId,
      createdBy: actor.createdBy,
      recordedBy: actor.recordedBy,
      dayOfMonth,
      updatedAt: new Date().toISOString()
    };

    await db.collection('recurring').updateOne({ _id: existing._id }, { $set: updateFields });
    const updated = await db.collection('recurring').findOne({ _id: existing._id });
    return NextResponse.json({ ok: true, ...serializeRecurring(updated) });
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
