import { NextResponse } from 'next/server';
import { ObjectId } from 'mongodb';
import { requireAuth, resolveActorAssignment } from '@/lib/auth';
import { DEBT_CATEGORIES, normalizeWallet } from '@/lib/constants';
import { serializeDebt } from '@/lib/serializers';

export const dynamic = 'force-dynamic';

function getJakartaToday() {
  const now = new Date();
  return new Date(now.getTime() + 7 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

async function resolveDefaultDebtTxMeta(db, isPayable, body) {
  const types = await db.collection('transaction_types').find({ active: { $ne: false } }).sort({ sortOrder: 1 }).toArray();
  const requestedType = String(body.txType || '').trim();
  let txTypeDoc = requestedType ? types.find((t) => t.key === requestedType) : null;

  if (!txTypeDoc) {
    if (isPayable) {
      txTypeDoc =
        types.find((t) => t.key === 'bills') ||
        types.find((t) => t.direction === 'out' && !t.includeInDailyAvg && !t.isSaving) ||
        types.find((t) => t.direction === 'out');
    } else {
      txTypeDoc = types.find((t) => t.direction === 'in') || types.find((t) => t.key === 'income');
    }
  }

  const txType = txTypeDoc ? txTypeDoc.key : isPayable ? 'bills' : 'income';
  let txCategory = String(body.txCategory || '').trim().slice(0, 60);
  const txSubCategory = String(body.txSubCategory || '').trim().slice(0, 60);

  if (!txCategory) {
    const cats = await db
      .collection('categories')
      .find({ type: txType, active: { $ne: false } })
      .sort({ sortOrder: 1, name: 1 })
      .toArray();
    if (cats.length > 0) {
      const preferred = isPayable
        ? cats.find((c) => /cicilan|hutang|kredit/i.test(String(c.name || ''))) || cats[0]
        : cats.find((c) => /lainnya|piutang/i.test(String(c.name || ''))) || cats[0];
      txCategory = preferred.name;
    } else {
      txCategory = isPayable ? 'Cicilan & Kredit' : 'Lainnya';
    }
  }

  const txTag =
    body.txTag !== undefined
      ? String(body.txTag || '').trim().replace(/^#+/, '').slice(0, 40)
      : isPayable
        ? 'Hutang'
        : 'Piutang';

  return { txType, txCategory, txSubCategory, txTag };
}

export async function PATCH(request, { params }) {
  try {
    const { db, user, errorResponse } = await requireAuth();
    if (errorResponse) return errorResponse;

    const { id } = await params;
    if (!ObjectId.isValid(id)) {
      return NextResponse.json({ error: 'ID catatan tidak valid.' }, { status: 400 });
    }

    const existing = await db.collection('debts').findOne({ _id: new ObjectId(id) });
    if (!existing) {
      return NextResponse.json({ error: 'Catatan hutang/piutang tidak ditemukan.' }, { status: 404 });
    }

    const body = await request.json();
    const now = new Date().toISOString();

    // Mode edit riwayat cicilan / pembayaran tertentu
    if (body.editPaymentId) {
      const targetPayId = String(body.editPaymentId).trim();
      const currentPayments = Array.isArray(existing.payments) ? existing.payments : [];
      const idx = currentPayments.findIndex((p, i) => String(p.id || `${existing._id}-p-${i}`) === targetPayId);
      if (idx === -1) {
        return NextResponse.json({ error: 'Riwayat pembayaran tidak ditemukan.' }, { status: 404 });
      }
      const oldEntry = currentPayments[idx];
      const nextAmount = Math.round(Number(body.amount) || 0);
      if (nextAmount <= 0 || !Number.isFinite(nextAmount)) {
        return NextResponse.json({ error: 'Nominal pembayaran harus lebih dari 0.' }, { status: 400 });
      }
      const nextDate = /^\d{4}-\d{2}-\d{2}$/.test(String(body.date || '').trim())
        ? String(body.date).trim()
        : oldEntry.date || getJakartaToday();
      const nextWallet = normalizeWallet(body.wallet || oldEntry.wallet);
      const nextNote = String(body.note ?? oldEntry.note ?? '').trim().slice(0, 100);

      const oldAmt = Math.round(Number(oldEntry.amount) || 0);
      const totalAmt = Math.round(Number(existing.totalAmount) || 0);
      const nextPaid = Math.max(0, Math.min(totalAmt, Math.round(Number(existing.paidAmount) || 0) - oldAmt + nextAmount));
      const nextStatus = totalAmt > 0 && nextPaid >= totalAmt ? 'paid' : 'open';

      const nextPayments = [...currentPayments];
      nextPayments[idx] = {
        ...oldEntry,
        id: oldEntry.id || targetPayId,
        date: nextDate,
        amount: nextAmount,
        wallet: nextWallet,
        note: nextNote
      };

      await db.collection('debts').updateOne(
        { _id: existing._id },
        { $set: { paidAmount: nextPaid, status: nextStatus, payments: nextPayments, updatedAt: now } }
      );
      const updated = await db.collection('debts').findOne({ _id: existing._id });
      return NextResponse.json({ ok: true, debt: serializeDebt(updated) });
    }

    // Mode hapus riwayat cicilan / pembayaran tertentu
    if (body.deletePaymentId) {
      const targetPayId = String(body.deletePaymentId).trim();
      const currentPayments = Array.isArray(existing.payments) ? existing.payments : [];
      const idx = currentPayments.findIndex((p, i) => String(p.id || `${existing._id}-p-${i}`) === targetPayId);
      if (idx === -1) {
        return NextResponse.json({ error: 'Riwayat pembayaran tidak ditemukan.' }, { status: 404 });
      }
      const removed = currentPayments[idx];
      const removedAmt = Math.round(Number(removed.amount) || 0);
      const totalAmt = Math.round(Number(existing.totalAmount) || 0);
      const nextPaid = Math.max(0, Math.round(Number(existing.paidAmount) || 0) - removedAmt);
      const nextStatus = totalAmt > 0 && nextPaid >= totalAmt ? 'paid' : 'open';
      const nextPayments = currentPayments.filter((_, i) => i !== idx);

      await db.collection('debts').updateOne(
        { _id: existing._id },
        { $set: { paidAmount: nextPaid, status: nextStatus, payments: nextPayments, updatedAt: now } }
      );
      const updated = await db.collection('debts').findOne({ _id: existing._id });
      return NextResponse.json({ ok: true, debt: serializeDebt(updated) });
    }

    // Mode catat cicilan / pelunasan
    if (body.paymentAmount !== undefined) {
      const paymentAmount = Math.round(Number(body.paymentAmount) || 0);
      if (paymentAmount <= 0 || !Number.isFinite(paymentAmount)) {
        return NextResponse.json({ error: 'Nominal pembayaran harus lebih dari 0.' }, { status: 400 });
      }
      const remaining = Math.max(0, Math.round(Number(existing.totalAmount) || 0) - Math.round(Number(existing.paidAmount) || 0));
      if (remaining <= 0) {
        return NextResponse.json({ error: 'Catatan ini sudah lunas.' }, { status: 400 });
      }
      const applied = Math.min(paymentAmount, remaining);
      const nextPaid = Math.round(Number(existing.paidAmount) || 0) + applied;
      const nextStatus = nextPaid >= Math.round(Number(existing.totalAmount) || 0) ? 'paid' : 'open';
      const payDate = /^\d{4}-\d{2}-\d{2}$/.test(String(body.date || '').trim())
        ? String(body.date).trim()
        : getJakartaToday();
      const wallet = normalizeWallet(body.wallet);
      const payNote = String(body.note || '').trim().slice(0, 100);

      const paymentEntry = {
        id: new ObjectId().toString(),
        date: payDate,
        amount: applied,
        wallet,
        note: payNote,
        recordedBy: user.name
      };

      await db.collection('debts').updateOne(
        { _id: existing._id },
        {
          $set: {
            paidAmount: nextPaid,
            status: nextStatus,
            updatedAt: now
          },
          $push: { payments: paymentEntry }
        }
      );

      // Opsional: langsung catat ke mutasi transaksi dompet (sesuai Jenis/Kategori/Sub-Kategori/Tag pilihan user)
      if (body.recordTransaction) {
        const isPayable = existing.type !== 'receivable';
        const { txType, txCategory, txSubCategory, txTag } = await resolveDefaultDebtTxMeta(db, isPayable, body);
        const actor = await resolveActorAssignment(db, user, body);
        await db.collection('transactions').insertOne({
          date: payDate,
          month: payDate.slice(0, 7),
          type: txType,
          category: txCategory,
          subCategory: txSubCategory,
          amount: applied,
          note: `${isPayable ? 'Bayar hutang' : 'Terima piutang'}: ${existing.person} (${existing.title})${payNote ? ` - ${payNote}` : ''}`.slice(0, 140),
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

      const updated = await db.collection('debts').findOne({ _id: existing._id });
      return NextResponse.json({ ok: true, debt: serializeDebt(updated) });
    }

    // Mode edit metadata catatan
    const type = body.type === 'receivable' ? 'receivable' : 'payable';
    const category = String(body.category || existing.category || '').trim().slice(0, 50) || DEBT_CATEGORIES[0];
    const person = String(body.person || '').trim().slice(0, 60);
    const title = String(body.title || '').trim().slice(0, 100);
    const totalAmount = Math.round(Number(body.totalAmount) || 0);
    const paidAmount = Math.max(0, Math.min(totalAmount, Math.round(Number(body.paidAmount ?? existing.paidAmount) || 0)));
    const dueDate = /^\d{4}-\d{2}-\d{2}$/.test(String(body.dueDate || '').trim())
      ? String(body.dueDate).trim()
      : '';
    const note = String(body.note || '').trim().slice(0, 140);

    if (!person || !title || totalAmount <= 0) {
      return NextResponse.json({ error: 'Nama pihak, keterangan, dan nominal wajib valid.' }, { status: 400 });
    }

    const status = paidAmount >= totalAmount ? 'paid' : 'open';
    const actor = await resolveActorAssignment(db, user, body, existing);
    await db.collection('debts').updateOne(
      { _id: existing._id },
      {
        $set: {
          type,
          category,
          person,
          title,
          totalAmount,
          paidAmount,
          dueDate,
          status,
          note,
          role: actor.role,
          userId: actor.userId,
          createdBy: actor.createdBy,
          updatedAt: now
        }
      }
    );

    const updated = await db.collection('debts').findOne({ _id: existing._id });
    return NextResponse.json({ ok: true, debt: serializeDebt(updated) });
  } catch (err) {
    return NextResponse.json(
      { error: err.message || 'Gagal memperbarui catatan hutang/piutang.' },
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
      return NextResponse.json({ error: 'ID catatan tidak valid.' }, { status: 400 });
    }

    const result = await db.collection('debts').deleteOne({ _id: new ObjectId(id) });
    if (result.deletedCount === 0) {
      return NextResponse.json({ error: 'Catatan hutang/piutang tidak ditemukan.' }, { status: 404 });
    }
    return NextResponse.json({ ok: true, id });
  } catch (err) {
    return NextResponse.json(
      { error: err.message || 'Gagal menghapus catatan hutang/piutang.' },
      { status: 500 }
    );
  }
}
