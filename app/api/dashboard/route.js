import { NextResponse } from 'next/server';
import { getDb } from '@/lib/mongodb';
import {
  countDaysInclusive,
  getMonthDateRange,
  normalizeRole,
  normalizeWallet,
  shiftDateDays,
  shiftMonth
} from '@/lib/constants';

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

function normalizeDate(value) {
  const str = String(value || '').trim();
  return /^\d{4}-\d{2}-\d{2}$/.test(str) ? str : '';
}

export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const month = normalizeMonth(searchParams.get('month'));
    const rawRangeMode = String(searchParams.get('rangeMode') || 'month').trim();
    const rangeMode = ['month', 'custom', 'all'].includes(rawRangeMode) ? rawRangeMode : 'month';

    let startDate = normalizeDate(searchParams.get('startDate'));
    let endDate = normalizeDate(searchParams.get('endDate'));

    if (rangeMode === 'custom') {
      if (!startDate || !endDate) {
        const fallback = getMonthDateRange(month);
        startDate = startDate || fallback.startDate;
        endDate = endDate || fallback.endDate;
      }
      if (startDate > endDate) {
        const tmp = startDate;
        startDate = endDate;
        endDate = tmp;
      }
    } else if (rangeMode === 'month') {
      const mr = getMonthDateRange(month);
      startDate = mr.startDate;
      endDate = mr.endDate;
    } else {
      startDate = '';
      endDate = '';
    }

    const prevMonth = shiftMonth(month, -1);
    const sixMonths = [];
    for (let i = 5; i >= 0; i--) {
      sixMonths.push(shiftMonth(month, -i));
    }

    // Query transaksi sesuai periode ringkasan yang dipilih
    let periodFilter = { month };
    if (rangeMode === 'all') {
      periodFilter = {};
    } else if (rangeMode === 'custom') {
      periodFilter = { date: { $gte: startDate, $lte: endDate } };
    }

    // Query pembanding periode sebelumnya (hanya jika custom; untuk mode 'month' diambil dari trendAgg)
    let prevCustomRange = null;
    if (rangeMode === 'custom') {
      const spanDays = countDaysInclusive(startDate, endDate);
      const prevEnd = shiftDateDays(startDate, -1);
      const prevStart = shiftDateDays(prevEnd, -(spanDays - 1));
      prevCustomRange = { startDate: prevStart, endDate: prevEnd };
    }

    const FEED_LIMIT = 80;
    const db = await getDb();
    const [
      periodDocs,
      monthDocs,
      prevCustomAgg,
      feedDocs,
      feedTotal,
      trendAgg,
      budgetDoc,
      recurringDocs,
      goalDocs
    ] = await Promise.all([
      db.collection('transactions').find(periodFilter).sort({ date: -1, createdAt: -1 }).toArray(),
      rangeMode === 'month'
        ? Promise.resolve(null)
        : db.collection('transactions').find({ month }).sort({ date: -1, createdAt: -1 }).toArray(),
      prevCustomRange
        ? db
            .collection('transactions')
            .aggregate([
              { $match: { date: { $gte: prevCustomRange.startDate, $lte: prevCustomRange.endDate } } },
              { $group: { _id: '$type', total: { $sum: '$amount' } } }
            ])
            .toArray()
        : Promise.resolve(null),
      db
        .collection('transactions')
        .find({})
        .sort({ date: -1, createdAt: -1 })
        .limit(FEED_LIMIT)
        .toArray(),
      db.collection('transactions').countDocuments({}),
      db
        .collection('transactions')
        .aggregate([
          { $match: { month: { $in: sixMonths } } },
          {
            $group: {
              _id: { month: '$month', type: '$type' },
              total: { $sum: '$amount' }
            }
          }
        ])
        .toArray(),
      db.collection('budgets').findOne({ month }),
      db.collection('recurring').find({}).sort({ dayOfMonth: 1, createdAt: 1 }).toArray(),
      db.collection('goals').find({}).sort({ createdAt: -1 }).toArray()
    ]);

    const mapTx = (doc) => {
      const role = normalizeRole(doc.role || doc.createdBy, 'Suami');
      return {
        id: doc._id.toString(),
        date: doc.date || '',
        month: doc.month || (doc.date ? String(doc.date).slice(0, 7) : month),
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

    const transactions = periodDocs.map(mapTx);
    const monthTransactions = rangeMode === 'month' ? transactions : (monthDocs || []).map(mapTx);
    const feedTransactions = feedDocs.map(mapTx);

    const trendMap = {};
    sixMonths.forEach((m) => {
      trendMap[m] = { month: m, income: 0, expense: 0, balance: 0 };
    });
    trendAgg.forEach((row) => {
      const m = row._id && row._id.month;
      const t = row._id && row._id.type;
      if (!trendMap[m]) return;
      const val = Math.round(Number(row.total) || 0);
      if (t === 'income') trendMap[m].income += val;
      else trendMap[m].expense += val;
    });

    const trend = sixMonths.map((m) => {
      const item = trendMap[m];
      item.balance = item.income - item.expense;
      return item;
    });

    let prevSummary = { income: 0, expense: 0, balance: 0 };
    if (rangeMode === 'month') {
      prevSummary = trendMap[prevMonth] || prevSummary;
    } else if (rangeMode === 'custom' && Array.isArray(prevCustomAgg)) {
      let inc = 0;
      let exp = 0;
      prevCustomAgg.forEach((row) => {
        const val = Math.round(Number(row.total) || 0);
        if (row._id === 'income') inc += val;
        else exp += val;
      });
      prevSummary = { income: inc, expense: exp, balance: inc - exp };
    }

    const categoryLimits = {};
    if (budgetDoc && budgetDoc.categoryLimits && typeof budgetDoc.categoryLimits === 'object') {
      Object.entries(budgetDoc.categoryLimits).forEach(([k, v]) => {
        const num = Math.round(Number(v) || 0);
        if (num > 0) categoryLimits[k] = num;
      });
    }

    const recurring = recurringDocs.map((doc) => ({
      id: doc._id.toString(),
      title: doc.title || '',
      type: doc.type === 'income' ? 'income' : 'expense',
      amount: Math.round(Number(doc.amount) || 0),
      category: doc.category || 'Tagihan & Utilitas',
      wallet: normalizeWallet(doc.wallet),
      role: normalizeRole(doc.role, 'Suami'),
      dayOfMonth: Math.min(28, Math.max(1, Number(doc.dayOfMonth) || 1))
    }));

    const goals = goalDocs.map((doc) => ({
      id: doc._id.toString(),
      title: doc.title || '',
      targetAmount: Math.round(Number(doc.targetAmount) || 0),
      currentAmount: Math.round(Number(doc.currentAmount) || 0),
      deadline: doc.deadline || '',
      ownerRole: normalizeRole(doc.ownerRole, 'Suami'),
      note: doc.note || ''
    }));

    return NextResponse.json({
      month,
      rangeMode,
      startDate,
      endDate,
      transactions,
      monthTransactions,
      feedTransactions,
      feedTotal,
      feedHasMore: feedTransactions.length < feedTotal,
      budgetLimit: budgetDoc ? Math.round(Number(budgetDoc.limit) || 0) : 0,
      categoryLimits,
      prevMonthSummary: prevSummary,
      trend,
      recurring,
      goals
    });
  } catch (err) {
    return NextResponse.json(
      { error: err.message || 'Gagal memuat dashboard dari MongoDB.' },
      { status: 500 }
    );
  }
}
