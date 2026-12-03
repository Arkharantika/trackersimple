import { NextResponse } from 'next/server';
import { requireAuth, serializeUser } from '@/lib/auth';
import {
  countDaysInclusive,
  getCycleDateRange,
  getCycleMonthForDate,
  normalizeCycleStartDay,
  normalizeRole,
  normalizeWallet,
  shiftDateDays,
  shiftMonth
} from '@/lib/constants';
import {
  computeWalletBalances,
  mapTransaction,
  serializeCategory,
  serializeDebt,
  serializeGoal,
  serializeWallet
} from '@/lib/serializers';

export const dynamic = 'force-dynamic';

function getJakartaToday() {
  const now = new Date();
  const jakarta = new Date(now.getTime() + 7 * 60 * 60 * 1000);
  return jakarta.toISOString().slice(0, 10);
}

function normalizeMonth(value) {
  const str = String(value || '').trim();
  return /^\d{4}-\d{2}$/.test(str) ? str : '';
}

function normalizeDate(value) {
  const str = String(value || '').trim();
  return /^\d{4}-\d{2}-\d{2}$/.test(str) ? str : '';
}

export async function GET(request) {
  try {
    const { db, user: currentUser, errorResponse } = await requireAuth();
    if (errorResponse) return errorResponse;

    const { searchParams } = new URL(request.url);

    const settingsDoc = await db.collection('settings').findOne({ key: 'app_settings' });
    const cycleStartDay = normalizeCycleStartDay(settingsDoc ? settingsDoc.cycleStartDay : 1);

    const rawMonth = normalizeMonth(searchParams.get('month'));
    const month = rawMonth || getCycleMonthForDate(getJakartaToday(), cycleStartDay);
    const cycleRange = getCycleDateRange(month, cycleStartDay);

    const rawRangeMode = String(searchParams.get('rangeMode') || 'month').trim();
    const rangeMode = ['month', 'custom', 'all'].includes(rawRangeMode) ? rawRangeMode : 'month';

    let startDate = normalizeDate(searchParams.get('startDate'));
    let endDate = normalizeDate(searchParams.get('endDate'));

    if (rangeMode === 'custom') {
      if (!startDate || !endDate) {
        startDate = startDate || cycleRange.startDate;
        endDate = endDate || cycleRange.endDate;
      }
      if (startDate > endDate) {
        const tmp = startDate;
        startDate = endDate;
        endDate = tmp;
      }
    } else if (rangeMode === 'month') {
      startDate = cycleRange.startDate;
      endDate = cycleRange.endDate;
    } else {
      startDate = '';
      endDate = '';
    }

    const prevMonth = shiftMonth(month, -1);
    const sixMonths = [];
    for (let i = 5; i >= 0; i--) {
      sixMonths.push(shiftMonth(month, -i));
    }
    const trendStart = getCycleDateRange(sixMonths[0], cycleStartDay).startDate;
    const trendEnd = getCycleDateRange(sixMonths[sixMonths.length - 1], cycleStartDay).endDate;

    let periodFilter = { date: { $gte: cycleRange.startDate, $lte: cycleRange.endDate } };
    if (rangeMode === 'all') {
      periodFilter = {};
    } else if (rangeMode === 'custom') {
      periodFilter = { date: { $gte: startDate, $lte: endDate } };
    }

    let prevCustomRange = null;
    if (rangeMode === 'custom') {
      const spanDays = countDaysInclusive(startDate, endDate);
      const prevEnd = shiftDateDays(startDate, -1);
      const prevStart = shiftDateDays(prevEnd, -(spanDays - 1));
      prevCustomRange = { startDate: prevStart, endDate: prevEnd };
    }

    const FEED_LIMIT = 80;
    const [
      periodDocs,
      cycleDocs,
      prevCustomAgg,
      feedDocs,
      feedTotal,
      trendDocs,
      budgetDoc,
      recurringDocs,
      goalDocs,
      debtDocs,
      categoryDocs,
      walletDocs,
      walletAggRows,
      userDocs,
      distinctTags
    ] = await Promise.all([
      db.collection('transactions').find(periodFilter).sort({ date: -1, createdAt: -1 }).toArray(),
      rangeMode === 'month'
        ? Promise.resolve(null)
        : db
            .collection('transactions')
            .find({ date: { $gte: cycleRange.startDate, $lte: cycleRange.endDate } })
            .sort({ date: -1, createdAt: -1 })
            .toArray(),
      prevCustomRange
        ? db
            .collection('transactions')
            .aggregate([
              {
                $match: {
                  date: { $gte: prevCustomRange.startDate, $lte: prevCustomRange.endDate },
                  type: { $in: ['income', 'expense'] }
                }
              },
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
        .find(
          { date: { $gte: trendStart, $lte: trendEnd }, type: { $in: ['income', 'expense'] } },
          { projection: { date: 1, type: 1, amount: 1 } }
        )
        .toArray(),
      db.collection('budgets').findOne({ month }),
      db.collection('recurring').find({}).sort({ dayOfMonth: 1, createdAt: 1 }).toArray(),
      db.collection('goals').find({}).sort({ createdAt: -1 }).toArray(),
      db.collection('debts').find({}).sort({ status: 1, dueDate: 1, createdAt: -1 }).toArray(),
      db.collection('categories').find({}).sort({ type: 1, sortOrder: 1, name: 1 }).toArray(),
      db.collection('wallets').find({}).sort({ sortOrder: 1, name: 1 }).toArray(),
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
        .toArray(),
      db.collection('users').find({}).sort({ isAdmin: -1, createdAt: 1 }).toArray(),
      db.collection('transactions').distinct('tag', { tag: { $nin: ['', null] } })
    ]);

    const transactions = periodDocs.map((d) => mapTransaction(d, month));
    const monthTransactions = rangeMode === 'month' ? transactions : (cycleDocs || []).map((d) => mapTransaction(d, month));
    const feedTransactions = feedDocs.map((d) => mapTransaction(d, month));

    const trendMap = {};
    sixMonths.forEach((m) => {
      trendMap[m] = { month: m, income: 0, expense: 0, balance: 0 };
    });
    trendDocs.forEach((doc) => {
      if (doc.type === 'transfer') return;
      const cycleM = getCycleMonthForDate(doc.date, cycleStartDay);
      if (!trendMap[cycleM]) return;
      const val = Math.round(Number(doc.amount) || 0);
      if (doc.type === 'income') trendMap[cycleM].income += val;
      else trendMap[cycleM].expense += val;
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
        else if (row._id === 'expense') exp += val;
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
      subCategory: String(doc.subCategory || ''),
      wallet: normalizeWallet(doc.wallet),
      role: normalizeRole(doc.role, 'Anggota'),
      dayOfMonth: Math.min(28, Math.max(1, Number(doc.dayOfMonth) || 1))
    }));

    const goals = goalDocs.map(serializeGoal);
    const debts = debtDocs.map(serializeDebt);
    const categories = categoryDocs.map(serializeCategory);
    const wallets = walletDocs.map(serializeWallet);
    const walletBalances = computeWalletBalances(walletDocs, walletAggRows);
    const users = userDocs.map(serializeUser);
    const availableTags = (Array.isArray(distinctTags) ? distinctTags : [])
      .map((t) => String(t || '').trim())
      .filter(Boolean)
      .sort((a, b) => a.localeCompare(b));

    return NextResponse.json({
      currentUser,
      users,
      categories,
      wallets,
      walletBalances,
      availableTags,
      month,
      cycleStartDay,
      cycleRange,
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
      goals,
      debts
    });
  } catch (err) {
    return NextResponse.json(
      { error: err.message || 'Gagal memuat dashboard dari MongoDB.' },
      { status: 500 }
    );
  }
}
