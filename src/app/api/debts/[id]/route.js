import { NextResponse } from 'next/server';
import { ObjectId } from 'mongodb';
import { requireAuth } from '@/lib/auth';
import { normalizeWallet } from '@/lib/constants';
import { serializeDebt } from '@/lib/serializers';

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
      return NextResponse.json({ error: 'ID catatan tidak valid.' }, { status: 400 });
    }

    const existing = await db.collection('debts').findOne({ _id: new ObjectId(id) });
    if (!existing) {
      return NextResponse.json({ error: 'Catatan hutang/piutang tidak ditemukan.' }, { status: 404 });
    }

    const body = await request.json();
    const now = new Date().toISOString();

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

      // Opsional: langsung catat ke mutasi transaksi dompet
      if (body.recordTransaction) {
        const isPayable = existing.type !== 'receivable';
        await db.collection('transactions').insertOne({
          date: payDate,
          month: payDate.slice(0, 7),
          type: isPayable ? 'expense' : 'income',
          category: isPayable ? 'Tabungan & Cicilan' : 'Lainnya',
          subCategory: isPayable ? 'Cicilan' : '',
          amount: applied,
          note: `${isPayable ? 'Bayar hutang' : 'Terima piutang'}: ${existing.person} (${existing.title})${payNote ? ` - ${payNote}` : ''}`.slice(0, 140),
          tag: isPayable ? 'Hutang' : 'Piutang',
          role: user.role,
          wallet,
          toWallet: '',
          userId: user.id,
          createdBy: user.name,
          recurringId: '',
          createdAt: now
        });
      }

      const updated = await db.collection('debts').findOne({ _id: existing._id });
      return NextResponse.json({ ok: true, debt: serializeDebt(updated) });
    }

    // Mode edit metadata catatan
    const type = body.type === 'receivable' ? 'receivable' : 'payable';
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
    await db.collection('debts').updateOne(
      { _id: existing._id },
      {
        $set: {
          type,
          person,
          title,
          totalAmount,
          paidAmount,
          dueDate,
          status,
          note,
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
      return NextResponse.json({ error: 'Catatan tidak ditemukan.' }, { status: 404 });
    }
    return NextResponse.json({ ok: true, id });
  } catch (err) {
    return NextResponse.json(
      { error: err.message || 'Gagal menghapus catatan.' },
      { status: 500 }
    );
  }
}
