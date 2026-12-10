import { NextResponse } from 'next/server';
import { requireAuth, resolveActorAssignment } from '@/lib/auth';
import { TRANSFER_CATEGORY, normalizeWallet } from '@/lib/constants';
import { serializeRecurring } from '@/lib/serializers';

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
      recurring: docs.map(serializeRecurring)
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
    let type = 'expense';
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
        : 'Rutin';
    const note = String(body.note || '').trim().slice(0, 140);
    const actor = await resolveActorAssignment(db, user, body);
    const dayOfMonth = Math.min(28, Math.max(1, Math.round(Number(body.dayOfMonth) || 1)));

    if (!title) {
      return NextResponse.json({ error: 'Nama tagihan/rutin wajib diisi.' }, { status: 400 });
    }
    if (amount <= 0 || !Number.isFinite(amount)) {
      return NextResponse.json({ error: 'Nominal harus lebih dari 0.' }, { status: 400 });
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

    const doc = {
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
      createdAt: new Date().toISOString()
    };

    const result = await db.collection('recurring').insertOne(doc);
    return NextResponse.json(serializeRecurring({ _id: result.insertedId, ...doc }), { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err.message || 'Gagal menyimpan transaksi rutin.' },
      { status: 500 }
    );
  }
}
