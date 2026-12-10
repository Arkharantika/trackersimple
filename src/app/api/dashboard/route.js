import { NextResponse } from 'next/server';
import { requireAuth, serializeUser } from '@/lib/auth';
import {
  DEFAULT_BUDGET_PRESETS,
  DEFAULT_SAVING_PRESETS,
  QUICK_AMOUNTS,
  buildTypeMap,
  countDaysInclusive,
  getCycleDateRange,
  getCycleMonthForDate,
  normalizeCycleStartDay,
  normalizePresetAmounts,
  resolveTxTypeInfo,
  shiftDateDays,
  shiftMonth
} from '@/lib/constants';
import {
  computeWalletBalances,
  mapTransaction,
  serializeCategory,
  serializeDebt,
  serializeGoal,
  serializeMasterItem,
  serializeRecurring,
  serializeTransactionType,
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
      typeDocs,
      categoryDocs,
      walletDocs,
      walletAggRows,
      userDocs,
      distinctTags,
      masterItemDocs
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
                  type: { $ne: 'transfer' }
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
          { date: { $gte: trendStart, $lte: trendEnd }, type: { $ne: 'transfer' } },
          { projection: { date: 1, type: 1, amount: 1 } }
        )
        .toArray(),
      db.collection('budgets').findOne({ month }),
      db.collection('recurring').find({}).sort({ dayOfMonth: 1, createdAt: 1 }).toArray(),
      db.collection('goals').find({}).sort({ createdAt: -1 }).toArray(),
      db.collection('debts').find({}).sort({ status: 1, dueDate: 1, createdAt: -1 }).toArray(),
      db.collection('transaction_types').find({}).sort({ sortOrder: 1, name: 1 }).toArray(),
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
      db.collection('transactions').distinct('tag', { tag: { $nin: ['', null] } }),
      db.collection('master_items').find({}).sort({ group: 1, sortOrder: 1, name: 1 }).toArray()
    ]);

    const transactionTypes = typeDocs.map(serializeTransactionType);
    const typeMap = buildTypeMap(transactionTypes);

    const transactions = periodDocs.map((d) => mapTransaction(d, month));
    const monthTransactions = rangeMode === 'month' ? transactions : (cycleDocs || []).map((d) => mapTransaction(d, month));
    const feedTransactions = feedDocs.map((d) => mapTransaction(d, month));

    const trendMap = {};
    sixMonths.forEach((m) => {
      trendMap[m] = { month: m, income: 0, expense: 0, operationalExpense: 0, bills: 0, savings: 0, balance: 0 };
    });
    trendDocs.forEach((doc) => {
      const info = resolveTxTypeInfo(doc.type, typeMap);
      if (info.isTransfer) return;
      const cycleM = getCycleMonthForDate(doc.date, cycleStartDay);
      if (!trendMap[cycleM]) return;
      const val = Math.round(Number(doc.amount) || 0);
      if (info.direction === 'in') {
        trendMap[cycleM].income += val;
      } else if (info.isSaving) {
        trendMap[cycleM].savings += val;
      } else if (info.includeInDailyAvg) {
        trendMap[cycleM].operationalExpense += val;
        trendMap[cycleM].expense += val;
      } else {
        trendMap[cycleM].bills += val;
        trendMap[cycleM].expense += val;
      }
    });

    const trend = sixMonths.map((m) => {
      const item = trendMap[m];
      item.balance = item.income - (item.operationalExpense + item.bills + item.savings);
      return item;
    });

    let prevSummary = { income: 0, expense: 0, operationalExpense: 0, bills: 0, savings: 0, balance: 0 };
    if (rangeMode === 'month') {
      prevSummary = trendMap[prevMonth] || prevSummary;
    } else if (rangeMode === 'custom' && Array.isArray(prevCustomAgg)) {
      let inc = 0;
      let opExp = 0;
      let bills = 0;
      let savings = 0;
      prevCustomAgg.forEach((row) => {
        const info = resolveTxTypeInfo(row._id, typeMap);
        if (info.isTransfer) return;
        const val = Math.round(Number(row.total) || 0);
        if (info.direction === 'in') inc += val;
        else if (info.isSaving) savings += val;
        else if (info.includeInDailyAvg) opExp += val;
        else bills += val;
      });
      prevSummary = {
        income: inc,
        expense: opExp + bills,
        operationalExpense: opExp,
        bills,
        savings,
        balance: inc - (opExp + bills + savings)
      };
    }

    const categoryLimits = {};
    if (budgetDoc && budgetDoc.categoryLimits && typeof budgetDoc.categoryLimits === 'object') {
      Object.entries(budgetDoc.categoryLimits).forEach(([k, v]) => {
        const num = Math.round(Number(v) || 0);
        if (num > 0) categoryLimits[k] = num;
      });
    }

    const recurring = recurringDocs.map(serializeRecurring);
    const goals = goalDocs.map(serializeGoal);
    const debts = debtDocs.map(serializeDebt);
    const categories = categoryDocs.map(serializeCategory);
    const wallets = walletDocs.map(serializeWallet);
    const walletBalances = computeWalletBalances(walletDocs, walletAggRows, transactionTypes);
    const users = userDocs.map(serializeUser);
    const masterItems = masterItemDocs.map(serializeMasterItem);

    const tagSet = new Map();
    masterItems
      .filter((item) => item.group === 'tag' && item.active !== false)
      .forEach((item) => {
        const clean = String(item.name || '').trim();
        if (clean) tagSet.set(clean.toLowerCase(), clean);
      });
    (Array.isArray(distinctTags) ? distinctTags : []).forEach((t) => {
      const clean = String(t || '').trim();
      if (clean && !tagSet.has(clean.toLowerCase())) tagSet.set(clean.toLowerCase(), clean);
    });
    recurring.forEach((r) => {
      const clean = String(r.tag || '').trim();
      if (clean && !tagSet.has(clean.toLowerCase())) tagSet.set(clean.toLowerCase(), clean);
    });
    const availableTags = Array.from(tagSet.values()).sort((a, b) => a.localeCompare(b));

    const presets = {
      quickAmounts: normalizePresetAmounts(settingsDoc?.quickAmounts, QUICK_AMOUNTS),
      savingPresets: normalizePresetAmounts(settingsDoc?.savingPresets, DEFAULT_SAVING_PRESETS),
      budgetPresets: normalizePresetAmounts(settingsDoc?.budgetPresets, DEFAULT_BUDGET_PRESETS)
    };

    return NextResponse.json({
      currentUser,
      users,
      transactionTypes,
      categories,
      wallets,
      walletBalances,
      masterItems,
      presets,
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
