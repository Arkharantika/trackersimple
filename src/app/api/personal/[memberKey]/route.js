import { NextResponse } from 'next/server';
import { requireAuth, serializeUser } from '@/lib/auth';
import {
  CAT_COLORS,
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
  buildMemberResolver,
  getDayOfWeek,
  getJakartaToday,
  normalizeDateParam,
  normalizeMonthParam
} from '@/lib/memberResolver';
import {
  mapTransaction,
  serializeCategory,
  serializeDebt,
  serializeGoal,
  serializeWallet
} from '@/lib/serializers';

export const dynamic = 'force-dynamic';

const WEEKDAY_LABELS = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
const WEEKDAY_ORDER = [1, 2, 3, 4, 5, 6, 0];

export async function GET(request, { params }) {
  try {
    const { db, errorResponse } = await requireAuth();
    if (errorResponse) return errorResponse;

    const rawMemberKey = String(params?.memberKey || '').trim();
    if (!rawMemberKey) {
      return NextResponse.json({ error: 'Parameter person tidak valid.' }, { status: 400 });
    }

    const { searchParams } = new URL(request.url);
    const settingsDoc = await db.collection('settings').findOne({ key: 'app_settings' });
    const cycleStartDay = normalizeCycleStartDay(settingsDoc ? settingsDoc.cycleStartDay : 1);

    const rawMonth = normalizeMonthParam(searchParams.get('month'));
    const month = rawMonth || getCycleMonthForDate(getJakartaToday(), cycleStartDay);
    const cycleRange = getCycleDateRange(month, cycleStartDay);

    const rawRangeMode = String(searchParams.get('rangeMode') || 'month').trim();
    const rangeMode = ['month', 'custom', 'all'].includes(rawRangeMode) ? rawRangeMode : 'month';

    let startDate = normalizeDateParam(searchParams.get('startDate'));
    let endDate = normalizeDateParam(searchParams.get('endDate'));

    if (rangeMode === 'custom') {
      if (!startDate || !endDate) {
        startDate = startDate || cycleRange.startDate;
        endDate = endDate || cycleRange.endDate;
      }
      if (startDate > endDate) [startDate, endDate] = [endDate, startDate];
    } else if (rangeMode === 'month') {
      startDate = cycleRange.startDate;
      endDate = cycleRange.endDate;
    } else {
      startDate = '';
      endDate = '';
    }

    const refMonth =
      rangeMode === 'custom' && endDate
        ? getCycleMonthForDate(endDate, cycleStartDay)
        : month;
    const sixMonths = [];
    for (let i = 5; i >= 0; i--) {
      sixMonths.push(shiftMonth(refMonth, -i));
    }
    const trendStart = getCycleDateRange(sixMonths[0], cycleStartDay).startDate;
    const trendEnd = getCycleDateRange(sixMonths[sixMonths.length - 1], cycleStartDay).endDate;

    let prevRange = null;
    if (rangeMode === 'month') {
      prevRange = getCycleDateRange(shiftMonth(month, -1), cycleStartDay);
    } else if (rangeMode === 'custom' && startDate && endDate) {
      const span = countDaysInclusive(startDate, endDate);
      const prevEnd = shiftDateDays(startDate, -1);
      const prevStart = shiftDateDays(prevEnd, -(span - 1));
      prevRange = { startDate: prevStart, endDate: prevEnd };
    }

    const periodFilter = rangeMode === 'all' ? {} : { date: { $gte: startDate, $lte: endDate } };

    const [
      periodDocs,
      prevDocs,
      trendDocs,
      allTxMetaDocs,
      userDocs,
      catDocs,
      walletDocs,
      goalDocs,
      debtDocs,
      recurringDocs
    ] = await Promise.all([
      db.collection('transactions').find(periodFilter).sort({ date: -1, createdAt: -1 }).toArray(),
      prevRange
        ? db
            .collection('transactions')
            .find({ date: { $gte: prevRange.startDate, $lte: prevRange.endDate } })
            .toArray()
        : Promise.resolve([]),
      db
        .collection('transactions')
        .find({ date: { $gte: trendStart, $lte: trendEnd } })
        .toArray(),
      db
        .collection('transactions')
        .find({}, { projection: { date: 1, role: 1, userId: 1, createdBy: 1, wallet: 1, type: 1, amount: 1 } })
        .toArray(),
      db.collection('users').find({}).sort({ isAdmin: -1, createdAt: 1 }).toArray(),
      db.collection('categories').find({}).sort({ type: 1, sortOrder: 1, name: 1 }).toArray(),
      db.collection('wallets').find({}).sort({ sortOrder: 1, name: 1 }).toArray(),
      db.collection('goals').find({}).sort({ createdAt: -1 }).toArray(),
      db.collection('debts').find({}).sort({ status: 1, dueDate: 1, createdAt: -1 }).toArray(),
      db.collection('recurring').find({}).sort({ dayOfMonth: 1, createdAt: 1 }).toArray()
    ]);

    const users = userDocs.map(serializeUser);
    const categories = catDocs.map(serializeCategory);
    const wallets = walletDocs.map(serializeWallet);
    const { resolveRecordMember, findMemberByParam, membersMap } = buildMemberResolver(users);

    // Ensure every historical role/member is indexed before looking up target
    allTxMetaDocs.forEach((doc) => {
      resolveRecordMember({
        userId: String(doc.userId || ''),
        role: doc.role || doc.createdBy || 'Anggota'
      });
    });
    goalDocs.forEach((doc) => {
      resolveRecordMember({ userId: doc.userId, ownerRole: doc.ownerRole, createdBy: doc.createdBy });
    });
    debtDocs.forEach((doc) => {
      resolveRecordMember({ userId: doc.userId, role: doc.role, createdBy: doc.createdBy });
    });
    recurringDocs.forEach((doc) => {
      resolveRecordMember({ role: doc.role });
    });

    const targetMember = findMemberByParam(rawMemberKey);
    if (!targetMember) {
      return NextResponse.json({ error: 'Data person/user tidak ditemukan.' }, { status: 404 });
    }

    // All-time stats strictly for targetMember
    let totalTxAllTime = 0;
    let totalIncomeAllTime = 0;
    let totalExpenseAllTime = 0;
    let firstTxDate = '';
    let lastTxDate = '';
    const allTimeWalletCounts = {};

    allTxMetaDocs.forEach((doc) => {
      const m = resolveRecordMember({
        userId: String(doc.userId || ''),
        role: doc.role || doc.createdBy || 'Anggota'
      });
      if (m.key !== targetMember.key) return;
      totalTxAllTime += 1;
      const amt = Math.round(Number(doc.amount) || 0);
      if (doc.type === 'income') totalIncomeAllTime += amt;
      else if (doc.type !== 'transfer') totalExpenseAllTime += amt;
      const d = String(doc.date || '');
      if (d) {
        if (!firstTxDate || d < firstTxDate) firstTxDate = d;
        if (!lastTxDate || d > lastTxDate) lastTxDate = d;
      }
      if (doc.wallet) {
        allTimeWalletCounts[doc.wallet] = (allTimeWalletCounts[doc.wallet] || 0) + 1;
      }
    });

    const favWalletEntry = Object.entries(allTimeWalletCounts).sort((a, b) => b[1] - a[1])[0];

    // Period transactions strictly for targetMember
    const personTxs = [];
    let familyPeriodExpense = 0;
    periodDocs.forEach((doc) => {
      const tx = mapTransaction(doc, month);
      if (tx.type === 'expense') familyPeriodExpense += tx.amount;
      const m = resolveRecordMember(tx);
      if (m.key === targetMember.key) {
        personTxs.push(tx);
      }
    });

    // Previous period summary for targetMember
    let prevIncome = 0;
    let prevExpense = 0;
    prevDocs.forEach((doc) => {
      const tx = mapTransaction(doc, month);
      const m = resolveRecordMember(tx);
      if (m.key !== targetMember.key) return;
      if (tx.type === 'income') prevIncome += tx.amount;
      else if (tx.type === 'expense') prevExpense += tx.amount;
    });

    // Compute period analytics for targetMember
    let income = 0;
    let expense = 0;
    let transfer = 0;
    let expenseCount = 0;
    let incomeCount = 0;
    let maxExpenseTx = null;

    const expenseCatMap = {};
    const incomeCatMap = {};
    const dailyMap = {};
    const weekdayTotals = [0, 0, 0, 0, 0, 0, 0];
    const weekdayDates = Array.from({ length: 7 }, () => new Set());
    const noteMap = {};
    const tagMap = {};
    const walletMap = {};

    const walletColorByName = Object.fromEntries(wallets.map((w) => [w.name, w.color]));
    const colorByCat = {};
    categories.forEach((c) => {
      colorByCat[`${c.type}:${c.name}`] = c.color;
    });

    personTxs.forEach((tx) => {
      if (tx.date && !dailyMap[tx.date]) {
        dailyMap[tx.date] = { date: tx.date, income: 0, expense: 0 };
      }

      if (!walletMap[tx.wallet]) {
        walletMap[tx.wallet] = {
          wallet: tx.wallet,
          color: walletColorByName[tx.wallet] || '#64748B',
          income: 0,
          expense: 0,
          transferOut: 0,
          count: 0
        };
      }
      walletMap[tx.wallet].count += 1;

      if (tx.tag) {
        const tk = tx.tag.toLowerCase();
        if (!tagMap[tk]) tagMap[tk] = { tag: tx.tag, expense: 0, income: 0, count: 0 };
        tagMap[tk].count += 1;
        if (tx.type === 'expense') tagMap[tk].expense += tx.amount;
        else if (tx.type === 'income') tagMap[tk].income += tx.amount;
      }

      if (tx.type === 'income') {
        income += tx.amount;
        incomeCount += 1;
        walletMap[tx.wallet].income += tx.amount;
        if (tx.date) dailyMap[tx.date].income += tx.amount;

        if (!incomeCatMap[tx.category]) incomeCatMap[tx.category] = { amount: 0, count: 0, subs: {} };
        incomeCatMap[tx.category].amount += tx.amount;
        incomeCatMap[tx.category].count += 1;
        const subKey = tx.subCategory || 'Tanpa Sub-Kategori';
        incomeCatMap[tx.category].subs[subKey] = (incomeCatMap[tx.category].subs[subKey] || 0) + tx.amount;
      } else if (tx.type === 'transfer') {
        transfer += tx.amount;
        walletMap[tx.wallet].transferOut += tx.amount;
      } else {
        expense += tx.amount;
        expenseCount += 1;
        walletMap[tx.wallet].expense += tx.amount;
        if (!maxExpenseTx || tx.amount > maxExpenseTx.amount) maxExpenseTx = tx;

        if (tx.date) {
          dailyMap[tx.date].expense += tx.amount;
          const dow = getDayOfWeek(tx.date);
          weekdayTotals[dow] += tx.amount;
          weekdayDates[dow].add(tx.date);
        }

        if (!expenseCatMap[tx.category]) expenseCatMap[tx.category] = { amount: 0, count: 0, subs: {} };
        expenseCatMap[tx.category].amount += tx.amount;
        expenseCatMap[tx.category].count += 1;
        const subKey = tx.subCategory || 'Tanpa Sub-Kategori';
        expenseCatMap[tx.category].subs[subKey] = (expenseCatMap[tx.category].subs[subKey] || 0) + tx.amount;

        const labelNote = (tx.note || tx.subCategory || tx.category).trim();
        if (labelNote) {
          const nk = labelNote.toLowerCase();
          if (!noteMap[nk]) noteMap[nk] = { label: labelNote, category: tx.category, count: 0, total: 0 };
          noteMap[nk].count += 1;
          noteMap[nk].total += tx.amount;
        }
      }
    });

    const todayStr = getJakartaToday();
    let elapsedDays = 1;
    if (rangeMode === 'month') {
      const isCur = todayStr >= startDate && todayStr <= endDate;
      elapsedDays = isCur ? countDaysInclusive(startDate, todayStr) : countDaysInclusive(startDate, endDate);
    } else if (rangeMode === 'custom' && startDate && endDate) {
      const effEnd = endDate > todayStr && startDate <= todayStr ? todayStr : endDate;
      elapsedDays = countDaysInclusive(startDate, effEnd);
    } else {
      const dates = Object.keys(dailyMap).sort();
      elapsedDays = dates.length >= 2 ? countDaysInclusive(dates[0], dates[dates.length - 1]) : 1;
    }

    const balance = income - expense;
    const savingRate = income > 0 ? Math.round((balance / income) * 100) : 0;
    const avgDailyExpense = Math.round(expense / Math.max(1, elapsedDays));
    const avgExpenseTx = expenseCount > 0 ? Math.round(expense / expenseCount) : 0;
    const familyExpenseSharePct = familyPeriodExpense > 0 ? Math.round((expense / familyPeriodExpense) * 100) : 0;

    // 6-cycle trend strictly for targetMember
    const trendMap = {};
    sixMonths.forEach((ms) => {
      trendMap[ms] = { month: ms, income: 0, expense: 0, balance: 0 };
    });
    trendDocs.forEach((doc) => {
      const tx = mapTransaction(doc, refMonth);
      if (tx.type === 'transfer') return;
      const m = resolveRecordMember(tx);
      if (m.key !== targetMember.key) return;
      const cMonth = getCycleMonthForDate(tx.date, cycleStartDay);
      if (!trendMap[cMonth]) return;
      if (tx.type === 'income') trendMap[cMonth].income += tx.amount;
      else trendMap[cMonth].expense += tx.amount;
    });
    const trend = sixMonths.map((ms) => {
      const item = trendMap[ms];
      item.balance = item.income - item.expense;
      return item;
    });

    const formatCatList = (rawMap, total, type) =>
      Object.entries(rawMap)
        .map(([category, info], idx) => ({
          category,
          amount: info.amount,
          count: info.count,
          pct: total > 0 ? Math.round((info.amount / total) * 100) : 0,
          color: colorByCat[`${type}:${category}`] || CAT_COLORS[idx % CAT_COLORS.length],
          subList: Object.entries(info.subs)
            .map(([sub, amount]) => ({
              sub,
              amount,
              pct: info.amount > 0 ? Math.round((amount / info.amount) * 100) : 0
            }))
            .sort((a, b) => b.amount - a.amount)
        }))
        .sort((a, b) => b.amount - a.amount);

    const expenseCategories = formatCatList(expenseCatMap, expense, 'expense');
    const incomeCategories = formatCatList(incomeCatMap, income, 'income');

    const sortedDates = Object.keys(dailyMap).sort();
    let runningNet = 0;
    const dailySeries = sortedDates.map((d) => {
      const row = dailyMap[d];
      runningNet += row.income - row.expense;
      const [, mm, dd] = d.split('-');
      return {
        date: d,
        label: `${dd}/${mm}`,
        income: row.income,
        expense: row.expense,
        cumulativeNet: runningNet
      };
    });

    const weekdayPattern = WEEKDAY_ORDER.map((dow) => {
      const total = weekdayTotals[dow];
      const activeDays = weekdayDates[dow].size;
      return {
        dayIndex: dow,
        label: WEEKDAY_LABELS[dow],
        total,
        avgPerActiveDay: activeDays > 0 ? Math.round(total / activeDays) : 0,
        activeDays
      };
    });

    const topExpenses = personTxs
      .filter((t) => t.type === 'expense')
      .sort((a, b) => b.amount - a.amount)
      .slice(0, 5);

    const frequentSpending = Object.values(noteMap)
      .filter((n) => n.count >= 2 || Object.keys(noteMap).length <= 6)
      .sort((a, b) => b.total - a.total)
      .slice(0, 6);

    const totalWalletExp = Object.values(walletMap).reduce((s, w) => s + w.expense, 0);
    const walletBreakdown = Object.values(walletMap)
      .map((w) => ({
        ...w,
        pct: totalWalletExp > 0 ? Math.round((w.expense / totalWalletExp) * 100) : 0
      }))
      .sort((a, b) => b.expense + b.income - (a.expense + a.income));

    // Related personal entities: Goals, Debts, Recurring
    const goals = goalDocs
      .filter((doc) => {
        const m = resolveRecordMember({ userId: doc.userId, ownerRole: doc.ownerRole, createdBy: doc.createdBy });
        return m.key === targetMember.key;
      })
      .map(serializeGoal);

    const debts = debtDocs
      .filter((doc) => {
        const m = resolveRecordMember({ userId: doc.userId, role: doc.role, createdBy: doc.createdBy });
        return m.key === targetMember.key;
      })
      .map(serializeDebt);

    const recurring = recurringDocs
      .filter((doc) => {
        const m = resolveRecordMember({ role: doc.role });
        return m.key === targetMember.key;
      })
      .map((doc) => ({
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

    // Personal smart insights
    const insights = [];
    if (prevRange && prevExpense > 0 && expense > 0) {
      const diffPct = Math.round(((expense - prevExpense) / prevExpense) * 100);
      if (diffPct < 0) {
        insights.push({
          type: 'success',
          text: `Pengeluaran ${targetMember.label} turun ${Math.abs(diffPct)}% dibanding periode sebelumnya.`
        });
      } else if (diffPct > 0) {
        insights.push({
          type: 'warning',
          text: `Pengeluaran ${targetMember.label} naik ${diffPct}% dibanding periode sebelumnya.`
        });
      }
    }
    if (expenseCategories.length > 0) {
      const topCat = expenseCategories[0];
      insights.push({
        type: 'info',
        text: `Pos belanja terbesar: ${topCat.category} (${topCat.pct}% dari pengeluaran ${targetMember.label}).`
      });
    }
    if (familyPeriodExpense > 0 && expense > 0) {
      insights.push({
        type: 'neutral',
        text: `Kontribusi ${familyExpenseSharePct}% dari total pengeluaran keluarga pada periode ini.`
      });
    }
    if (income > 0) {
      insights.push({
        type: savingRate >= 20 ? 'success' : savingRate >= 0 ? 'warning' : 'error',
        text:
          savingRate >= 20
            ? `Saving Rate ${savingRate}% — arus kas personal sangat sehat (≥ 20%).`
            : savingRate >= 0
              ? `Saving Rate ${savingRate}% — masih bisa ditingkatkan menuju 20%.`
              : `Pengeluaran melampaui pemasukan personal (defisit ${Math.abs(savingRate)}%).`
      });
    }

    return NextResponse.json({
      person: {
        ...targetMember,
        totalTxAllTime,
        totalIncomeAllTime,
        totalExpenseAllTime,
        firstTxDate,
        lastTxDate,
        favoriteWallet: favWalletEntry ? favWalletEntry[0] : '-'
      },
      allMembers: Array.from(membersMap.values()),
      month,
      refMonth,
      cycleStartDay,
      cycleRange,
      rangeMode,
      startDate,
      endDate,
      prevRange,
      summary: {
        income,
        expense,
        transfer,
        balance,
        savingRate,
        txCount: personTxs.length,
        expenseCount,
        incomeCount,
        elapsedDays,
        avgDailyExpense,
        avgExpenseTx,
        familyExpenseSharePct,
        maxExpenseTx
      },
      prevSummary: {
        income: prevIncome,
        expense: prevExpense,
        balance: prevIncome - prevExpense
      },
      insights,
      transactions: personTxs,
      trend,
      expenseCategories,
      incomeCategories,
      dailySeries,
      weekdayPattern,
      topExpenses,
      frequentSpending,
      walletBreakdown,
      tagBreakdown: Object.values(tagMap).sort((a, b) => b.expense - a.expense),
      goals,
      debts,
      recurring
    });
  } catch (err) {
    return NextResponse.json(
      { error: err.message || 'Gagal memuat halaman detail person.' },
      { status: 500 }
    );
  }
}
