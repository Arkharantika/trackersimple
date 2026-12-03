'use client';

import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { dispatch } from 'store';
import { openSnackbar } from 'store/slices/snackbar';
import {
  PeriodPreset,
  ROLES,
  RangeMode,
  RecurringItem,
  RoleId,
  RoleMeta,
  SavingsGoal,
  Transaction,
  TrendPoint,
  WALLETS,
  countDaysInclusive,
  formatDateDisplay,
  getCurrentCycleMonth,
  getCycleDateRange,
  getMonthDateRange,
  getMonthFullLabel,
  getTodayDate,
  getTodayMonth,
  normalizeCycleStartDay,
  normalizeRole,
  normalizeWallet,
  shiftDateDays
} from 'lib/constants';
import SettingsModal from 'components/paradisa/SettingsModal';

const ROLE_STORAGE_KEY = 'paradisa_active_role_v2';
const WALLET_STORAGE_KEY = 'paradisa_active_wallet_v2';

export interface RoleSummaryItem extends RoleMeta {
  income: number;
  expense: number;
  count: number;
}

export interface TrackerMetrics {
  income: number;
  expense: number;
  balance: number;
  roleSummary: RoleSummaryItem[];
  avgDailyExpense: number;
  projectedExpense: number;
  elapsedDays: number;
  totalRangeDays: number;
  isCurrentMonth: boolean;
  remainingDays: number;
  overBudgetCats: string[];
  pendingRecurringCount: number;
}

export interface FetchDashboardOptions {
  month?: string;
  rangeMode?: RangeMode;
  startDate?: string;
  endDate?: string;
}

export interface TrackerContextValue {
  month: string;
  cycleStartDay: number;
  cycleRange: { startDate: string; endDate: string };
  rangeMode: RangeMode;
  activePreset: PeriodPreset;
  rangeStart: string;
  rangeEnd: string;
  periodLabel: string;
  activeRole: RoleId;
  wallet: string;
  transactions: Transaction[];
  monthTransactions: Transaction[];
  feedTransactions: Transaction[];
  feedTotal: number;
  feedHasMore: boolean;
  loadingMore: boolean;
  budgetLimit: number;
  categoryLimits: Record<string, number>;
  prevMonthSummary: { income: number; expense: number; balance: number };
  trend: TrendPoint[];
  recurring: RecurringItem[];
  goals: SavingsGoal[];
  loading: boolean;
  dbError: string;
  exporting: boolean;
  metrics: TrackerMetrics;
  showSettingsModal: boolean;
  setShowSettingsModal: (open: boolean) => void;
  fetchDashboard: (opts?: FetchDashboardOptions, silent?: boolean) => Promise<void>;
  loadMoreFeed: () => Promise<void>;
  selectActiveRole: (role: RoleId) => void;
  selectWallet: (wallet: string) => void;
  changeMonth: (nextMonth: string) => void;
  selectPeriodPreset: (preset: PeriodPreset) => void;
  changeRangeStart: (val: string) => void;
  changeRangeEnd: (val: string) => void;
  saveCycleStartDay: (day: number) => Promise<void>;
  saveBudgetLimit: (limit: number) => Promise<void>;
  exportExcel: () => Promise<void>;
  notify: (message: string, severity?: 'success' | 'error' | 'info' | 'warning', title?: string) => void;
}

const TrackerContext = createContext<TrackerContextValue | null>(null);

