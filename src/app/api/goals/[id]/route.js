import { NextResponse } from 'next/server';
import { ObjectId } from 'mongodb';
import { requireAuth } from '@/lib/auth';
import { normalizeRole } from '@/lib/constants';

export const dynamic = 'force-dynamic';

export async function PATCH(request, { params }) {
  try {
    const { db, user, errorResponse } = await requireAuth();
    if (errorResponse) return errorResponse;

    const { id } = await params;
    if (!ObjectId.isValid(id)) {
      return NextResponse.json({ error: 'ID target tidak valid.' }, { status: 400 });
    }

    const body = await request.json();

    // Mode tambah nabung cepat (+addAmount)
    if (body.addAmount !== undefined) {
      const addAmount = Math.round(Number(body.addAmount) || 0);
      if (addAmount <= 0 || !Number.isFinite(addAmount)) {
        return NextResponse.json({ error: 'Nominal setor tabungan harus lebih dari 0.' }, { status: 400 });
      }
      const result = await db.collection('goals').updateOne(
        { _id: new ObjectId(id) },
        {
          $inc: { currentAmount: addAmount },
          $set: { updatedAt: new Date().toISOString() }
        }
      );
      if (result.matchedCount === 0) {
        return NextResponse.json({ error: 'Target tabungan tidak ditemukan.' }, { status: 404 });
      }
      return NextResponse.json({ ok: true, id, addAmount });
    }

    const title = String(body.title || '').trim().slice(0, 80);
    const targetAmount = Math.round(Number(body.targetAmount) || 0);
    const currentAmount = Math.max(0, Math.round(Number(body.currentAmount) || 0));
    const deadline = String(body.deadline || '').trim();
    const ownerRole = normalizeRole(body.ownerRole || user.role, user.role);
    const note = String(body.note || '').trim().slice(0, 120);

    if (!title || targetAmount <= 0) {
      return NextResponse.json({ error: 'Nama dan target tabungan wajib valid.' }, { status: 400 });
    }

    const updateFields = {
      title,
      targetAmount,
      currentAmount,
      deadline,
      ownerRole,
      note,
      updatedAt: new Date().toISOString()
    };

    const result = await db
      .collection('goals')
      .updateOne({ _id: new ObjectId(id) }, { $set: updateFields });

    if (result.matchedCount === 0) {
      return NextResponse.json({ error: 'Target tabungan tidak ditemukan.' }, { status: 404 });
    }

    return NextResponse.json({ ok: true, id, ...updateFields });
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
