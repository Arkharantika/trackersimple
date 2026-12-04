import { NextResponse } from 'next/server';
import { requireAuth, serializeUser } from '@/lib/auth';
import {
  buildTypeMap,
  getCycleDateRange,
  getCycleMonthForDate,
  normalizeCycleStartDay,
  resolveTxTypeInfo
} from '@/lib/constants';
import {
  buildMemberResolver,
  getJakartaToday,
  normalizeDateParam,
  normalizeMonthParam
} from '@/lib/memberResolver';
import {
  mapTransaction,
  serializeDebt,
  serializeGoal,
  serializeTransactionType
} from '@/lib/serializers';

export const dynamic = 'force-dynamic';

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
      if (startDate > endDate) [startDate, endDate] = [endDate, startDate];
    } else if (rangeMode === 'month') {
      startDate = cycleRange.startDate;
      endDate = cycleRange.endDate;
    } else {
      startDate = '';
      endDate = '';
    }

    const periodFilter = rangeMode === 'all' ? {} : { date: { $gte: startDate, $lte: endDate } };

    const [periodDocs, allTxMetaDocs, userDocs, typeDocs, goalDocs, debtDocs, recurringDocs] = await Promise.all([
      db.collection('transactions').find(periodFilter).sort({ date: -1, createdAt: -1 }).toArray(),
      db
        .collection('transactions')
        .find({}, { projection: { date: 1, role: 1, userId: 1, createdBy: 1, wallet: 1, type: 1 } })
        .toArray(),
      db.collection('users').find({}).sort({ isAdmin: -1, createdAt: 1 }).toArray(),
      db.collection('transaction_types').find({}).sort({ sortOrder: 1, name: 1 }).toArray(),
      db.collection('goals').find({}).toArray(),
      db.collection('debts').find({}).toArray(),
      db.collection('recurring').find({}).toArray()
    ]);

    const users = userDocs.map(serializeUser);
    const transactionTypes = typeDocs.map(serializeTransactionType);
    const typeMap = buildTypeMap(transactionTypes);
    const { resolveRecordMember, membersMap } = buildMemberResolver(users);

    const allTimeStats = new Map();
    const ensureAllTime = (m) => {
      if (!allTimeStats.has(m.key)) {
        allTimeStats.set(m.key, {
          totalTxAllTime: 0,
          lastTxDate: '',
          walletCounts: {},
          goalsCount: 0,
          goalsTotalSaved: 0,
          openPayableCount: 0,
          openPayableAmount: 0,
          openReceivableCount: 0,
          openReceivableAmount: 0,
          recurringCount: 0
        });
      }
      return allTimeStats.get(m.key);
    };

    Array.from(membersMap.values()).forEach(ensureAllTime);

    allTxMetaDocs.forEach((doc) => {
      const m = resolveRecordMember({
        userId: String(doc.userId || ''),
        role: doc.role || doc.createdBy || 'Anggota'
      });
      const st = ensureAllTime(m);
      st.totalTxAllTime += 1;
      const d = String(doc.date || '');
      if (d && (!st.lastTxDate || d > st.lastTxDate)) st.lastTxDate = d;
      if (doc.wallet) {
        st.walletCounts[doc.wallet] = (st.walletCounts[doc.wallet] || 0) + 1;
      }
    });

    goalDocs.forEach((doc) => {
      const g = serializeGoal(doc);
      const m = resolveRecordMember({ userId: doc.userId, ownerRole: doc.ownerRole, createdBy: doc.createdBy });
      const st = ensureAllTime(m);
      st.goalsCount += 1;
      st.goalsTotalSaved += g.currentAmount;
    });

    debtDocs.forEach((doc) => {
      const d = serializeDebt(doc);
      const m = resolveRecordMember({ userId: doc.userId, role: doc.role, createdBy: doc.createdBy });
      const st = ensureAllTime(m);
      if (d.status === 'open') {
        const remaining = Math.max(0, d.totalAmount - d.paidAmount);
        if (d.type === 'payable') {
          st.openPayableCount += 1;
          st.openPayableAmount += remaining;
        } else {
          st.openReceivableCount += 1;
          st.openReceivableAmount += remaining;
        }
      }
    });

    recurringDocs.forEach((doc) => {
      const m = resolveRecordMember({ role: doc.role });
      const st = ensureAllTime(m);
      st.recurringCount += 1;
    });

    const periodStats = new Map();
    const blankPeriod = () => ({
      income: 0,
      expense: 0,
      operationalExpense: 0,
      bills: 0,
      savings: 0,
      transfer: 0,
      txCount: 0,
      expenseCount: 0,
      incomeCount: 0,
      catExp: {}
    });
    Array.from(membersMap.values()).forEach((m) => periodStats.set(m.key, blankPeriod()));

    let totalIncome = 0;
    let totalExpense = 0;
    let totalOperational = 0;
    let totalBills = 0;
    let totalSavings = 0;
    let totalTxCount = 0;

    periodDocs.forEach((doc) => {
      const tx = mapTransaction(doc, month);
      const m = resolveRecordMember(tx);
      const tInfo = resolveTxTypeInfo(tx.type, typeMap);
      if (!periodStats.has(m.key)) periodStats.set(m.key, blankPeriod());
      const ps = periodStats.get(m.key);
      ps.txCount += 1;
      totalTxCount += 1;

      if (tInfo.isTransfer) {
        ps.transfer += tx.amount;
      } else if (tInfo.direction === 'in') {
        ps.income += tx.amount;
        ps.incomeCount += 1;
        totalIncome += tx.amount;
      } else if (tInfo.isSaving) {
        ps.savings += tx.amount;
        totalSavings += tx.amount;
      } else {
        ps.expense += tx.amount;
        ps.expenseCount += 1;
        ps.catExp[tx.category] = (ps.catExp[tx.category] || 0) + tx.amount;
        totalExpense += tx.amount;
        if (tInfo.includeInDailyAvg) {
          ps.operationalExpense += tx.amount;
          totalOperational += tx.amount;
        } else {
          ps.bills += tx.amount;
          totalBills += tx.amount;
        }
      }
    });

    const people = Array.from(membersMap.values())
      .map((m) => {
        const ps = periodStats.get(m.key) || blankPeriod();
        const at = ensureAllTime(m);
        const topCatEntry = Object.entries(ps.catExp).sort((a, b) => b[1] - a[1])[0];
        const topWalletEntry = Object.entries(at.walletCounts).sort((a, b) => b[1] - a[1])[0];
        const balance = ps.income - (ps.expense + ps.savings);
        const savingRate = ps.income > 0 ? Math.round(((ps.income - ps.expense) / ps.income) * 100) : 0;

        return {
          ...m,
          income: ps.income,
          expense: ps.expense,
          operationalExpense: ps.operationalExpense,
          bills: ps.bills,
          savings: ps.savings,
          transfer: ps.transfer,
          balance,
          savingRate,
          txCount: ps.txCount,
          expenseCount: ps.expenseCount,
          incomeCount: ps.incomeCount,
          avgExpenseTx: ps.expenseCount > 0 ? Math.round(ps.expense / ps.expenseCount) : 0,
          expenseSharePct: totalExpense > 0 ? Math.round((ps.expense / totalExpense) * 100) : 0,
          topCategory: topCatEntry ? topCatEntry[0] : '-',
          topCategoryAmount: topCatEntry ? topCatEntry[1] : 0,
          favoriteWallet: topWalletEntry ? topWalletEntry[0] : '-',
          totalTxAllTime: at.totalTxAllTime,
          lastTxDate: at.lastTxDate,
          goalsCount: at.goalsCount,
          goalsTotalSaved: at.goalsTotalSaved,
          openPayableCount: at.openPayableCount,
          openPayableAmount: at.openPayableAmount,
          openReceivableCount: at.openReceivableCount,
          openReceivableAmount: at.openReceivableAmount,
          recurringCount: at.recurringCount
        };
      })
      .sort((a, b) => {
        if (b.expense + b.savings !== a.expense + a.savings) return b.expense + b.savings - (a.expense + a.savings);
        if (b.totalTxAllTime !== a.totalTxAllTime) return b.totalTxAllTime - a.totalTxAllTime;
        return a.label.localeCompare(b.label);
      });

    return NextResponse.json({
      month,
      cycleStartDay,
      cycleRange,
      rangeMode,
      startDate,
      endDate,
      summary: {
        peopleCount: people.length,
        totalIncome,
        totalExpense,
        totalOperational,
        totalBills,
        totalSavings,
        totalBalance: totalIncome - (totalExpense + totalSavings),
        totalTxCount
      },
      people
    });
  } catch (err) {
    return NextResponse.json(
      { error: err.message || 'Gagal memuat daftar data per person.' },
      { status: 500 }
    );
  }
}
