import { NextResponse } from 'next/server';
import { requireAuth } from '@/lib/auth';
import { ADJUSTMENT_CATEGORY, normalizeWallet } from '@/lib/constants';
import { computeWalletBalances, serializeTransactionType } from '@/lib/serializers';

export const dynamic = 'force-dynamic';

function getJakartaToday() {
  const now = new Date();
  return new Date(now.getTime() + 7 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

/**
 * Penyesuaian Saldo Dompet (Balance Reconciliation):
 * Menghitung selisih antara saldo aktual saat ini dan saldo sebenarnya yang diinput user,
 * lalu mencatat transaksi penyesuaian otomatis agar saldo di aplikasi 100% cocok dengan fisik/bank.
 */
export async function POST(request) {
  try {
    const { db, user, errorResponse } = await requireAuth();
    if (errorResponse) return errorResponse;

    const body = await request.json();
    const walletName = normalizeWallet(body.wallet);
    const targetBalance = Math.round(Number(body.targetBalance));
    const note = String(body.note || '').trim().slice(0, 120);

    if (!walletName) {
      return NextResponse.json({ error: 'Dompet wajib dipilih.' }, { status: 400 });
    }
    if (!Number.isFinite(targetBalance)) {
      return NextResponse.json({ error: 'Nominal saldo sebenarnya tidak valid.' }, { status: 400 });
    }

    const [walletDocs, typeDocs, aggRows] = await Promise.all([
      db.collection('wallets').find({}).toArray(),
      db.collection('transaction_types').find({}).sort({ sortOrder: 1, name: 1 }).toArray(),
      db
        .collection('transactions')
        .aggregate([
          {
            $group: {
              _id: { type: '$type', wallet: '$wallet', toWallet: '$toWallet' },
              total: { $sum: '$amount' }
            }
          }
        ])
        .toArray()
    ]);

    const transactionTypes = typeDocs.map(serializeTransactionType);
    const balances = computeWalletBalances(walletDocs, aggRows, transactionTypes);
    const currentEntry = balances.find((b) => b.wallet === walletName);
    const currentBalance = currentEntry ? currentEntry.balance : 0;
    const diff = targetBalance - currentBalance;

    if (diff === 0) {
      return NextResponse.json({
        ok: true,
        adjusted: false,
        message: `Saldo "${walletName}" sudah sesuai (${targetBalance}).`
      });
    }

    const today = /^\d{4}-\d{2}-\d{2}$/.test(String(body.date || '').trim())
      ? String(body.date).trim()
      : getJakartaToday();
    const now = new Date().toISOString();
    const neededDir = diff > 0 ? 'in' : 'out';
    const activeDirTypes = transactionTypes.filter((t) => t.active !== false && t.direction === neededDir);

    const requestedType = String(body.txType || '').trim();
    let chosenType = requestedType ? activeDirTypes.find((t) => t.key === requestedType) : null;
    if (!chosenType) {
      if (neededDir === 'in') {
        chosenType = activeDirTypes.find((t) => t.key === 'income') || activeDirTypes[0];
      } else {
        // Default penyesuaian minus ke non-operasional agar tidak membengkokkan rata-rata belanja harian
        chosenType =
          activeDirTypes.find((t) => !t.includeInDailyAvg && !t.isSaving) ||
          activeDirTypes.find((t) => t.key === 'expense') ||
          activeDirTypes[0];
      }
    }

    const type = chosenType ? chosenType.key : neededDir === 'in' ? 'income' : 'expense';
    const category = String(body.category || '').trim().slice(0, 60) || ADJUSTMENT_CATEGORY;
    const subCategory = String(body.subCategory || '').trim().slice(0, 60);
    const tag =
      body.tag !== undefined
        ? String(body.tag || '').trim().replace(/^#+/, '').slice(0, 40)
        : 'Penyesuaian';
    const amount = Math.abs(diff);

    const doc = {
      date: today,
      month: today.slice(0, 7),
      type,
      category,
      subCategory,
      amount,
      note: note || `Penyesuaian saldo ${walletName} (${currentBalance.toLocaleString('id-ID')} → ${targetBalance.toLocaleString('id-ID')})`,
      tag,
      role: user.role,
      wallet: walletName,
      toWallet: '',
      userId: user.id,
      createdBy: user.name,
      recurringId: '',
      createdAt: now
    };

    const result = await db.collection('transactions').insertOne(doc);

    return NextResponse.json({
      ok: true,
      adjusted: true,
      transactionId: result.insertedId.toString(),
      previousBalance: currentBalance,
      newBalance: targetBalance,
      diff
    });
  } catch (err) {
    return NextResponse.json(
      { error: err.message || 'Gagal menyesuaikan saldo dompet.' },
      { status: 500 }
    );
  }
}
