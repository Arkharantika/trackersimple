import { NextResponse } from 'next/server';
import { requireAuth, serializeUser } from '@/lib/auth';
import {
  CAT_COLORS,
  buildTypeMap,
  countDaysInclusive,
  getCycleDateRange,
  getCycleMonthForDate,
  normalizeCycleStartDay,
  normalizeRole,
  normalizeWallet,
  resolveTxTypeInfo,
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
  serializeTransactionType,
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
      typeDocs,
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
      db.collection('transaction_types').find({}).sort({ sortOrder: 1, name: 1 }).toArray(),
      db.collection('categories').find({}).sort({ type: 1, sortOrder: 1, name: 1 }).toArray(),
      db.collection('wallets').find({}).sort({ sortOrder: 1, name: 1 }).toArray(),
      db.collection('goals').find({}).sort({ createdAt: -1 }).toArray(),
      db.collection('debts').find({}).sort({ status: 1, dueDate: 1, createdAt: -1 }).toArray(),
      db.collection('recurring').find({}).sort({ dayOfMonth: 1, createdAt: 1 }).toArray()
    ]);

    const users = userDocs.map(serializeUser);
    const transactionTypes = typeDocs.map(serializeTransactionType);
    const typeMap = buildTypeMap(transactionTypes);
    const categories = catDocs.map(serializeCategory);
    const wallets = walletDocs.map(serializeWallet);
    const { resolveRecordMember, findMemberByParam, membersMap } = buildMemberResolver(users);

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

    let totalTxAllTime = 0;
    let totalIncomeAllTime = 0;
    let totalExpenseAllTime = 0;
    let totalSavingsAllTime = 0;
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
      const tInfo = resolveTxTypeInfo(doc.type, typeMap);
      const amt = Math.round(Number(doc.amount) || 0);
      if (tInfo.direction === 'in') totalIncomeAllTime += amt;
      else if (tInfo.isSaving) totalSavingsAllTime += amt;
      else if (!tInfo.isTransfer) totalExpenseAllTime += amt;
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

    const personTxs = [];
    let familyPeriodExpense = 0;
    periodDocs.forEach((doc) => {
      const tx = mapTransaction(doc, month);
      const tInfo = resolveTxTypeInfo(tx.type, typeMap);
      if (!tInfo.isTransfer && tInfo.direction === 'out' && !tInfo.isSaving) {
        familyPeriodExpense += tx.amount;
      }
      const m = resolveRecordMember(tx);
      if (m.key === targetMember.key) {
        personTxs.push(tx);
      }
    });

    let prevIncome = 0;
    let prevOperational = 0;
    let prevBills = 0;
    let prevSavings = 0;
    prevDocs.forEach((doc) => {
      const tx = mapTransaction(doc, month);
      const m = resolveRecordMember(tx);
      if (m.key !== targetMember.key) return;
      const tInfo = resolveTxTypeInfo(tx.type, typeMap);
      if (tInfo.isTransfer) return;
      if (tInfo.direction === 'in') prevIncome += tx.amount;
      else if (tInfo.isSaving) prevSavings += tx.amount;
      else if (tInfo.includeInDailyAvg) prevOperational += tx.amount;
      else prevBills += tx.amount;
    });

    let income = 0;
    let operationalExpense = 0;
    let billsTotal = 0;
    let savingsTotal = 0;
    let transfer = 0;
    let operationalCount = 0;
    let billsCount = 0;
    let savingsCount = 0;
    let incomeCount = 0;
    let maxExpenseTx = null;

    const typeSummaryMap = new Map();
    transactionTypes
      .filter((t) => t.active !== false)
      .forEach((t) => {
        typeSummaryMap.set(t.key, {
          key: t.key,
          name: t.name,
          direction: t.direction,
          includeInDailyAvg: t.includeInDailyAvg,
          isSaving: t.isSaving,
          color: t.color,
          amount: 0,
          count: 0
        });
      });

    const catByTypeRaw = {};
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
      const tInfo = resolveTxTypeInfo(tx.type, typeMap);

      if (!tInfo.isTransfer) {
        if (!typeSummaryMap.has(tInfo.key)) {
          typeSummaryMap.set(tInfo.key, {
            key: tInfo.key,
            name: tInfo.name,
            direction: tInfo.direction,
            includeInDailyAvg: tInfo.includeInDailyAvg,
            isSaving: tInfo.isSaving,
            color: tInfo.color,
            amount: 0,
            count: 0
          });
        }
        typeSummaryMap.get(tInfo.key).amount += tx.amount;
        typeSummaryMap.get(tInfo.key).count += 1;

        if (!catByTypeRaw[tInfo.key]) catByTypeRaw[tInfo.key] = {};
        if (!catByTypeRaw[tInfo.key][tx.category]) {
          catByTypeRaw[tInfo.key][tx.category] = { amount: 0, count: 0, subs: {} };
        }
        catByTypeRaw[tInfo.key][tx.category].amount += tx.amount;
        catByTypeRaw[tInfo.key][tx.category].count += 1;
        const subKey = tx.subCategory || 'Tanpa Sub-Kategori';
        catByTypeRaw[tInfo.key][tx.category].subs[subKey] =
          (catByTypeRaw[tInfo.key][tx.category].subs[subKey] || 0) + tx.amount;
      }

      if (tx.date && !dailyMap[tx.date]) {
        dailyMap[tx.date] = { date: tx.date, income: 0, expense: 0, operationalExpense: 0, bills: 0, savings: 0 };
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
        if (!tagMap[tk]) tagMap[tk] = { tag: tx.tag, expense: 0, savings: 0, income: 0, count: 0 };
        tagMap[tk].count += 1;
        if (tInfo.direction === 'in') tagMap[tk].income += tx.amount;
        else if (tInfo.isSaving) tagMap[tk].savings += tx.amount;
        else if (!tInfo.isTransfer) tagMap[tk].expense += tx.amount;
      }

      if (tInfo.isTransfer) {
        transfer += tx.amount;
        walletMap[tx.wallet].transferOut += tx.amount;
      } else if (tInfo.direction === 'in') {
        income += tx.amount;
        incomeCount += 1;
        walletMap[tx.wallet].income += tx.amount;
        if (tx.date) dailyMap[tx.date].income += tx.amount;
      } else if (tInfo.isSaving) {
        savingsTotal += tx.amount;
        savingsCount += 1;
        walletMap[tx.wallet].expense += tx.amount;
        if (tx.date) dailyMap[tx.date].savings += tx.amount;
      } else {
        walletMap[tx.wallet].expense += tx.amount;
        if (tInfo.includeInDailyAvg) {
          operationalExpense += tx.amount;
          operationalCount += 1;
          if (!maxExpenseTx || tx.amount > maxExpenseTx.amount) maxExpenseTx = tx;
          if (tx.date) {
            dailyMap[tx.date].operationalExpense += tx.amount;
            dailyMap[tx.date].expense += tx.amount;
            const dow = getDayOfWeek(tx.date);
            weekdayTotals[dow] += tx.amount;
            weekdayDates[dow].add(tx.date);
          }
          const labelNote = (tx.note || tx.subCategory || tx.category).trim();
          if (labelNote) {
            const nk = labelNote.toLowerCase();
            if (!noteMap[nk]) noteMap[nk] = { label: labelNote, category: tx.category, count: 0, total: 0 };
            noteMap[nk].count += 1;
            noteMap[nk].total += tx.amount;
          }
        } else {
          billsTotal += tx.amount;
          billsCount += 1;
          if (tx.date) {
            dailyMap[tx.date].bills += tx.amount;
            dailyMap[tx.date].expense += tx.amount;
          }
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

    const expense = operationalExpense + billsTotal;
    const totalOutflow = expense + savingsTotal;
    const balance = income - totalOutflow;
    const savingRate = income > 0 ? Math.round(((income - expense) / income) * 100) : 0;
    const avgDailyExpense = Math.round(operationalExpense / Math.max(1, elapsedDays));
    const avgExpenseTx = operationalCount > 0 ? Math.round(operationalExpense / operationalCount) : 0;
    const familyExpenseSharePct = familyPeriodExpense > 0 ? Math.round((expense / familyPeriodExpense) * 100) : 0;

    const trendMap = {};
    sixMonths.forEach((ms) => {
      trendMap[ms] = { month: ms, income: 0, expense: 0, operationalExpense: 0, bills: 0, savings: 0, balance: 0 };
    });
    trendDocs.forEach((doc) => {
      const tx = mapTransaction(doc, refMonth);
      const tInfo = resolveTxTypeInfo(tx.type, typeMap);
      if (tInfo.isTransfer) return;
      const m = resolveRecordMember(tx);
      if (m.key !== targetMember.key) return;
      const cMonth = getCycleMonthForDate(tx.date, cycleStartDay);
      if (!trendMap[cMonth]) return;
      if (tInfo.direction === 'in') trendMap[cMonth].income += tx.amount;
      else if (tInfo.isSaving) trendMap[cMonth].savings += tx.amount;
      else {
        trendMap[cMonth].expense += tx.amount;
        if (tInfo.includeInDailyAvg) trendMap[cMonth].operationalExpense += tx.amount;
        else trendMap[cMonth].bills += tx.amount;
      }
    });
    const trend = sixMonths.map((ms) => {
      const item = trendMap[ms];
      item.balance = item.income - (item.expense + item.savings);
      return item;
    });

    const formatCatList = (rawMap, total, typeKey) =>
      Object.entries(rawMap || {})
        .map(([category, info], idx) => ({
          category,
          amount: info.amount,
          count: info.count,
          pct: total > 0 ? Math.round((info.amount / total) * 100) : 0,
          color: colorByCat[`${typeKey}:${category}`] || CAT_COLORS[idx % CAT_COLORS.length],
          subList: Object.entries(info.subs)
            .map(([sub, amount]) => ({
              sub,
              amount,
              pct: info.amount > 0 ? Math.round((amount / info.amount) * 100) : 0
            }))
            .sort((a, b) => b.amount - a.amount)
        }))
        .sort((a, b) => b.amount - a.amount);

    const categoriesByType = {};
    Array.from(typeSummaryMap.values()).forEach((ts) => {
      categoriesByType[ts.key] = formatCatList(catByTypeRaw[ts.key], ts.amount, ts.key);
    });
    const expenseCategories = categoriesByType.expense || [];
    const incomeCategories = categoriesByType.income || [];

    const sortedDates = Object.keys(dailyMap).sort();
    let runningNet = 0;
    const dailySeries = sortedDates.map((d) => {
      const row = dailyMap[d];
      runningNet += row.income - (row.operationalExpense + row.bills + row.savings);
      const [, mm, dd] = d.split('-');
      return {
        date: d,
        label: `${dd}/${mm}`,
        income: row.income,
        expense: row.operationalExpense,
        totalExpense: row.expense,
        bills: row.bills,
        savings: row.savings,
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
      .filter((t) => {
        const ti = resolveTxTypeInfo(t.type, typeMap);
        return !ti.isTransfer && ti.direction === 'out' && !ti.isSaving;
      })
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
        type: String(doc.type || 'expense').trim() || 'expense',
        amount: Math.round(Number(doc.amount) || 0),
        category: doc.category || 'Tagihan & Utilitas',
        subCategory: String(doc.subCategory || ''),
        wallet: normalizeWallet(doc.wallet),
        role: normalizeRole(doc.role, 'Anggota'),
        dayOfMonth: Math.min(28, Math.max(1, Number(doc.dayOfMonth) || 1))
      }));

    const insights = [];
    if (prevRange && prevOperational > 0 && operationalExpense > 0) {
      const diffPct = Math.round(((operationalExpense - prevOperational) / prevOperational) * 100);
      if (diffPct < 0) {
        insights.push({
          type: 'success',
          text: `Belanja operasional ${targetMember.label} turun ${Math.abs(diffPct)}% dibanding periode lalu.`
        });
      } else if (diffPct > 0) {
        insights.push({
          type: 'warning',
          text: `Belanja operasional ${targetMember.label} naik ${diffPct}% dibanding periode lalu.`
        });
      }
    }
    if (expenseCategories.length > 0) {
      const topCat = expenseCategories[0];
      insights.push({
        type: 'info',
        text: `Pos operasional terbesar: ${topCat.category} (${topCat.pct}% dari pengeluaran harian).`
      });
    }
    if (savingsTotal > 0) {
      insights.push({
        type: 'success',
        text: `Alokasi Savings/Invest periode ini: Rp ${savingsTotal.toLocaleString('id-ID')}.`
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
              : `Konsumsi melampaui pemasukan personal (defisit ${Math.abs(savingRate)}%).`
      });
    }

    return NextResponse.json({
      person: {
        ...targetMember,
        totalTxAllTime,
        totalIncomeAllTime,
        totalExpenseAllTime,
        totalSavingsAllTime,
        firstTxDate,
        lastTxDate,
        favoriteWallet: favWalletEntry ? favWalletEntry[0] : '-'
      },
      allMembers: Array.from(membersMap.values()),
      transactionTypes,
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
        operationalExpense,
        billsTotal,
        savingsTotal,
        totalOutflow,
        transfer,
        balance,
        savingRate,
        txCount: personTxs.length,
        expenseCount: operationalCount + billsCount,
        operationalCount,
        billsCount,
        savingsCount,
        incomeCount,
        elapsedDays,
        avgDailyExpense,
        avgExpenseTx,
        familyExpenseSharePct,
        maxExpenseTx
      },
      prevSummary: {
        income: prevIncome,
        expense: prevOperational + prevBills,
        operationalExpense: prevOperational,
        billsTotal: prevBills,
        savingsTotal: prevSavings,
        balance: prevIncome - (prevOperational + prevBills + prevSavings)
      },
      typeBreakdown: Array.from(typeSummaryMap.values()),
      categoriesByType,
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
