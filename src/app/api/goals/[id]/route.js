import { NextResponse } from 'next/server';
import { ObjectId } from 'mongodb';
import { requireAuth, resolveActorAssignment } from '@/lib/auth';
import { SAVING_CATEGORIES, normalizeWallet } from '@/lib/constants';
import { serializeGoal } from '@/lib/serializers';

export const dynamic = 'force-dynamic';

function getJakartaToday() {
  const now = new Date();
  return new Date(now.getTime() + 7 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

async function resolveDefaultSavingTxMeta(db, action, existing, body) {
  const types = await db.collection('transaction_types').find({ active: { $ne: false } }).sort({ sortOrder: 1 }).toArray();
  const requestedType = String(body.txType || '').trim();
  let txTypeDoc = requestedType ? types.find((t) => t.key === requestedType) : null;

  if (!txTypeDoc) {
    if (action === 'deposit') {
      txTypeDoc =
        types.find((t) => t.direction === 'out' && t.isSaving) ||
        types.find((t) => t.key === 'savings') ||
        types.find((t) => t.direction === 'out');
    } else {
      txTypeDoc = types.find((t) => t.direction === 'in') || types.find((t) => t.key === 'income');
    }
  }

  const txType = txTypeDoc ? txTypeDoc.key : action === 'deposit' ? 'savings' : 'income';
  let txCategory = String(body.txCategory || '').trim().slice(0, 60);
  let txSubCategory = String(body.txSubCategory || '').trim().slice(0, 60);

  if (!txCategory) {
    const cats = await db
      .collection('categories')
      .find({ type: txType, active: { $ne: false } })
      .sort({ sortOrder: 1, name: 1 })
      .toArray();
    if (cats.length > 0) {
      // Coba cocokkan sub-kategori atau kategori dengan judul/kategori kantong tabungan
      const goalTokens = [existing.title, existing.category].map((s) => String(s || '').toLowerCase()).filter(Boolean);
      const matchedBySub = cats.find((c) =>
        Array.isArray(c.subCategories) &&
        c.subCategories.some((s) => goalTokens.includes(String(s).toLowerCase()))
      );
      if (matchedBySub) {
        txCategory = matchedBySub.name;
        if (!txSubCategory) {
          txSubCategory =
            matchedBySub.subCategories.find((s) => goalTokens.includes(String(s).toLowerCase())) || '';
        }
      } else {
        const matchedCat = cats.find((c) => goalTokens.includes(String(c.name || '').toLowerCase()));
        txCategory = matchedCat ? matchedCat.name : cats[0].name;
      }
    } else {
      txCategory = action === 'deposit' ? existing.category || 'Savings Biasa' : 'Lainnya';
    }
  }

  const txTag =
    body.txTag !== undefined
      ? String(body.txTag || '').trim().replace(/^#+/, '').slice(0, 40)
      : 'Saving';

  return { txType, txCategory, txSubCategory, txTag };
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

    // Mode edit riwayat mutasi saving tertentu
    if (body.editHistoryId) {
      const targetHistoryId = String(body.editHistoryId).trim();
      const currentHistory = Array.isArray(existing.history) ? existing.history : [];
      const idx = currentHistory.findIndex((h, i) => String(h.id || `${existing._id}-${i}`) === targetHistoryId);
      if (idx === -1) {
        return NextResponse.json({ error: 'Riwayat mutasi tidak ditemukan.' }, { status: 404 });
      }
      const oldEntry = currentHistory[idx];
      const nextAmount = Math.round(Number(body.amount) || 0);
      if (nextAmount <= 0 || !Number.isFinite(nextAmount)) {
        return NextResponse.json({ error: 'Nominal harus lebih dari 0.' }, { status: 400 });
      }
      const nextAction = body.action === 'withdraw' ? 'withdraw' : body.action === 'deposit' ? 'deposit' : oldEntry.action === 'withdraw' ? 'withdraw' : 'deposit';
      const nextDate = /^\d{4}-\d{2}-\d{2}$/.test(String(body.date || '').trim())
        ? String(body.date).trim()
        : oldEntry.date || getJakartaToday();
      const nextWallet = normalizeWallet(body.wallet || oldEntry.wallet);
      const nextNote = String(body.note ?? oldEntry.note ?? '').trim().slice(0, 100);

      const oldSigned = oldEntry.action === 'withdraw' ? -Math.round(Number(oldEntry.amount) || 0) : Math.round(Number(oldEntry.amount) || 0);
      const newSigned = nextAction === 'withdraw' ? -nextAmount : nextAmount;
      const nextBalance = Math.max(0, Math.round(Number(existing.currentAmount) || 0) - oldSigned + newSigned);

      const nextHistory = [...currentHistory];
      nextHistory[idx] = {
        ...oldEntry,
        id: oldEntry.id || targetHistoryId,
        action: nextAction,
        amount: nextAmount,
        wallet: nextWallet,
        date: nextDate,
        note: nextNote
      };

      await db.collection('goals').updateOne(
        { _id: existing._id },
        { $set: { currentAmount: nextBalance, history: nextHistory, updatedAt: now } }
      );
      const updated = await db.collection('goals').findOne({ _id: existing._id });
      return NextResponse.json({ ok: true, id, goal: serializeGoal(updated) });
    }

    // Mode hapus riwayat mutasi saving tertentu
    if (body.deleteHistoryId) {
      const targetHistoryId = String(body.deleteHistoryId).trim();
      const currentHistory = Array.isArray(existing.history) ? existing.history : [];
      const idx = currentHistory.findIndex((h, i) => String(h.id || `${existing._id}-${i}`) === targetHistoryId);
      if (idx === -1) {
        return NextResponse.json({ error: 'Riwayat mutasi tidak ditemukan.' }, { status: 404 });
      }
      const removed = currentHistory[idx];
      const removedSigned = removed.action === 'withdraw' ? -Math.round(Number(removed.amount) || 0) : Math.round(Number(removed.amount) || 0);
      const nextBalance = Math.max(0, Math.round(Number(existing.currentAmount) || 0) - removedSigned);
      const nextHistory = currentHistory.filter((_, i) => i !== idx);

      await db.collection('goals').updateOne(
        { _id: existing._id },
        { $set: { currentAmount: nextBalance, history: nextHistory, updatedAt: now } }
      );
      const updated = await db.collection('goals').findOne({ _id: existing._id });
      return NextResponse.json({ ok: true, id, goal: serializeGoal(updated) });
    }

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
        const { txType, txCategory, txSubCategory, txTag } = await resolveDefaultSavingTxMeta(
          db,
          'deposit',
          existing,
          body
        );
        const actor = await resolveActorAssignment(db, user, body);
        await db.collection('transactions').insertOne({
          date,
          month: date.slice(0, 7),
          type: txType,
          category: txCategory,
          subCategory: txSubCategory,
          amount: addAmount,
          note: `Setor saving: ${existing.title}${note ? ` - ${note}` : ''}`.slice(0, 140),
          tag: txTag,
          role: actor.role,
          wallet,
          toWallet: '',
          userId: actor.userId,
          createdBy: actor.createdBy,
          recordedBy: actor.recordedBy,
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
        const { txType, txCategory, txSubCategory, txTag } = await resolveDefaultSavingTxMeta(
          db,
          'withdraw',
          existing,
          body
        );
        const actor = await resolveActorAssignment(db, user, body);
        await db.collection('transactions').insertOne({
          date,
          month: date.slice(0, 7),
          type: txType,
          category: txCategory,
          subCategory: txSubCategory,
          amount: withdrawAmount,
          note: `Tarik saving: ${existing.title}${note ? ` - ${note}` : ''}`.slice(0, 140),
          tag: txTag,
          role: actor.role,
          wallet,
          toWallet: '',
          userId: actor.userId,
          createdBy: actor.createdBy,
          recordedBy: actor.recordedBy,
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

    const actor = await resolveActorAssignment(db, user, body, existing);
    const updateFields = {
      title,
      category,
      color,
      targetAmount,
      currentAmount,
      deadline,
      note,
      ownerRole: actor.role,
      userId: actor.userId,
      createdBy: actor.createdBy,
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
