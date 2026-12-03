import { NextResponse } from 'next/server';
import { requireAuth, serializeUser } from '@/lib/auth';
import {
  CAT_COLORS,
  countDaysInclusive,
  getCycleDateRange,
  getCycleMonthForDate,
  getRoleMeta,
  normalizeCycleStartDay,
  shiftDateDays,
  shiftMonth
} from '@/lib/constants';
import {
  computeWalletBalances,
  mapTransaction,
  serializeCategory,
  serializeWallet
} from '@/lib/serializers';

export const dynamic = 'force-dynamic';

const WEEKDAY_LABELS = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
const WEEKDAY_ORDER = [1, 2, 3, 4, 5, 6, 0]; // Sen -> Min

function getJakartaToday() {
  const now = new Date();
  return new Date(now.getTime() + 7 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

function normalizeMonth(value) {
  const str = String(value || '').trim();
  return /^\d{4}-\d{2}$/.test(str) ? str : '';
}

function normalizeDate(value) {
  const str = String(value || '').trim();
  return /^\d{4}-\d{2}-\d{2}$/.test(str) ? str : '';
}

function getDayOfWeek(dateStr) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr || '')) return 0;
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(y, m - 1, d).getDay();
}

/**
 * Resolves a transaction to its canonical member identity key:
 * - If doc.userId matches a registered user -> 'user:<id>'
 * - Else if doc has no userId and exactly 1 registered user shares its role -> 'user:<id>'
 * - Else -> 'role:<lowercaseRole>' (preserves historical roles even before accounts are added)
 */
function buildMemberResolver(users) {
  const byId = new Map();
  const byRole = new Map();
  users.forEach((u) => {
    byId.set(u.id, u);
    const rk = u.role.toLowerCase();
    if (!byRole.has(rk)) byRole.set(rk, []);
    byRole.get(rk).push(u);
  });

  const membersMap = new Map();
  users
    .filter((u) => u.active !== false)
    .forEach((u) => {
      membersMap.set(`user:${u.id}`, {
        key: `user:${u.id}`,
        label: u.name,
        role: u.role,
        isAdmin: u.isAdmin,
        statusType: u.statusType
      });
    });

  function resolveTxMember(tx) {
    if (tx.userId && byId.has(tx.userId)) {
      const u = byId.get(tx.userId);
      const key = `user:${u.id}`;
      if (!membersMap.has(key)) {
        membersMap.set(key, {
          key,
          label: u.name,
          role: u.role,
          isAdmin: u.isAdmin,
          statusType: u.statusType
        });
      }
      return membersMap.get(key);
    }

    const rk = String(tx.role || 'Anggota').trim().toLowerCase();
    const roleMatches = byRole.get(rk) || [];
    if (!tx.userId && roleMatches.length === 1) {
      const u = roleMatches[0];
      const key = `user:${u.id}`;
      if (!membersMap.has(key)) {
        membersMap.set(key, {
          key,
          label: u.name,
          role: u.role,
          isAdmin: u.isAdmin,
          statusType: u.statusType
        });
      }
      return membersMap.get(key);
    }

    const fallbackKey = `role:${rk}`;
    if (!membersMap.has(fallbackKey)) {
      const meta = getRoleMeta(tx.role, users);
      membersMap.set(fallbackKey, {
        key: fallbackKey,
        label: meta.label,
        role: meta.label,
        isAdmin: false,
        statusType: meta.statusType
      });
    }
    return membersMap.get(fallbackKey);
  }

  return { resolveTxMember, membersMap };
}

