import { NextResponse } from 'next/server';
import { getDb } from '@/lib/mongodb';

export const dynamic = 'force-dynamic';

function getCurrentMonth() {
  const now = new Date();
  const jakarta = new Date(now.getTime() + 7 * 60 * 60 * 1000);
  return jakarta.toISOString().slice(0, 7);
}

function normalizeMonth(value) {
  const str = String(value || '').trim();
  return /^\d{4}-\d{2}$/.test(str) ? str : getCurrentMonth();
}

export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const month = normalizeMonth(searchParams.get('month'));

    const db = await getDb();
    const [txDocs, budgetDoc] = await Promise.all([
      db
        .collection('transactions')
        .find({ month })
        .sort({ date: -1, createdAt: -1 })
        .toArray(),
      db.collection('budgets').findOne({ month })
    ]);

    const transactions = txDocs.map((doc) => ({
      id: doc._id.toString(),
      date: doc.date,
      month: doc.month,
      type: doc.type === 'income' ? 'income' : 'expense',
      category: doc.category || 'Lainnya',
      amount: Math.round(Number(doc.amount) || 0),
      note: doc.note || '',
      createdBy: doc.createdBy || '',
      createdAt: doc.createdAt || ''
    }));

    return NextResponse.json({
      month,
      transactions,
      budgetLimit: budgetDoc ? Math.round(Number(budgetDoc.limit) || 0) : 0
    });
  } catch (err) {
    return NextResponse.json(
      { error: err.message || 'Gagal mengambil data dari MongoDB.' },
      { status: 500 }
    );
  }
}

export async function POST(request) {
  try {
    const body = await request.json();
    const type = body.type === 'income' ? 'income' : 'expense';
    const amount = Math.round(Number(body.amount) || 0);
    const category = String(body.category || '').trim() || 'Lainnya';
    const date = String(body.date || '').trim();
    const note = String(body.note || '').trim().slice(0, 120);
    const createdBy = String(body.createdBy || '').trim().slice(0, 30);

    if (amount <= 0 || !Number.isFinite(amount)) {
      return NextResponse.json({ error: 'Nominal harus lebih dari 0.' }, { status: 400 });
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      return NextResponse.json({ error: 'Format tanggal tidak valid.' }, { status: 400 });
    }

    const doc = {
      date,
      month: date.slice(0, 7),
      type,
      category,
      amount,
      note,
      createdBy,
      createdAt: new Date().toISOString()
    };

    const db = await getDb();
    const result = await db.collection('transactions').insertOne(doc);

    return NextResponse.json(
      { id: result.insertedId.toString(), ...doc },
      { status: 201 }
    );
  } catch (err) {
    return NextResponse.json(
      { error: err.message || 'Gagal menyimpan transaksi.' },
      { status: 500 }
    );
  }
}
