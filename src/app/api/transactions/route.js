import { NextResponse } from 'next/server';
import { requireAuth, resolveActorAssignment } from '@/lib/auth';
import { TRANSFER_CATEGORY, normalizeWallet } from '@/lib/constants';
import { mapTransaction } from '@/lib/serializers';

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

function escapeRegex(str) {
  return String(str || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export async function GET(request) {
  try {
    const { db, errorResponse } = await requireAuth();
    if (errorResponse) return errorResponse;

    const { searchParams } = new URL(request.url);
    const scope = String(searchParams.get('scope') || '').trim();

    if (scope === 'all' || scope === 'period') {
      const limit = Math.min(200, Math.max(10, Number(searchParams.get('limit')) || 80));
      const skip = Math.max(0, Number(searchParams.get('skip')) || 0);
      const search = String(searchParams.get('search') || '').trim();
      const type = String(searchParams.get('type') || '').trim();
      const role = String(searchParams.get('role') || '').trim();
      const wallet = String(searchParams.get('wallet') || '').trim();
      const category = String(searchParams.get('category') || '').trim();
      const subCategory = String(searchParams.get('subCategory') || '').trim();
      const tag = String(searchParams.get('tag') || '').trim();
      const startDate = String(searchParams.get('startDate') || '').trim();
      const endDate = String(searchParams.get('endDate') || '').trim();

      const andClauses = [];

      if (scope === 'period' && /^\d{4}-\d{2}-\d{2}$/.test(startDate) && /^\d{4}-\d{2}-\d{2}$/.test(endDate)) {
        andClauses.push({ date: { $gte: startDate, $lte: endDate } });
      }
      if (type && type !== 'all') {
        andClauses.push({ type });
      }
      if (role && role !== 'all') {
        andClauses.push({ role: { $regex: `^${escapeRegex(role)}$`, $options: 'i' } });
      }
      if (wallet && wallet !== 'all') {
        andClauses.push({ $or: [{ wallet }, { toWallet: wallet }] });
      }
      if (category && category !== 'all') {
        andClauses.push({ category });
      }
      if (subCategory && subCategory !== 'all') {
        andClauses.push({ subCategory });
      }
      if (tag && tag !== 'all') {
        andClauses.push({ tag: { $regex: `^${escapeRegex(tag)}$`, $options: 'i' } });
      }
      if (search) {
        const rx = new RegExp(escapeRegex(search), 'i');
        andClauses.push({
          $or: [
            { note: rx },
            { category: rx },
            { subCategory: rx },
            { tag: rx },
            { wallet: rx },
            { toWallet: rx },
            { role: rx },
            { createdBy: rx },
            { date: rx }
          ]
        });
      }

      const query = andClauses.length > 0 ? { $and: andClauses } : {};

      const [docs, total] = await Promise.all([
        db
          .collection('transactions')
          .find(query)
          .sort({ date: -1, createdAt: -1 })
          .skip(skip)
          .limit(limit)
          .toArray(),
        db.collection('transactions').countDocuments(query)
      ]);

      const transactions = docs.map((d) => mapTransaction(d));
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
      transactions: txDocs.map((d) => mapTransaction(d, month)),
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
    const { db, user, errorResponse } = await requireAuth();
    if (errorResponse) return errorResponse;

    const body = await request.json();
    const rawType = String(body.type || 'expense').trim();
    let type = 'expense';
    if (rawType === 'transfer') {
      type = 'transfer';
    } else {
      const typeDoc = await db.collection('transaction_types').findOne({ key: rawType });
      type = typeDoc ? typeDoc.key : rawType === 'income' ? 'income' : 'expense';
    }
    const amount = Math.round(Number(body.amount) || 0);
    const category =
      type === 'transfer'
        ? TRANSFER_CATEGORY
        : String(body.category || '').trim().slice(0, 60) || 'Lainnya';
    const subCategory =
      type === 'transfer' ? '' : String(body.subCategory || '').trim().slice(0, 60);
    const date = String(body.date || '').trim();
    const note = String(body.note || '').trim().slice(0, 140);
    const tag = String(body.tag || '').trim().replace(/^#+/, '').slice(0, 40);
    const wallet = normalizeWallet(body.wallet);
    const toWallet = type === 'transfer' ? normalizeWallet(body.toWallet) : '';
    const recurringId = String(body.recurringId || '').trim().slice(0, 50);

    if (amount <= 0 || !Number.isFinite(amount)) {
      return NextResponse.json({ error: 'Nominal harus lebih dari 0.' }, { status: 400 });
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      return NextResponse.json({ error: 'Format tanggal tidak valid.' }, { status: 400 });
    }
    if (type === 'transfer') {
      if (!toWallet) {
        return NextResponse.json({ error: 'Pilih dompet tujuan untuk transfer.' }, { status: 400 });
      }
      if (toWallet === wallet) {
        return NextResponse.json(
          { error: 'Dompet asal dan dompet tujuan tidak boleh sama.' },
          { status: 400 }
        );
      }
    }

    // User biasa otomatis terkunci ke akun sendiri; Admin dapat memilih atas nama user / role tertentu
    const actor = await resolveActorAssignment(db, user, body);

    const doc = {
      date,
      month: date.slice(0, 7),
      type,
      category,
      subCategory,
      amount,
      note,
      tag,
      role: actor.role,
      wallet,
      toWallet,
      userId: actor.userId,
      createdBy: actor.createdBy,
      recordedBy: actor.recordedBy,
      recurringId,
      createdAt: new Date().toISOString()
    };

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