export function TrackerProvider({ children }: { children: React.ReactNode }) {
  const [month, setMonth] = useState<string>(() => getTodayMonth());
  const [cycleStartDay, setCycleStartDay] = useState<number>(1);
  const [rangeMode, setRangeMode] = useState<RangeMode>('month');
  const [activePreset, setActivePreset] = useState<PeriodPreset>('month');
  const [rangeStart, setRangeStart] = useState<string>(() => getMonthDateRange(getTodayMonth()).startDate);
  const [rangeEnd, setRangeEnd] = useState<string>(() => getMonthDateRange(getTodayMonth()).endDate);
  const hasUserPickedMonthRef = useRef(false);

  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [monthTransactions, setMonthTransactions] = useState<Transaction[]>([]);
  const [feedTransactions, setFeedTransactions] = useState<Transaction[]>([]);
  const [feedTotal, setFeedTotal] = useState<number>(0);
  const [feedHasMore, setFeedHasMore] = useState<boolean>(false);
  const [loadingMore, setLoadingMore] = useState<boolean>(false);
  const [budgetLimit, setBudgetLimit] = useState<number>(0);
  const [categoryLimits, setCategoryLimits] = useState<Record<string, number>>({});
  const [prevMonthSummary, setPrevMonthSummary] = useState({ income: 0, expense: 0, balance: 0 });
  const [trend, setTrend] = useState<TrendPoint[]>([]);
  const [recurring, setRecurring] = useState<RecurringItem[]>([]);
  const [goals, setGoals] = useState<SavingsGoal[]>([]);

  const [loading, setLoading] = useState<boolean>(true);
  const [dbError, setDbError] = useState<string>('');
  const [exporting, setExporting] = useState<boolean>(false);

  const [activeRole, setActiveRole] = useState<RoleId>('Suami');
  const [wallet, setWallet] = useState<string>(WALLETS[0]);
  const [showSettingsModal, setShowSettingsModal] = useState<boolean>(false);

  const notify = useCallback(
    (message: string, severity: 'success' | 'error' | 'info' | 'warning' = 'success', title?: string) => {
      dispatch(
        openSnackbar({
          open: true,
          message,
          title: title || (severity === 'error' ? 'Terjadi Kesalahan' : severity === 'warning' ? 'Perhatian' : 'Berhasil'),
          description: message,
          variant: 'alert',
          alert: { color: severity },
          close: true
        })
      );
    },
    []
  );

  useEffect(() => {
    try {
      const savedRole = localStorage.getItem(ROLE_STORAGE_KEY);
      if (savedRole) setActiveRole(normalizeRole(savedRole, 'Suami'));
      const savedWallet = localStorage.getItem(WALLET_STORAGE_KEY);
      if (savedWallet) setWallet(normalizeWallet(savedWallet));
    } catch {
      // ignore
    }
  }, []);

  const fetchDashboard = useCallback(
    async (opts: FetchDashboardOptions = {}, silent = false) => {
      const targetMonth = opts.month ?? month;
      const targetMode = opts.rangeMode ?? rangeMode;
      const targetStart = opts.startDate ?? rangeStart;
      const targetEnd = opts.endDate ?? rangeEnd;

      const params = new URLSearchParams({ rangeMode: targetMode });
      if (hasUserPickedMonthRef.current || opts.month) {
        params.set('month', targetMonth);
      }
      if (targetMode === 'custom' && targetStart && targetEnd) {
        params.set('startDate', targetStart);
        params.set('endDate', targetEnd);
      }

      if (!silent) setLoading(true);
      try {
        const res = await fetch(`/api/dashboard?${params.toString()}`, { cache: 'no-store' });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Gagal memuat data.');

        const serverCycleDay = normalizeCycleStartDay(data.cycleStartDay);
        setCycleStartDay(serverCycleDay);
        if (data.month && data.month !== month && !hasUserPickedMonthRef.current) {
          setMonth(data.month);
        }
        if (targetMode === 'month' && data.cycleRange) {
          setRangeStart(data.cycleRange.startDate);
          setRangeEnd(data.cycleRange.endDate);
        }

        setTransactions(Array.isArray(data.transactions) ? data.transactions : []);
        setMonthTransactions(
          Array.isArray(data.monthTransactions)
            ? data.monthTransactions
            : Array.isArray(data.transactions)
              ? data.transactions
              : []
        );
        setFeedTransactions(Array.isArray(data.feedTransactions) ? data.feedTransactions : []);
        setFeedTotal(Number(data.feedTotal || 0));
        setFeedHasMore(Boolean(data.feedHasMore));
        setBudgetLimit(Number(data.budgetLimit || 0));
        setCategoryLimits(data.categoryLimits || {});
        setPrevMonthSummary(data.prevMonthSummary || { income: 0, expense: 0, balance: 0 });
        setTrend(Array.isArray(data.trend) ? data.trend : []);
        setRecurring(Array.isArray(data.recurring) ? data.recurring : []);
        setGoals(Array.isArray(data.goals) ? data.goals : []);
        setDbError('');
      } catch (err: any) {
        setDbError(err?.message || 'Gagal terhubung ke MongoDB.');
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [month, rangeMode, rangeStart, rangeEnd]
  );

  useEffect(() => {
    fetchDashboard();
  }, [fetchDashboard]);

  useEffect(() => {
    function handleVisibility() {
      if (document.visibilityState === 'visible') {
        fetchDashboard({}, true);
      }
    }
    document.addEventListener('visibilitychange', handleVisibility);
    return () => document.removeEventListener('visibilitychange', handleVisibility);
  }, [fetchDashboard]);

  const selectActiveRole = useCallback((nextRole: RoleId) => {
    setActiveRole(nextRole);
    try {
      localStorage.setItem(ROLE_STORAGE_KEY, nextRole);
    } catch {
      // ignore
    }
  }, []);

  const selectWallet = useCallback((nextWallet: string) => {
    setWallet(nextWallet);
    try {
      localStorage.setItem(WALLET_STORAGE_KEY, nextWallet);
    } catch {
      // ignore
    }
  }, []);

  const changeMonth = useCallback(
    (nextMonth: string) => {
      if (!nextMonth) return;
      hasUserPickedMonthRef.current = true;
      setMonth(nextMonth);
      setRangeMode('month');
      setActivePreset('month');
      const cr = getCycleDateRange(nextMonth, cycleStartDay);
      setRangeStart(cr.startDate);
      setRangeEnd(cr.endDate);
    },
    [cycleStartDay]
  );

  const selectPeriodPreset = useCallback(
    (preset: PeriodPreset) => {
      setActivePreset(preset);
      const today = getTodayDate();
      if (preset === 'month') {
        const cr = getCycleDateRange(month, cycleStartDay);
        setRangeMode('month');
        setRangeStart(cr.startDate);
        setRangeEnd(cr.endDate);
        return;
      }
      if (preset === '7d') {
        setRangeMode('custom');
        setRangeStart(shiftDateDays(today, -6));
        setRangeEnd(today);
        return;
      }
      if (preset === '30d') {
        setRangeMode('custom');
        setRangeStart(shiftDateDays(today, -29));
        setRangeEnd(today);
        return;
      }
      if (preset === 'all') {
        setRangeMode('all');
      }
    },
    [month, cycleStartDay]
  );

  const changeRangeStart = useCallback(
    (val: string) => {
      if (!val) return;
      setRangeMode('custom');
      setActivePreset('custom');
      setRangeStart(val);
      if (rangeEnd && val > rangeEnd) setRangeEnd(val);
    },
    [rangeEnd]
  );

  const changeRangeEnd = useCallback(
    (val: string) => {
      if (!val) return;
      setRangeMode('custom');
      setActivePreset('custom');
      setRangeEnd(val);
      if (rangeStart && val < rangeStart) setRangeStart(val);
    },
    [rangeStart]
  );

  const saveCycleStartDay = useCallback(
    async (newDay: number) => {
      const cleanDay = normalizeCycleStartDay(newDay);
      const res = await fetch('/api/settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ cycleStartDay: cleanDay, updatedBy: activeRole })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal menyimpan pengaturan awal bulan.');

      const nextActiveMonth = getCurrentCycleMonth(cleanDay);
      const nextRange = getCycleDateRange(nextActiveMonth, cleanDay);
      hasUserPickedMonthRef.current = true;
      setCycleStartDay(cleanDay);
      setMonth(nextActiveMonth);
      setRangeMode('month');
      setActivePreset('month');
      setRangeStart(nextRange.startDate);
      setRangeEnd(nextRange.endDate);
      await fetchDashboard(
        { month: nextActiveMonth, rangeMode: 'month', startDate: nextRange.startDate, endDate: nextRange.endDate },
        true
      );
      notify(
        `Awal bulan diatur ke tanggal ${cleanDay} (${formatDateDisplay(nextRange.startDate)} – ${formatDateDisplay(nextRange.endDate)}).`,
        'success',
        'Pengaturan Disimpan'
      );
    },
    [activeRole, fetchDashboard, notify]
  );

  const saveBudgetLimit = useCallback(
    async (limit: number) => {
      const res = await fetch('/api/budget', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ month, limit, updatedBy: activeRole })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal menyimpan target budget.');
      setBudgetLimit(limit);
      notify(limit > 0 ? 'Target pengeluaran bulanan berhasil disimpan.' : 'Target pengeluaran bulanan dihapus.', 'success');
    },
    [month, activeRole, notify]
  );

  const loadMoreFeed = useCallback(async () => {
    if (loadingMore || !feedHasMore) return;
    setLoadingMore(true);
    try {
      const res = await fetch(`/api/transactions?scope=all&skip=${feedTransactions.length}&limit=80`, {
        cache: 'no-store'
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal memuat transaksi lainnya.');
      const nextItems: Transaction[] = Array.isArray(data.transactions) ? data.transactions : [];
      setFeedTransactions((prev) => {
        const seen = new Set(prev.map((x) => x.id));
        const merged = [...prev];
        nextItems.forEach((item) => {
          if (!seen.has(item.id)) merged.push(item);
        });
        return merged;
      });
      setFeedTotal(Number(data.total || 0));
      setFeedHasMore(Boolean(data.hasMore));
    } catch (err: any) {
      notify(err?.message || 'Gagal memuat transaksi lebih lama.', 'error');
    } finally {
      setLoadingMore(false);
    }
  }, [loadingMore, feedHasMore, feedTransactions.length, notify]);

  const exportExcel = useCallback(async () => {
    if (exporting) return;
    if (!transactions.length && !goals.length) {
      notify('Belum ada data pada periode ini untuk di-export.', 'warning', 'Data Kosong');
      return;
    }

    setExporting(true);
    try {
      const params = new URLSearchParams({ month, rangeMode });
      let fileSuffix = month;
      if (rangeMode === 'all') {
        fileSuffix = 'semua-waktu';
      } else if (rangeMode === 'custom' && rangeStart && rangeEnd) {
        params.set('startDate', rangeStart);
        params.set('endDate', rangeEnd);
        fileSuffix = `${rangeStart}_sd_${rangeEnd}`;
      }

      const res = await fetch(`/api/export?${params.toString()}`, { cache: 'no-store' });
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || 'Gagal membuat file Excel.');
      }

      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `paradisaland-keuangan-${fileSuffix}.xlsx`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      notify('Laporan Excel (4 sheet) berhasil diunduh.', 'success', 'Export Berhasil');
    } catch (err: any) {
      notify(err?.message || 'Gagal export Excel.', 'error');
    } finally {
      setExporting(false);
    }
  }, [exporting, transactions.length, goals.length, month, rangeMode, rangeStart, rangeEnd, notify]);

  const cycleRange = useMemo(() => getCycleDateRange(month, cycleStartDay), [month, cycleStartDay]);

  const periodLabel = useMemo(() => {
    if (rangeMode === 'all') return 'Semua Waktu';
    if (rangeMode === 'custom' && rangeStart && rangeEnd) {
      return `${formatDateDisplay(rangeStart)} – ${formatDateDisplay(rangeEnd)}`;
    }
    if (cycleStartDay > 1) {
      return `${getMonthFullLabel(month)} (${formatDateDisplay(cycleRange.startDate)} – ${formatDateDisplay(cycleRange.endDate)})`;
    }
    return getMonthFullLabel(month);
  }, [rangeMode, rangeStart, rangeEnd, month, cycleStartDay, cycleRange]);

  const metrics: TrackerMetrics = useMemo(() => {
    let income = 0;
    let expense = 0;
    const byCatMonth: Record<string, number> = {};
    const byRole: Record<RoleId, RoleSummaryItem> = {
      Suami: { ...ROLES[0], income: 0, expense: 0, count: 0 },
      Istri: { ...ROLES[1], income: 0, expense: 0, count: 0 },
      Anak: { ...ROLES[2], income: 0, expense: 0, count: 0 }
    };

    transactions.forEach((tx) => {
      const rKey: RoleId = byRole[tx.role] ? tx.role : 'Suami';
      byRole[rKey].count += 1;
      if (tx.type === 'income') {
        income += tx.amount;
        byRole[rKey].income += tx.amount;
      } else {
        expense += tx.amount;
        byRole[rKey].expense += tx.amount;
      }
    });

    monthTransactions.forEach((tx) => {
      if (tx.type === 'expense') {
        byCatMonth[tx.category] = (byCatMonth[tx.category] || 0) + tx.amount;
      }
    });

    const todayStr = getTodayDate();
    const isCurrentMonth =
      rangeMode === 'month' && todayStr >= cycleRange.startDate && todayStr <= cycleRange.endDate;

    let totalRangeDays = countDaysInclusive(cycleRange.startDate, cycleRange.endDate);
    let elapsedDays = totalRangeDays;
    let remainingDays = 0;

    if (rangeMode === 'month') {
      elapsedDays = isCurrentMonth ? countDaysInclusive(cycleRange.startDate, todayStr) : totalRangeDays;
      remainingDays = isCurrentMonth ? countDaysInclusive(todayStr, cycleRange.endDate) : 0;
    } else if (rangeMode === 'custom' && rangeStart && rangeEnd) {
      totalRangeDays = countDaysInclusive(rangeStart, rangeEnd);
      const effectiveEnd = rangeEnd > todayStr && rangeStart <= todayStr ? todayStr : rangeEnd;
      elapsedDays = countDaysInclusive(rangeStart, effectiveEnd);
      remainingDays = rangeEnd >= todayStr ? countDaysInclusive(todayStr, rangeEnd) : 0;
    } else if (rangeMode === 'all') {
      const dates = transactions
        .map((t) => t.date)
        .filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d))
        .sort();
      elapsedDays = dates.length >= 2 ? countDaysInclusive(dates[0], dates[dates.length - 1]) : 1;
      totalRangeDays = elapsedDays;
    }

    const avgDailyExpense = Math.round(expense / Math.max(1, elapsedDays));
    const projectedExpense = isCurrentMonth ? avgDailyExpense * totalRangeDays : expense;

    const overBudgetCats = Object.entries(categoryLimits)
      .filter(([cat, lim]) => lim > 0 && (byCatMonth[cat] || 0) > lim)
      .map(([cat]) => cat);

    const loggedRecSet = new Set(monthTransactions.map((t) => t.recurringId).filter(Boolean));
    const pendingRecurringCount = recurring.filter((r) => !loggedRecSet.has(r.id)).length;

    return {
      income,
      expense,
      balance: income - expense,
      roleSummary: Object.values(byRole),
      avgDailyExpense,
      projectedExpense,
      elapsedDays,
      totalRangeDays,
      isCurrentMonth,
      remainingDays,
      overBudgetCats,
      pendingRecurringCount
    };
  }, [transactions, monthTransactions, rangeMode, rangeStart, rangeEnd, cycleRange, categoryLimits, recurring]);

  const value: TrackerContextValue = {
    month,
    cycleStartDay,
    cycleRange,
    rangeMode,
    activePreset,
    rangeStart,
    rangeEnd,
    periodLabel,
    activeRole,
    wallet,
    transactions,
    monthTransactions,
    feedTransactions,
    feedTotal,
    feedHasMore,
    loadingMore,
    budgetLimit,
    categoryLimits,
    prevMonthSummary,
    trend,
    recurring,
    goals,
    loading,
    dbError,
    exporting,
    metrics,
    showSettingsModal,
    setShowSettingsModal,
    fetchDashboard,
    loadMoreFeed,
    selectActiveRole,
    selectWallet,
    changeMonth,
    selectPeriodPreset,
    changeRangeStart,
    changeRangeEnd,
    saveCycleStartDay,
    saveBudgetLimit,
    exportExcel,
    notify
  };

  return (
    <TrackerContext.Provider value={value}>
      {children}
      <SettingsModal
        open={showSettingsModal}
        cycleStartDay={cycleStartDay}
        onSave={saveCycleStartDay}
        onClose={() => setShowSettingsModal(false)}
      />
    </TrackerContext.Provider>
  );
}

export function useTracker(): TrackerContextValue {
  const ctx = useContext(TrackerContext);
  if (!ctx) throw new Error('useTracker must be used within TrackerProvider');
  return ctx;
}
