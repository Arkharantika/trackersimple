import { NextResponse } from 'next/server';
import { ObjectId } from 'mongodb';
import { requireAuth, resolveActorAssignment } from '@/lib/auth';
import { TRANSFER_CATEGORY, normalizeRole, normalizeWallet } from '@/lib/constants';

export const dynamic = 'force-dynamic';

function canModifyDoc(user, doc) {
  if (user.isAdmin) return true;
  if (doc.userId) return String(doc.userId) === String(user.id);
  return normalizeRole(doc.role || doc.createdBy, '').toLowerCase() === String(user.role || '').toLowerCase();
}

export async function PATCH(request, { params }) {
  try {
    const { db, user, errorResponse } = await requireAuth();
    if (errorResponse) return errorResponse;

    const { id } = await params;
    if (!ObjectId.isValid(id)) {
      return NextResponse.json({ error: 'ID transaksi tidak valid.' }, { status: 400 });
    }

    const existing = await db.collection('transactions').findOne({ _id: new ObjectId(id) });
    if (!existing) {
      return NextResponse.json({ error: 'Transaksi tidak ditemukan.' }, { status: 404 });
    }
    if (!canModifyDoc(user, existing)) {
      return NextResponse.json(
        { error: 'Anda hanya dapat mengubah transaksi yang Anda catat sendiri.' },
        { status: 403 }
      );
    }

    const body = await request.json();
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
    const date = String(body.date || '').trim();
    const note = String(body.note || '').trim().slice(0, 140);
    const tag = String(body.tag ?? existing.tag ?? '').trim().replace(/^#+/, '').slice(0, 40);
    const wallet = normalizeWallet(body.wallet);
    const toWallet = type === 'transfer' ? normalizeWallet(body.toWallet) : '';

    if (amount <= 0 || !Number.isFinite(amount)) {
      return NextResponse.json({ error: 'Nominal harus lebih dari 0.' }, { status: 400 });
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      return NextResponse.json({ error: 'Format tanggal tidak valid.' }, { status: 400 });
    }
    if (type === 'transfer') {
      if (!toWallet) {
        return NextResponse.json({ error: 'Pilih dompet tujuan untuk transfer.' }, { status: 400 });
      }
      if (toWallet === wallet) {
        return NextResponse.json(
          { error: 'Dompet asal dan dompet tujuan tidak boleh sama.' },
          { status: 400 }
        );
      }
    }

    // User biasa mempertahankan pemilik asli; Admin dapat memindahkan kepemilikan (asUserId / asRole)
    const actor = await resolveActorAssignment(db, user, body, existing);
    const updateFields = {
      date,
      month: date.slice(0, 7),
      type,
      category,
      subCategory,
      amount,
      note,
      tag,
      wallet,
      toWallet,
      role: actor.role,
      userId: actor.userId,
      createdBy: actor.createdBy,
      recordedBy: actor.recordedBy,
      updatedAt: new Date().toISOString()
    };

    await db
      .collection('transactions')
      .updateOne({ _id: existing._id }, { $set: updateFields });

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
    const { db, user, errorResponse } = await requireAuth();
    if (errorResponse) return errorResponse;

    const { id } = await params;
    if (!ObjectId.isValid(id)) {
      return NextResponse.json({ error: 'ID transaksi tidak valid.' }, { status: 400 });
    }

    const existing = await db.collection('transactions').findOne({ _id: new ObjectId(id) });
    if (!existing) {
      return NextResponse.json({ error: 'Transaksi tidak ditemukan.' }, { status: 404 });
    }
    if (!canModifyDoc(user, existing)) {
      return NextResponse.json(
        { error: 'Anda hanya dapat menghapus transaksi yang Anda catat sendiri.' },
        { status: 403 }
      );
    }

    await db.collection('transactions').deleteOne({ _id: existing._id });
    return NextResponse.json({ ok: true, id });
  } catch (err) {
    return NextResponse.json(
      { error: err.message || 'Gagal menghapus transaksi.' },
      { status: 500 }
    );
  }
}
