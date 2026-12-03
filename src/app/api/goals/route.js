import { NextResponse } from 'next/server';
import { requireAuth } from '@/lib/auth';
import { normalizeRole } from '@/lib/constants';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const { db, errorResponse } = await requireAuth();
    if (errorResponse) return errorResponse;

    const docs = await db.collection('goals').find({}).sort({ createdAt: -1 }).toArray();
    return NextResponse.json({
      goals: docs.map((doc) => ({
        id: doc._id.toString(),
        title: doc.title || '',
        targetAmount: Math.round(Number(doc.targetAmount) || 0),
        currentAmount: Math.round(Number(doc.currentAmount) || 0),
        deadline: doc.deadline || '',
        ownerRole: normalizeRole(doc.ownerRole, 'Suami'),
        note: doc.note || ''
      }))
    });
  } catch (err) {
    return NextResponse.json(
      { error: err.message || 'Gagal memuat target tabungan.' },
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
    const targetAmount = Math.round(Number(body.targetAmount) || 0);
    const currentAmount = Math.max(0, Math.round(Number(body.currentAmount) || 0));
    const deadline = String(body.deadline || '').trim();
    const ownerRole = normalizeRole(body.ownerRole || user.role, user.role);
    const note = String(body.note || '').trim().slice(0, 120);

    if (!title) {
      return NextResponse.json({ error: 'Nama target tabungan wajib diisi.' }, { status: 400 });
    }
    if (targetAmount <= 0 || !Number.isFinite(targetAmount)) {
      return NextResponse.json({ error: 'Nominal target harus lebih dari 0.' }, { status: 400 });
    }

    const doc = {
      title,
      targetAmount,
      currentAmount,
      deadline,
      ownerRole,
      note,
      createdAt: new Date().toISOString()
    };

    const result = await db.collection('goals').insertOne(doc);
    return NextResponse.json({ id: result.insertedId.toString(), ...doc }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err.message || 'Gagal menyimpan target tabungan.' },
      { status: 500 }
    );
  }
}
