import { NextResponse } from 'next/server';
import { requireAuth, serializeUser } from '@/lib/auth';
import {
  CAT_COLORS,
  buildTypeMap,
  countDaysInclusive,
  getCycleDateRange,
  getCycleMonthForDate,
  normalizeCycleStartDay,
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
  computeWalletBalances,
  mapTransaction,
  serializeCategory,
  serializeTransactionType,
  serializeWallet
} from '@/lib/serializers';

export const dynamic = 'force-dynamic';

const WEEKDAY_LABELS = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
const WEEKDAY_ORDER = [1, 2, 3, 4, 5, 6, 0];

export async function GET(request) {
  try {
    const { db, errorResponse } = await requireAuth();
    if (errorResponse) return errorResponse;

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
      if (startDate > endDate) {
        [startDate, endDate] = [endDate, startDate];
      }
    } else if (rangeMode === 'month') {
      startDate = cycleRange.startDate;
      endDate = cycleRange.endDate;
    } else {
      startDate = '';
      endDate = '';
    }

    const rawMembers = String(searchParams.get('members') || '').trim();
    const selectedMemberKeys = rawMembers
      ? rawMembers
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean)
      : [];
    const selectedMemberSet = new Set(selectedMemberKeys);

    const filterWallet = String(searchParams.get('wallet') || 'all').trim();
    const filterCategory = String(searchParams.get('category') || 'all').trim();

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

    const periodFilter =
      rangeMode === 'all' ? {} : { date: { $gte: startDate, $lte: endDate } };

    const [
      periodDocs,
      prevDocs,
      trendDocs,
      allRolesDocs,
      userDocs,
      typeDocs,
      catDocs,
      walletDocs,
      walletAggRows,
      budgetDoc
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
        .find({}, { projection: { role: 1, userId: 1, createdBy: 1 } })
        .toArray(),
      db.collection('users').find({}).sort({ isAdmin: -1, createdAt: 1 }).toArray(),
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
      db.collection('budgets').findOne({ month: refMonth })
    ]);

    const users = userDocs.map(serializeUser);
    const transactionTypes = typeDocs.map(serializeTransactionType);
    const typeMap = buildTypeMap(transactionTypes);
    const categories = catDocs.map(serializeCategory);
    const wallets = walletDocs.map(serializeWallet);
    const walletBalances = computeWalletBalances(walletDocs, walletAggRows, transactionTypes);
    const { resolveRecordMember, membersMap } = buildMemberResolver(users);

    allRolesDocs.forEach((doc) => {
      resolveRecordMember({
        userId: String(doc.userId || ''),
        role: doc.role || doc.createdBy || 'Anggota'
      });
    });

    const matchesExtraFilters = (tx, memberObj) => {
      if (selectedMemberSet.size > 0 && !selectedMemberSet.has(memberObj.key)) return false;
      if (filterWallet !== 'all' && tx.wallet !== filterWallet && tx.toWallet !== filterWallet) return false;
      if (filterCategory !== 'all' && tx.category !== filterCategory) return false;
      return true;
    };

    const allPeriodTxs = periodDocs.map((d) => mapTransaction(d, month));
    const filteredTxs = [];
    const txMemberMap = new Map();

    allPeriodTxs.forEach((tx) => {
      const m = resolveRecordMember(tx);
      txMemberMap.set(tx.id, m);
      if (matchesExtraFilters(tx, m)) {
        filteredTxs.push(tx);
      }
    });

    // 1. Summary KPI periode aktif (terpisah: Operasional, Bills, Savings/Invest, Pemasukan, Transfer)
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

    // Breakdown per Jenis (semua jenis aktif + jenis yang ada di transaksi)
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

    const catByTypeRaw = {}; // { [typeKey]: { [catName]: { amount, count, subs: {} } } }
    const allNonSavingOutCatMap = {};
    const dailyMap = {};
    const weekdayTotals = [0, 0, 0, 0, 0, 0, 0];
    const weekdayDates = Array.from({ length: 7 }, () => new Set());
    const noteMap = {};
    const tagMap = {};
    const userStatsMap = new Map();

    const activeMembersList = Array.from(membersMap.values()).filter(
      (m) => selectedMemberSet.size === 0 || selectedMemberSet.has(m.key)
    );
    activeMembersList.forEach((m) => {
      userStatsMap.set(m.key, {
        ...m,
        income: 0,
        expense: 0,
        operationalExpense: 0,
        bills: 0,
        savings: 0,
        transfer: 0,
        balance: 0,
        savingRate: 0,
        count: 0,
        expenseCount: 0,
        avgExpenseTx: 0,
        topCategory: '-',
        topCategoryAmount: 0,
        _catExp: {}
      });
    });

    const colorByCat = {};
    categories.forEach((c) => {
      colorByCat[`${c.type}:${c.name}`] = c.color;
    });

    filteredTxs.forEach((tx) => {
      const m = txMemberMap.get(tx.id) || resolveRecordMember(tx);
      const tInfo = resolveTxTypeInfo(tx.type, typeMap);

      if (!userStatsMap.has(m.key)) {
        userStatsMap.set(m.key, {
          ...m,
          income: 0,
          expense: 0,
          operationalExpense: 0,
          bills: 0,
          savings: 0,
          transfer: 0,
          balance: 0,
          savingRate: 0,
          count: 0,
          expenseCount: 0,
          avgExpenseTx: 0,
          topCategory: '-',
          topCategoryAmount: 0,
          _catExp: {}
        });
      }
      const us = userStatsMap.get(m.key);
      us.count += 1;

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
        us.transfer += tx.amount;
      } else if (tInfo.direction === 'in') {
        income += tx.amount;
        incomeCount += 1;
        us.income += tx.amount;
        if (tx.date) dailyMap[tx.date].income += tx.amount;
      } else if (tInfo.isSaving) {
        savingsTotal += tx.amount;
        savingsCount += 1;
        us.savings += tx.amount;
        if (tx.date) dailyMap[tx.date].savings += tx.amount;
      } else {
        // Outflow konsumsi: Operasional (includeInDailyAvg) atau Bills (!includeInDailyAvg)
        if (!allNonSavingOutCatMap[tx.category]) allNonSavingOutCatMap[tx.category] = { amount: 0, count: 0 };
        allNonSavingOutCatMap[tx.category].amount += tx.amount;
        allNonSavingOutCatMap[tx.category].count += 1;

        us.expense += tx.amount;
        us.expenseCount += 1;
        us._catExp[tx.category] = (us._catExp[tx.category] || 0) + tx.amount;

        if (tInfo.includeInDailyAvg) {
          operationalExpense += tx.amount;
          operationalCount += 1;
          us.operationalExpense += tx.amount;
          if (!maxExpenseTx || tx.amount > maxExpenseTx.amount) {
            maxExpenseTx = tx;
          }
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
          us.bills += tx.amount;
          if (tx.date) {
            dailyMap[tx.date].bills += tx.amount;
            dailyMap[tx.date].expense += tx.amount;
          }
        }
      }
    });

    // Hitung periode pembanding (mengikuti filter sama!)
    let prevIncome = 0;
    let prevOperational = 0;
    let prevBills = 0;
    let prevSavings = 0;
    prevDocs.forEach((doc) => {
      const tx = mapTransaction(doc, month);
      const m = resolveRecordMember(tx);
      if (!matchesExtraFilters(tx, m)) return;
      const tInfo = resolveTxTypeInfo(tx.type, typeMap);
      if (tInfo.isTransfer) return;
      if (tInfo.direction === 'in') prevIncome += tx.amount;
      else if (tInfo.isSaving) prevSavings += tx.amount;
      else if (tInfo.includeInDailyAvg) prevOperational += tx.amount;
      else prevBills += tx.amount;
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

    const expense = operationalExpense + billsTotal; // Pengeluaran konsumsi (exclude savings)
    const totalOutflow = expense + savingsTotal;
    const balance = income - totalOutflow; // Sisa kas bebas
    // Saving Rate = (Pemasukan - Konsumsi Operasional & Bills) / Pemasukan -> mencakup Savings/Invest + kas tersisa!
    const savingRate = income > 0 ? Math.round(((income - expense) / income) * 100) : 0;
    // Rata-rata harian MURNI dari pengeluaran operasional (exclude Bills & Savings!)
    const avgDailyExpense = Math.round(operationalExpense / Math.max(1, elapsedDays));
    const avgExpenseTx = operationalCount > 0 ? Math.round(operationalExpense / operationalCount) : 0;

    // 2. Tren 6 Siklus
    const trendMap = {};
    const perUserTrendMap = new Map();
    sixMonths.forEach((mStr) => {
      trendMap[mStr] = { month: mStr, income: 0, expense: 0, operationalExpense: 0, bills: 0, savings: 0, balance: 0 };
    });

    trendDocs.forEach((doc) => {
      const tx = mapTransaction(doc, refMonth);
      const tInfo = resolveTxTypeInfo(tx.type, typeMap);
      if (tInfo.isTransfer) return;
      const member = resolveRecordMember(tx);
      if (!matchesExtraFilters(tx, member)) return;
      const cMonth = getCycleMonthForDate(tx.date, cycleStartDay);
      if (!trendMap[cMonth]) return;

      if (tInfo.direction === 'in') {
        trendMap[cMonth].income += tx.amount;
      } else if (tInfo.isSaving) {
        trendMap[cMonth].savings += tx.amount;
      } else {
        trendMap[cMonth].expense += tx.amount;
        if (tInfo.includeInDailyAvg) trendMap[cMonth].operationalExpense += tx.amount;
        else trendMap[cMonth].bills += tx.amount;

        if (!perUserTrendMap.has(member.key)) {
          perUserTrendMap.set(member.key, {
            key: member.key,
            label: member.label,
            role: member.role,
            byMonth: Object.fromEntries(sixMonths.map((ms) => [ms, 0]))
          });
        }
        perUserTrendMap.get(member.key).byMonth[cMonth] += tx.amount;
      }
    });

    const trend = sixMonths.map((mStr) => {
      const item = trendMap[mStr];
      item.balance = item.income - (item.operationalExpense + item.bills + item.savings);
      return item;
    });

    const perUserTrend = Array.from(perUserTrendMap.values()).map((u, idx) => ({
      key: u.key,
      label: u.label,
      role: u.role,
      color: CAT_COLORS[idx % CAT_COLORS.length],
      data: sixMonths.map((ms) => u.byMonth[ms] || 0)
    }));

    // 3. Category Breakdowns untuk SETIAP Jenis (termasuk custom Jenis!)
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

    // 4. Daily Operational Expense & Cumulative Net Cashflow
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

    // 5. Pola Hari dalam Seminggu (berdasarkan Pengeluaran Operasional!)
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

    // 6. Top 5 Pengeluaran Terbesar (operasional & bills, exclude savings) & Top 6 Kebiasaan Operasional
    const topExpenses = filteredTxs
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

    // 7. Budget vs Realisasi per Kategori
    const categoryLimits = (budgetDoc && budgetDoc.categoryLimits) || {};
    const budgetVsActual = Object.entries(categoryLimits)
      .filter(([, lim]) => Number(lim) > 0)
      .map(([cat, lim]) => {
        const limit = Math.round(Number(lim) || 0);
        const spent = allNonSavingOutCatMap[cat]?.amount || 0;
        return {
          category: cat,
          limit,
          spent,
          pct: limit > 0 ? Math.round((spent / limit) * 100) : 0
        };
      })
      .sort((a, b) => b.pct - a.pct);

    // 8. Perbandingan Multi-User
    const userComparison = Array.from(userStatsMap.values())
      .map((u) => {
        const sortedCats = Object.entries(u._catExp).sort((a, b) => b[1] - a[1]);
        const topEntry = sortedCats[0];
        const topCategories = sortedCats.slice(0, 3).map(([category, amount]) => ({
          category,
          amount,
          pct: u.expense > 0 ? Math.round((amount / u.expense) * 100) : 0
        }));
        const uBalance = u.income - (u.operationalExpense + u.bills + u.savings);
        return {
          key: u.key,
          label: u.label,
          role: u.role,
          isAdmin: u.isAdmin,
          statusType: u.statusType,
          income: u.income,
          expense: u.expense,
          operationalExpense: u.operationalExpense,
          bills: u.bills,
          savings: u.savings,
          transfer: u.transfer,
          balance: uBalance,
          savingRate: u.income > 0 ? Math.round(((u.income - u.expense) / u.income) * 100) : 0,
          count: u.count,
          expenseCount: u.expenseCount,
          avgExpenseTx: u.expenseCount > 0 ? Math.round(u.expense / u.expenseCount) : 0,
          expenseSharePct: expense > 0 ? Math.round((u.expense / expense) * 100) : 0,
          topCategory: topEntry ? topEntry[0] : '-',
          topCategoryAmount: topEntry ? topEntry[1] : 0,
          topCategories
        };
      })
      .filter((u) => u.count > 0 || selectedMemberSet.has(u.key) || users.some((usr) => usr.active && `user:${usr.id}` === u.key))
      .sort((a, b) => b.expense - a.expense);

    // 9. Wallet Breakdown
    const balanceByWallet = Object.fromEntries(walletBalances.map((wb) => [wb.wallet, wb]));
    const walletMap = {};
    wallets
      .filter((w) => w.active !== false)
      .forEach((w) => {
        walletMap[w.name] = {
          wallet: w.name,
          color: w.color,
          income: 0,
          expense: 0,
          count: 0,
          actualBalance: balanceByWallet[w.name]?.balance ?? w.initialBalance
        };
      });
    filteredTxs.forEach((tx) => {
      const tInfo = resolveTxTypeInfo(tx.type, typeMap);
      if (!walletMap[tx.wallet]) {
        walletMap[tx.wallet] = {
          wallet: tx.wallet,
          color: balanceByWallet[tx.wallet]?.color || '#64748B',
          income: 0,
          expense: 0,
          count: 0,
          actualBalance: balanceByWallet[tx.wallet]?.balance ?? 0
        };
      }
      walletMap[tx.wallet].count += 1;
      if (tInfo.direction === 'in') walletMap[tx.wallet].income += tx.amount;
      else if (!tInfo.isTransfer) walletMap[tx.wallet].expense += tx.amount;
    });
    const totalWalletExp = Object.values(walletMap).reduce((s, w) => s + w.expense, 0);
    const walletBreakdown = Object.values(walletMap).map((w) => ({
      ...w,
      pct: totalWalletExp > 0 ? Math.round((w.expense / totalWalletExp) * 100) : 0
    }));

    // 10. Insight Cerdas Otomatis
    const insights = [];
    if (prevRange && prevOperational > 0 && operationalExpense > 0) {
      const diffPct = Math.round(((operationalExpense - prevOperational) / prevOperational) * 100);
      if (diffPct < 0) {
        insights.push({
          type: 'success',
          text: `Pengeluaran operasional lebih hemat ${Math.abs(diffPct)}% dibanding periode sebelumnya.`
        });
      } else if (diffPct > 0) {
        insights.push({
          type: 'warning',
          text: `Pengeluaran operasional naik ${diffPct}% dibanding periode sebelumnya.`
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
      const savingsPct = income > 0 ? Math.round((savingsTotal / income) * 100) : 0;
      insights.push({
        type: 'success',
        text: `Alokasi Savings/Invest periode ini: Rp ${savingsTotal.toLocaleString('id-ID')}${income > 0 ? ` (${savingsPct}% dari pemasukan)` : ''}.`
      });
    }
    const peakWeekday = [...weekdayPattern].sort((a, b) => b.total - a.total)[0];
    if (peakWeekday && peakWeekday.total > 0) {
      insights.push({
        type: 'neutral',
        text: `Hari belanja harian tertinggi: ${peakWeekday.label} (avg Rp ${peakWeekday.avgPerActiveDay.toLocaleString('id-ID')}/hari aktif).`
      });
    }
    if (income > 0) {
      insights.push({
        type: savingRate >= 20 ? 'success' : savingRate >= 0 ? 'warning' : 'error',
        text:
          savingRate >= 20
            ? `Saving Rate ${savingRate}% — arus kas sehat (di atas target ideal 20%).`
            : savingRate >= 0
              ? `Saving Rate ${savingRate}% — coba tingkatkan menuju target minimal 20%.`
              : `Konsumsi melampaui pemasukan (defisit ${Math.abs(savingRate)}%).`
      });
    }

    const typeBreakdown = Array.from(typeSummaryMap.values());

    return NextResponse.json({
      month,
      refMonth,
      cycleStartDay,
      cycleRange,
      rangeMode,
      startDate,
      endDate,
      prevRange,
      transactionTypes,
      members: Array.from(membersMap.values()),
      selectedMembers: selectedMemberKeys,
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
        txCount: filteredTxs.length,
        expenseCount: operationalCount + billsCount,
        operationalCount,
        billsCount,
        savingsCount,
        incomeCount,
        elapsedDays,
        avgDailyExpense,
        avgExpenseTx,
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
      typeBreakdown,
      categoriesByType,
      transactions: filteredTxs,
      trend,
      sixMonths,
      perUserTrend,
      expenseCategories,
      incomeCategories,
      dailySeries,
      weekdayPattern,
      topExpenses,
      frequentSpending,
      budgetVsActual,
      userComparison,
      walletBreakdown,
      tagBreakdown: Object.values(tagMap).sort((a, b) => b.expense - a.expense),
      insights
    });
  } catch (err) {
    return NextResponse.json(
      { error: err.message || 'Gagal memuat data analitik.' },
      { status: 500 }
    );
  }
}
