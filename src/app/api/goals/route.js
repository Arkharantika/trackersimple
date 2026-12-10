import { NextResponse } from 'next/server';
import { requireAuth, resolveActorAssignment } from '@/lib/auth';
import { SAVING_CATEGORIES } from '@/lib/constants';
import { serializeGoal } from '@/lib/serializers';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const { db, errorResponse } = await requireAuth();
    if (errorResponse) return errorResponse;

    const docs = await db.collection('goals').find({}).sort({ createdAt: -1 }).toArray();
    return NextResponse.json({
      goals: docs.map(serializeGoal)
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
    const category = String(body.category || '').trim().slice(0, 50) || SAVING_CATEGORIES[0];
    const color = /^#[0-9a-fA-F]{6}$/.test(String(body.color || '').trim())
      ? String(body.color).trim()
      : '#2E7D5B';
    const targetAmount = Math.round(Number(body.targetAmount) || 0);
    const currentAmount = Math.max(0, Math.round(Number(body.currentAmount) || 0));
    const deadline = /^\d{4}-\d{2}-\d{2}$/.test(String(body.deadline || '').trim())
      ? String(body.deadline).trim()
      : '';
    const note = String(body.note || '').trim().slice(0, 120);

    if (!title) {
      return NextResponse.json({ error: 'Nama kantong tabungan wajib diisi.' }, { status: 400 });
    }
    if (targetAmount <= 0 || !Number.isFinite(targetAmount)) {
      return NextResponse.json({ error: 'Nominal target harus lebih dari 0.' }, { status: 400 });
    }

    const now = new Date().toISOString();
    const actor = await resolveActorAssignment(db, user, body);
    const doc = {
      title,
      category,
      color,
      targetAmount,
      currentAmount,
      deadline,
      ownerRole: actor.role,
      userId: actor.userId,
      createdBy: actor.createdBy,
      recordedBy: actor.recordedBy,
      note,
      history: [],
      createdAt: now,
      updatedAt: now
    };

    const result = await db.collection('goals').insertOne(doc);
    return NextResponse.json(
      { goal: serializeGoal({ _id: result.insertedId, ...doc }) },
      { status: 201 }
    );
  } catch (err) {
    return NextResponse.json(
      { error: err.message || 'Gagal menyimpan target tabungan.' },
      { status: 500 }
    );
  }
}
