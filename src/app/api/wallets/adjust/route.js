import { NextResponse } from 'next/server';
import { requireAuth } from '@/lib/auth';
import { ADJUSTMENT_CATEGORY, normalizeWallet } from '@/lib/constants';
import { computeWalletBalances } from '@/lib/serializers';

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

    const [walletDocs, aggRows] = await Promise.all([
      db.collection('wallets').find({}).toArray(),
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

    const balances = computeWalletBalances(walletDocs, aggRows);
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

    const today = getJakartaToday();
    const now = new Date().toISOString();
    const type = diff > 0 ? 'income' : 'expense';
    const amount = Math.abs(diff);

    const doc = {
      date: today,
      month: today.slice(0, 7),
      type,
      category: ADJUSTMENT_CATEGORY,
      subCategory: '',
      amount,
      note: note || `Penyesuaian saldo ${walletName} (${currentBalance.toLocaleString('id-ID')} → ${targetBalance.toLocaleString('id-ID')})`,
      tag: 'Penyesuaian',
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