export async function GET(request) {
  try {
    const { db, errorResponse } = await requireAuth();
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
        [startDate, endDate] = [endDate, startDate];
      }
    } else if (rangeMode === 'month') {
      startDate = cycleRange.startDate;
      endDate = cycleRange.endDate;
    } else {
      startDate = '';
      endDate = '';
    }

    // Multi-user, wallet, category, tag filters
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

    // 6 siklus terakhir berdasarkan bulan referensi (atau bulan akhir dari range custom)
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

    // Rentang periode pembanding (sebelumnya)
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
    const categories = catDocs.map(serializeCategory);
    const wallets = walletDocs.map(serializeWallet);
    const walletBalances = computeWalletBalances(walletDocs, walletAggRows);
    const { resolveTxMember, membersMap } = buildMemberResolver(users);

    // Pastikan seluruh member historis juga terindeks sebagai pilihan filter
    allRolesDocs.forEach((doc) => {
      resolveTxMember({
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
      const m = resolveTxMember(tx);
      txMemberMap.set(tx.id, m);
      if (matchesExtraFilters(tx, m)) {
        filteredTxs.push(tx);
      }
    });

    // 1. Summary KPI periode aktif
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
    const userStatsMap = new Map();

    // Inisialisasi member yang dipilih (atau semua member yang ada)
    const activeMembersList = Array.from(membersMap.values()).filter(
      (m) => selectedMemberSet.size === 0 || selectedMemberSet.has(m.key)
    );
    activeMembersList.forEach((m) => {
      userStatsMap.set(m.key, {
        ...m,
        income: 0,
        expense: 0,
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
      const m = txMemberMap.get(tx.id) || resolveTxMember(tx);
      if (!userStatsMap.has(m.key)) {
        userStatsMap.set(m.key, {
          ...m,
          income: 0,
          expense: 0,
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

      if (tx.date) {
        if (!dailyMap[tx.date]) dailyMap[tx.date] = { date: tx.date, income: 0, expense: 0 };
      }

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
        us.income += tx.amount;
        if (tx.date) dailyMap[tx.date].income += tx.amount;

        if (!incomeCatMap[tx.category]) incomeCatMap[tx.category] = { amount: 0, count: 0, subs: {} };
        incomeCatMap[tx.category].amount += tx.amount;
        incomeCatMap[tx.category].count += 1;
        const subKey = tx.subCategory || 'Tanpa Sub-Kategori';
        incomeCatMap[tx.category].subs[subKey] = (incomeCatMap[tx.category].subs[subKey] || 0) + tx.amount;
      } else if (tx.type === 'transfer') {
        transfer += tx.amount;
        us.transfer += tx.amount;
      } else {
        expense += tx.amount;
        expenseCount += 1;
        us.expense += tx.amount;
        us.expenseCount += 1;
        us._catExp[tx.category] = (us._catExp[tx.category] || 0) + tx.amount;
        if (!maxExpenseTx || tx.amount > maxExpenseTx.amount) {
          maxExpenseTx = tx;
        }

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

    // Hitung periode pembanding (mengikuti filter multi-user/dompet/kategori yang sama!)
    let prevIncome = 0;
    let prevExpense = 0;
    prevDocs.forEach((doc) => {
      const tx = mapTransaction(doc, month);
      const m = resolveTxMember(tx);
      if (!matchesExtraFilters(tx, m)) return;
      if (tx.type === 'income') prevIncome += tx.amount;
      else if (tx.type === 'expense') prevExpense += tx.amount;
    });

    // Hitung elapsed days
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
    const savingRate = income > 0 ? Math.round(((income - expense) / income) * 100) : 0;
    const avgDailyExpense = Math.round(expense / Math.max(1, elapsedDays));
    const avgExpenseTx = expenseCount > 0 ? Math.round(expense / expenseCount) : 0;

    // 2. Tren 6 Siklus (filtered + per-user multi-series!)
    const trendMap = {};
    const perUserTrendMap = new Map();
    sixMonths.forEach((mStr) => {
      trendMap[mStr] = { month: mStr, income: 0, expense: 0, balance: 0 };
    });

    trendDocs.forEach((doc) => {
      const tx = mapTransaction(doc, refMonth);
      if (tx.type === 'transfer') return;
      const member = resolveTxMember(tx);
      if (!matchesExtraFilters(tx, member)) return;
      const cMonth = getCycleMonthForDate(tx.date, cycleStartDay);
      if (!trendMap[cMonth]) return;

      if (tx.type === 'income') {
        trendMap[cMonth].income += tx.amount;
      } else {
        trendMap[cMonth].expense += tx.amount;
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
      item.balance = item.income - item.expense;
      return item;
    });

    const perUserTrend = Array.from(perUserTrendMap.values()).map((u, idx) => ({
      key: u.key,
      label: u.label,
      role: u.role,
      color: CAT_COLORS[idx % CAT_COLORS.length],
      data: sixMonths.map((ms) => u.byMonth[ms] || 0)
    }));

    // 3. Category Breakdowns (Expense & Income)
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

    // 4. Daily Expense & Cumulative Cashflow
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

    // 5. Pola Hari dalam Seminggu (Senin -> Minggu)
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

    // 6. Top 5 Pengeluaran Terbesar & Top 6 Catatan/Kebiasaan Paling Sering
    const topExpenses = filteredTxs
      .filter((t) => t.type === 'expense')
      .sort((a, b) => b.amount - a.amount)
      .slice(0, 5);

    const frequentSpending = Object.values(noteMap)
      .filter((n) => n.count >= 2 || Object.keys(noteMap).length <= 6)
      .sort((a, b) => b.total - a.total)
      .slice(0, 6);

    // 7. Budget vs Realisasi per Kategori (untuk bulan referensi)
    const categoryLimits = (budgetDoc && budgetDoc.categoryLimits) || {};
    const budgetVsActual = Object.entries(categoryLimits)
      .filter(([, lim]) => Number(lim) > 0)
      .map(([cat, lim]) => {
        const limit = Math.round(Number(lim) || 0);
        const spent = expenseCatMap[cat]?.amount || 0;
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
        return {
          key: u.key,
          label: u.label,
          role: u.role,
          isAdmin: u.isAdmin,
          statusType: u.statusType,
          income: u.income,
          expense: u.expense,
          transfer: u.transfer,
          balance: u.income - u.expense,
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

    // 9. Wallet Breakdown (filtered period + actual balance)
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
      if (tx.type === 'income') walletMap[tx.wallet].income += tx.amount;
      else if (tx.type === 'expense') walletMap[tx.wallet].expense += tx.amount;
    });
    const totalWalletExp = Object.values(walletMap).reduce((s, w) => s + w.expense, 0);
    const walletBreakdown = Object.values(walletMap).map((w) => ({
      ...w,
      pct: totalWalletExp > 0 ? Math.round((w.expense / totalWalletExp) * 100) : 0
    }));

    // 10. Insight Cerdas Otomatis
    const insights = [];
    if (prevRange && prevExpense > 0 && expense > 0) {
      const diffPct = Math.round(((expense - prevExpense) / prevExpense) * 100);
      if (diffPct < 0) {
        insights.push({
          type: 'success',
          text: `Pengeluaran lebih hemat ${Math.abs(diffPct)}% dibanding periode sebelumnya.`
        });
      } else if (diffPct > 0) {
        insights.push({
          type: 'warning',
          text: `Pengeluaran naik ${diffPct}% dibanding periode sebelumnya.`
        });
      }
    }
    if (expenseCategories.length > 0) {
      const topCat = expenseCategories[0];
      insights.push({
        type: 'info',
        text: `Pos terbesar: ${topCat.category} (${topCat.pct}% dari total pengeluaran).`
      });
    }
    const peakWeekday = [...weekdayPattern].sort((a, b) => b.total - a.total)[0];
    if (peakWeekday && peakWeekday.total > 0) {
      insights.push({
        type: 'neutral',
        text: `Hari paling banyak belanja: ${peakWeekday.label} (rata-rata Rp ${peakWeekday.avgPerActiveDay.toLocaleString('id-ID')}/hari aktif).`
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
              : `Pengeluaran melampaui pemasukan (defisit ${Math.abs(savingRate)}%).`
      });
    }

    return NextResponse.json({
      month,
      refMonth,
      cycleStartDay,
      cycleRange,
      rangeMode,
      startDate,
      endDate,
      prevRange,
      members: Array.from(membersMap.values()),
      selectedMembers: selectedMemberKeys,
      summary: {
        income,
        expense,
        transfer,
        balance,
        savingRate,
        txCount: filteredTxs.length,
        expenseCount,
        incomeCount,
        elapsedDays,
        avgDailyExpense,
        avgExpenseTx,
        maxExpenseTx
      },
      prevSummary: {
        income: prevIncome,
        expense: prevExpense,
        balance: prevIncome - prevExpense
      },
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
