import { NextResponse } from 'next/server';
import { getDb } from '@/lib/mongodb';
import { normalizeRole, normalizeWallet } from '@/lib/constants';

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
    const scope = String(searchParams.get('scope') || '').trim();
    const db = await getDb();

    const mapTx = (doc) => {
      const role = normalizeRole(doc.role || doc.createdBy, 'Suami');
      return {
        id: doc._id.toString(),
        date: doc.date || '',
        month: doc.month || (doc.date ? String(doc.date).slice(0, 7) : ''),
        type: doc.type === 'income' ? 'income' : 'expense',
        category: doc.category || 'Lainnya',
        amount: Math.round(Number(doc.amount) || 0),
        note: doc.note || '',
        role,
        wallet: normalizeWallet(doc.wallet),
        createdBy: doc.createdBy || role,
        recurringId: doc.recurringId || '',
        createdAt: doc.createdAt || ''
      };
    };

    if (scope === 'all') {
      const limit = Math.min(200, Math.max(10, Number(searchParams.get('limit')) || 80));
      const skip = Math.max(0, Number(searchParams.get('skip')) || 0);

      const [docs, total] = await Promise.all([
        db
          .collection('transactions')
          .find({})
          .sort({ date: -1, createdAt: -1 })
          .skip(skip)
          .limit(limit)
          .toArray(),
        db.collection('transactions').countDocuments({})
      ]);

      const transactions = docs.map(mapTx);
      return NextResponse.json({
        transactions,
        total,
        hasMore: skip + transactions.length < total
      });
    }

    const month = normalizeMonth(searchParams.get('month'));
    const [txDocs, budgetDoc] = await Promise.all([
      db
        .collection('transactions')
        .find({ month })
        .sort({ date: -1, createdAt: -1 })
        .toArray(),
      db.collection('budgets').findOne({ month })
    ]);

    return NextResponse.json({
      month,
      transactions: txDocs.map(mapTx),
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
    const note = String(body.note || '').trim().slice(0, 140);
    const role = normalizeRole(body.role || body.createdBy, 'Suami');
    const wallet = normalizeWallet(body.wallet);
    const createdBy = String(body.createdBy || role).trim().slice(0, 30) || role;
    const recurringId = String(body.recurringId || '').trim().slice(0, 50);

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
      role,
      wallet,
      createdBy,
      recurringId,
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
