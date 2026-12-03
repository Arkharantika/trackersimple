import { NextResponse } from 'next/server';
import { ObjectId } from 'mongodb';
import { requireAuth } from '@/lib/auth';
import { SAVING_CATEGORIES, normalizeWallet } from '@/lib/constants';
import { serializeGoal } from '@/lib/serializers';

export const dynamic = 'force-dynamic';

function getJakartaToday() {
  const now = new Date();
  return new Date(now.getTime() + 7 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

export async function PATCH(request, { params }) {
  try {
    const { db, user, errorResponse } = await requireAuth();
    if (errorResponse) return errorResponse;

    const { id } = await params;
    if (!ObjectId.isValid(id)) {
      return NextResponse.json({ error: 'ID tabungan tidak valid.' }, { status: 400 });
    }

    const existing = await db.collection('goals').findOne({ _id: new ObjectId(id) });
    if (!existing) {
      return NextResponse.json({ error: 'Target tabungan tidak ditemukan.' }, { status: 404 });
    }

    const body = await request.json();
    const now = new Date().toISOString();

    // Mode setor tabungan (+addAmount)
    if (body.addAmount !== undefined) {
      const addAmount = Math.round(Number(body.addAmount) || 0);
      if (addAmount <= 0 || !Number.isFinite(addAmount)) {
        return NextResponse.json({ error: 'Nominal setor tabungan harus lebih dari 0.' }, { status: 400 });
      }
      const wallet = normalizeWallet(body.wallet);
      const date = /^\d{4}-\d{2}-\d{2}$/.test(String(body.date || '').trim())
        ? String(body.date).trim()
        : getJakartaToday();
      const note = String(body.note || '').trim().slice(0, 100);

      const historyEntry = {
        id: new ObjectId().toString(),
        action: 'deposit',
        amount: addAmount,
        wallet,
        date,
        note,
        recordedBy: user.name
      };

      await db.collection('goals').updateOne(
        { _id: existing._id },
        {
          $inc: { currentAmount: addAmount },
          $set: { updatedAt: now },
          $push: { history: historyEntry }
        }
      );

      if (body.recordTransaction) {
        await db.collection('transactions').insertOne({
          date,
          month: date.slice(0, 7),
          type: 'expense',
          category: 'Tabungan & Cicilan',
          subCategory: 'Dana Darurat',
          amount: addAmount,
          note: `Setor saving: ${existing.title}${note ? ` - ${note}` : ''}`.slice(0, 140),
          tag: 'Saving',
          role: user.role,
          wallet,
          toWallet: '',
          userId: user.id,
          createdBy: user.name,
          recurringId: '',
          createdAt: now
        });
      }

      const updated = await db.collection('goals').findOne({ _id: existing._id });
      return NextResponse.json({ ok: true, id, addAmount, goal: serializeGoal(updated) });
    }

    // Mode tarik tabungan (-withdrawAmount)
    if (body.withdrawAmount !== undefined) {
      const withdrawAmount = Math.round(Number(body.withdrawAmount) || 0);
      if (withdrawAmount <= 0 || !Number.isFinite(withdrawAmount)) {
        return NextResponse.json({ error: 'Nominal tarik tabungan harus lebih dari 0.' }, { status: 400 });
      }
      const currentBal = Math.round(Number(existing.currentAmount) || 0);
      if (withdrawAmount > currentBal) {
        return NextResponse.json(
          { error: `Nominal tarik melebihi saldo tabungan saat ini (Rp ${currentBal.toLocaleString('id-ID')}).` },
          { status: 400 }
        );
      }

      const wallet = normalizeWallet(body.wallet);
      const date = /^\d{4}-\d{2}-\d{2}$/.test(String(body.date || '').trim())
        ? String(body.date).trim()
        : getJakartaToday();
      const note = String(body.note || '').trim().slice(0, 100);

      const historyEntry = {
        id: new ObjectId().toString(),
        action: 'withdraw',
        amount: withdrawAmount,
        wallet,
        date,
        note,
        recordedBy: user.name
      };

      await db.collection('goals').updateOne(
        { _id: existing._id },
        {
          $inc: { currentAmount: -withdrawAmount },
          $set: { updatedAt: now },
          $push: { history: historyEntry }
        }
      );

      if (body.recordTransaction) {
        await db.collection('transactions').insertOne({
          date,
          month: date.slice(0, 7),
          type: 'income',
          category: 'Lainnya',
          subCategory: '',
          amount: withdrawAmount,
          note: `Tarik saving: ${existing.title}${note ? ` - ${note}` : ''}`.slice(0, 140),
          tag: 'Saving',
          role: user.role,
          wallet,
          toWallet: '',
          userId: user.id,
          createdBy: user.name,
          recurringId: '',
          createdAt: now
        });
      }

      const updated = await db.collection('goals').findOne({ _id: existing._id });
      return NextResponse.json({ ok: true, id, withdrawAmount, goal: serializeGoal(updated) });
    }

    // Mode edit penuh
    const title = String(body.title || '').trim().slice(0, 80);
    const category = String(body.category || existing.category || '').trim().slice(0, 50) || SAVING_CATEGORIES[0];
    const color = /^#[0-9a-fA-F]{6}$/.test(String(body.color || '').trim())
      ? String(body.color).trim()
      : existing.color || '#2E7D5B';
    const targetAmount = Math.round(Number(body.targetAmount) || 0);
    const currentAmount = Math.max(0, Math.round(Number(body.currentAmount) || 0));
    const deadline = /^\d{4}-\d{2}-\d{2}$/.test(String(body.deadline || '').trim())
      ? String(body.deadline).trim()
      : '';
    const note = String(body.note || '').trim().slice(0, 120);

    if (!title || targetAmount <= 0) {
      return NextResponse.json({ error: 'Nama dan target tabungan wajib valid.' }, { status: 400 });
    }

    const updateFields = {
      title,
      category,
      color,
      targetAmount,
      currentAmount,
      deadline,
      note,
      updatedAt: now
    };

    await db.collection('goals').updateOne({ _id: existing._id }, { $set: updateFields });
    const updated = await db.collection('goals').findOne({ _id: existing._id });

    return NextResponse.json({ ok: true, id, goal: serializeGoal(updated) });
  } catch (err) {
    return NextResponse.json(
      { error: err.message || 'Gagal memperbarui target tabungan.' },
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
      return NextResponse.json({ error: 'ID target tidak valid.' }, { status: 400 });
    }

    const result = await db.collection('goals').deleteOne({ _id: new ObjectId(id) });
    if (result.deletedCount === 0) {
      return NextResponse.json({ error: 'Target tabungan tidak ditemukan.' }, { status: 404 });
    }
    return NextResponse.json({ ok: true, id });
  } catch (err) {
    return NextResponse.json(
      { error: err.message || 'Gagal menghapus target tabungan.' },
      { status: 500 }
    );
  }
}
