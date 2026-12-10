import { NextResponse } from 'next/server';
import { requireAuth, resolveActorAssignment } from '@/lib/auth';
import { DEBT_CATEGORIES } from '@/lib/constants';
import { serializeDebt } from '@/lib/serializers';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const { db, errorResponse } = await requireAuth();
    if (errorResponse) return errorResponse;

    const docs = await db
      .collection('debts')
      .find({})
      .sort({ status: 1, dueDate: 1, createdAt: -1 })
      .toArray();

    return NextResponse.json({
      debts: docs.map(serializeDebt)
    });
  } catch (err) {
    return NextResponse.json(
      { error: err.message || 'Gagal memuat daftar hutang & piutang.' },
      { status: 500 }
    );
  }
}

export async function POST(request) {
  try {
    const { db, user, errorResponse } = await requireAuth();
    if (errorResponse) return errorResponse;

    const body = await request.json();
    const type = body.type === 'receivable' ? 'receivable' : 'payable';
    const category = String(body.category || '').trim().slice(0, 50) || DEBT_CATEGORIES[0];
    const person = String(body.person || '').trim().slice(0, 60);
    const title = String(body.title || '').trim().slice(0, 100);
    const totalAmount = Math.round(Number(body.totalAmount) || 0);
    const paidAmount = Math.max(0, Math.min(totalAmount, Math.round(Number(body.paidAmount) || 0)));
    const dueDate = /^\d{4}-\d{2}-\d{2}$/.test(String(body.dueDate || '').trim())
      ? String(body.dueDate).trim()
      : '';
    const note = String(body.note || '').trim().slice(0, 140);

    if (!person) {
      return NextResponse.json({ error: 'Nama pihak/orang wajib diisi.' }, { status: 400 });
    }
    if (!title) {
      return NextResponse.json({ error: 'Keterangan hutang/piutang wajib diisi.' }, { status: 400 });
    }
    if (totalAmount <= 0 || !Number.isFinite(totalAmount)) {
      return NextResponse.json({ error: 'Nominal harus lebih dari 0.' }, { status: 400 });
    }

    const now = new Date().toISOString();
    const actor = await resolveActorAssignment(db, user, body);
    const doc = {
      type,
      category,
      person,
      title,
      totalAmount,
      paidAmount,
      dueDate,
      status: paidAmount >= totalAmount ? 'paid' : 'open',
      note,
      role: actor.role,
      userId: actor.userId,
      createdBy: actor.createdBy,
      recordedBy: actor.recordedBy,
      payments: [],
      createdAt: now,
      updatedAt: now
    };

    const result = await db.collection('debts').insertOne(doc);
    return NextResponse.json(
      { debt: serializeDebt({ _id: result.insertedId, ...doc }) },
      { status: 201 }
    );
  } catch (err) {
    return NextResponse.json(
      { error: err.message || 'Gagal menyimpan catatan hutang/piutang.' },
      { status: 500 }
    );
  }
}
