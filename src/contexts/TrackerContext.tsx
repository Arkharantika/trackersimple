'use client';

import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { dispatch } from 'store';
import { openSnackbar } from 'store/slices/snackbar';
import {
  AuthUser,
  CATEGORIES,
  CategoryItem,
  CategoryType,
  DEFAULT_BUDGET_PRESETS,
  DEFAULT_MASTER_ITEMS_SEED,
  DEFAULT_SAVING_PRESETS,
  DEFAULT_TRANSACTION_TYPES_SEED,
  DebtItem,
  MasterItem,
  MasterItemGroup,
  PeriodPreset,
  PresetSettings,
  QUICK_AMOUNTS,
  RangeMode,
  RecurringItem,
  ResolvedTxTypeInfo,
  RoleMeta,
  SavingsGoal,
  Transaction,
  TransactionTypeItem,
  TrendPoint,
  WALLETS,
  WalletBalance,
  WalletItem,
  buildTypeMap,
  countDaysInclusive,
  diffDaysFromToday,
  formatDateDisplay,
  getCurrentCycleMonth,
  getCycleDateRange,
  getMonthDateRange,
  getMonthFullLabel,
  getRoleMeta,
  getTodayDate,
  getTodayMonth,
  normalizeCycleStartDay,
  normalizePresetAmounts,
  normalizeWallet,
  resolveTxTypeInfo,
  resolveWalletTypeLabel,
  shiftDateDays
} from 'lib/constants';
import SettingsModal from 'components/paradisa/SettingsModal';

const WALLET_STORAGE_KEY = 'paradisa_active_wallet_v2';

export interface RoleSummaryItem extends RoleMeta {
  income: number;
  expense: number;
  count: number;
}

export interface TypeSummaryItem {
  key: string;
  name: string;
  direction: 'out' | 'in';
  includeInDailyAvg: boolean;
  isSaving: boolean;
  color: string;
  amount: number;
  count: number;
}

export interface TrackerMetrics {
  income: number;
  expense: number;
  operationalExpense: number;
  billsTotal: number;
  savingsTotal: number;
  totalOutflow: number;
  transfer: number;
  balance: number;
  savingRate: number;
  monthExpense: number;
  monthIncome: number;
  typeSummary: TypeSummaryItem[];
  roleSummary: RoleSummaryItem[];
  avgDailyExpense: number;
  projectedExpense: number;
  elapsedDays: number;
  totalRangeDays: number;
  isCurrentMonth: boolean;
  remainingDays: number;
  overBudgetCats: string[];
  pendingRecurringCount: number;
  pendingRecurringAmount: number;
  totalWalletBalance: number;
  totalSavingBalance: number;
  totalSavingTarget: number;
  totalPayableOpen: number;
  totalReceivableOpen: number;
  overdueDebtCount: number;
  netWorth: number;
}

export interface FetchDashboardOptions {
  month?: string;
  rangeMode?: RangeMode;
  startDate?: string;
  endDate?: string;
}

export interface TrackerContextValue {
  currentUser: AuthUser | null;
  authChecked: boolean;
  users: AuthUser[];
  transactionTypes: TransactionTypeItem[];
  activeTransactionTypes: TransactionTypeItem[];
  typeMap: Record<string, TransactionTypeItem>;
  getTypeInfo: (typeKey: string) => ResolvedTxTypeInfo;
  getCategoriesForType: (typeKey: CategoryType) => CategoryItem[];
  categories: CategoryItem[];
  wallets: WalletItem[];
  walletBalances: WalletBalance[];
  masterItems: MasterItem[];
  getMasterItems: (group: MasterItemGroup, includeInactive?: boolean) => MasterItem[];
  walletTypes: MasterItem[];
  savingCategories: MasterItem[];
  debtCategories: MasterItem[];
  masterTags: MasterItem[];
  rolePresets: MasterItem[];
  getWalletTypeLabel: (typeKey: string) => string;
  presets: PresetSettings;
  savePresets: (next: Partial<PresetSettings>) => Promise<void>;
  availableTags: string[];
  activeExpenseCategories: CategoryItem[];
  activeIncomeCategories: CategoryItem[];
  activeWallets: WalletItem[];
  roleOptions: RoleMeta[];
  getSubCategoriesFor: (type: CategoryType, categoryName: string) => string[];
  month: string;
  cycleStartDay: number;
  cycleRange: { startDate: string; endDate: string };
  rangeMode: RangeMode;
  activePreset: PeriodPreset;
  rangeStart: string;
  rangeEnd: string;
  periodLabel: string;
  activeRole: string;
  wallet: string;
  transactions: Transaction[];
  monthTransactions: Transaction[];
  feedTransactions: Transaction[];
  feedTotal: number;
  feedHasMore: boolean;
  loadingMore: boolean;
  budgetLimit: number;
  categoryLimits: Record<string, number>;
  prevMonthSummary: {
    income: number;
    expense: number;
    operationalExpense?: number;
    bills?: number;
    savings?: number;
    balance: number;
  };
  trend: TrendPoint[];
  recurring: RecurringItem[];
  goals: SavingsGoal[];
  debts: DebtItem[];
  loading: boolean;
  dbError: string;
  exporting: boolean;
  metrics: TrackerMetrics;
  showSettingsModal: boolean;
  setShowSettingsModal: (open: boolean) => void;
  loginWithPin: (pin: string) => Promise<AuthUser>;
  logout: () => Promise<void>;
  fetchDashboard: (opts?: FetchDashboardOptions, silent?: boolean) => Promise<void>;
  loadMoreFeed: () => Promise<void>;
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
  const pathname = usePathname();
  const router = useRouter();
  const isLoginPage = pathname === '/login';

  const [currentUser, setCurrentUser] = useState<AuthUser | null>(null);
  const [authChecked, setAuthChecked] = useState<boolean>(false);
  const [users, setUsers] = useState<AuthUser[]>([]);
  const [transactionTypes, setTransactionTypes] = useState<TransactionTypeItem[]>([]);
  const [categories, setCategories] = useState<CategoryItem[]>([]);
  const [wallets, setWallets] = useState<WalletItem[]>([]);
  const [walletBalances, setWalletBalances] = useState<WalletBalance[]>([]);
  const [masterItems, setMasterItems] = useState<MasterItem[]>([]);
  const [presets, setPresets] = useState<PresetSettings>({
    quickAmounts: QUICK_AMOUNTS,
    savingPresets: DEFAULT_SAVING_PRESETS,
    budgetPresets: DEFAULT_BUDGET_PRESETS
  });
  const [availableTags, setAvailableTags] = useState<string[]>([]);

  const [month, setMonth] = useState<string>(() => getTodayMonth());
  const [cycleStartDay, setCycleStartDay] = useState<number>(1);
  const [rangeMode, setRangeMode] = useState<RangeMode>('month');
  const [activePreset, setActivePreset] = useState<PeriodPreset>('month');
  const [rangeStart, setRangeStart] = useState<string>(() => getMonthDateRange(getTodayMonth()).startDate);
  const [rangeEnd, setRangeEnd] = useState<string>(() => getMonthDateRange(getTodayMonth()).endDate);
  const hasUserPickedMonthRef = useRef(false);
  const skipNextAutoFetchRef = useRef(false);
  const abortRef = useRef<AbortController | null>(null);
  const reqSeqRef = useRef(0);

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
  const [debts, setDebts] = useState<DebtItem[]>([]);

  const [loading, setLoading] = useState<boolean>(true);
  const [dbError, setDbError] = useState<string>('');
  const [exporting, setExporting] = useState<boolean>(false);

  const [wallet, setWallet] = useState<string>(WALLETS[0]);
  const [showSettingsModal, setShowSettingsModal] = useState<boolean>(false);

  const activeRole = currentUser?.role || 'Anggota';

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

      if (abortRef.current) {
        abortRef.current.abort();
      }
      const controller = new AbortController();
      abortRef.current = controller;
      const seq = ++reqSeqRef.current;

      if (!silent) setLoading(true);
      try {
        const res = await fetch(`/api/dashboard?${params.toString()}`, {
          cache: 'no-store',
          signal: controller.signal
        });

        if (res.status === 401) {
          if (seq !== reqSeqRef.current) return;
          setCurrentUser(null);
          setAuthChecked(true);
          setLoading(false);
          if (pathname !== '/login') {
            router.replace('/login');
          }
          return;
        }

        const data = await res.json();
        if (seq !== reqSeqRef.current) return;
        if (!res.ok) throw new Error(data.error || 'Gagal memuat data.');

        if (data.currentUser) setCurrentUser(data.currentUser);
        setAuthChecked(true);
        setUsers(Array.isArray(data.users) ? data.users : []);
        setTransactionTypes(Array.isArray(data.transactionTypes) ? data.transactionTypes : []);
        setCategories(Array.isArray(data.categories) ? data.categories : []);
        setWallets(Array.isArray(data.wallets) ? data.wallets : []);
        setWalletBalances(Array.isArray(data.walletBalances) ? data.walletBalances : []);
        setMasterItems(Array.isArray(data.masterItems) ? data.masterItems : []);
        if (data.presets && typeof data.presets === 'object') {
          setPresets({
            quickAmounts: normalizePresetAmounts(data.presets.quickAmounts, QUICK_AMOUNTS),
            savingPresets: normalizePresetAmounts(data.presets.savingPresets, DEFAULT_SAVING_PRESETS),
            budgetPresets: normalizePresetAmounts(data.presets.budgetPresets, DEFAULT_BUDGET_PRESETS)
          });
        }
        setAvailableTags(Array.isArray(data.availableTags) ? data.availableTags : []);

        const serverCycleDay = normalizeCycleStartDay(data.cycleStartDay);
        setCycleStartDay(serverCycleDay);

        let stateSynced = false;
        if (data.month && data.month !== month && !hasUserPickedMonthRef.current) {
          stateSynced = true;
          setMonth(data.month);
        }
        if (
          targetMode === 'month' &&
          data.cycleRange &&
          (data.cycleRange.startDate !== rangeStart || data.cycleRange.endDate !== rangeEnd)
        ) {
          stateSynced = true;
          setRangeStart(data.cycleRange.startDate);
          setRangeEnd(data.cycleRange.endDate);
        }
        if (stateSynced) {
          skipNextAutoFetchRef.current = true;
        }

        const activeWalletsList: WalletItem[] = Array.isArray(data.wallets)
          ? data.wallets.filter((w: WalletItem) => w.active !== false)
          : [];
        if (activeWalletsList.length > 0) {
          setWallet((prev) =>
            activeWalletsList.some((w) => w.name === prev) ? prev : activeWalletsList[0].name
          );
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
        setDebts(Array.isArray(data.debts) ? data.debts : []);
        setDbError('');
      } catch (err: any) {
        if (err?.name === 'AbortError') return;
        if (seq !== reqSeqRef.current) return;
        setAuthChecked(true);
        setDbError(err?.message || 'Gagal terhubung ke MongoDB.');
      } finally {
        if (seq === reqSeqRef.current && !silent) {
          setLoading(false);
        }
      }
    },
    [month, rangeMode, rangeStart, rangeEnd, pathname, router]
  );

  useEffect(() => {
    if (isLoginPage) {
      setLoading(false);
      return;
    }
    if (skipNextAutoFetchRef.current) {
      skipNextAutoFetchRef.current = false;
      return;
    }
    fetchDashboard();
  }, [fetchDashboard, isLoginPage]);

  useEffect(() => {
    if (isLoginPage) return;
    function handleVisibility() {
      if (document.visibilityState === 'visible') {
        fetchDashboard({}, true);
      }
    }
    document.addEventListener('visibilitychange', handleVisibility);
    return () => document.removeEventListener('visibilitychange', handleVisibility);
  }, [fetchDashboard, isLoginPage]);

  const loginWithPin = useCallback(async (pin: string): Promise<AuthUser> => {
    const res = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ pin })
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'PIN salah.');
    }
    setCurrentUser(data.user);
    setAuthChecked(true);
    return data.user as AuthUser;
  }, []);

  const logout = useCallback(async () => {
    try {
      await fetch('/api/auth/logout', { method: 'POST' });
    } catch {
      // ignore
    }
    setCurrentUser(null);
    setAuthChecked(true);
    setTransactions([]);
    setMonthTransactions([]);
    setFeedTransactions([]);
    notify('Anda telah keluar dari akun.', 'info', 'Keluar');
    router.replace('/login');
  }, [notify, router]);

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
        body: JSON.stringify({ cycleStartDay: cleanDay, updatedBy: currentUser?.name || activeRole })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal menyimpan pengaturan awal bulan.');

      const nextActiveMonth = getCurrentCycleMonth(cleanDay);
      const nextRange = getCycleDateRange(nextActiveMonth, cleanDay);
      hasUserPickedMonthRef.current = true;
      skipNextAutoFetchRef.current = true;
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
    [activeRole, currentUser?.name, fetchDashboard, notify]
  );

  const savePresets = useCallback(
    async (next: Partial<PresetSettings>) => {
      const res = await fetch('/api/settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...next, updatedBy: currentUser?.name || activeRole })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal menyimpan preset nominal.');
      setPresets({
        quickAmounts: normalizePresetAmounts(data.quickAmounts, QUICK_AMOUNTS),
        savingPresets: normalizePresetAmounts(data.savingPresets, DEFAULT_SAVING_PRESETS),
        budgetPresets: normalizePresetAmounts(data.budgetPresets, DEFAULT_BUDGET_PRESETS)
      });
      notify('Preset nominal cepat berhasil diperbarui.', 'success', 'Preset Disimpan');
    },
    [activeRole, currentUser?.name, notify]
  );

  const saveBudgetLimit = useCallback(
    async (limit: number) => {
      const res = await fetch('/api/budget', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ month, limit, updatedBy: currentUser?.name || activeRole })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal menyimpan target budget.');
      setBudgetLimit(limit);
      notify(limit > 0 ? 'Target pengeluaran bulanan berhasil disimpan.' : 'Target pengeluaran bulanan dihapus.', 'success');
    },
    [month, activeRole, currentUser?.name, notify]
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
    if (!transactions.length && !goals.length && !debts.length) {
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
      notify('Laporan Excel lengkap (6 sheet) berhasil diunduh.', 'success', 'Export Berhasil');
    } catch (err: any) {
      notify(err?.message || 'Gagal export Excel.', 'error');
    } finally {
      setExporting(false);
    }
  }, [exporting, transactions.length, goals.length, debts.length, month, rangeMode, rangeStart, rangeEnd, notify]);

  const activeTransactionTypes = useMemo(() => {
    const list = transactionTypes.filter((t) => t.active !== false);
    if (list.length > 0) return list;
    return DEFAULT_TRANSACTION_TYPES_SEED.map((t, idx) => ({
      id: `fallback-type-${idx}`,
      ...t,
      active: true
    }));
  }, [transactionTypes]);

  const typeMap = useMemo(() => buildTypeMap(transactionTypes), [transactionTypes]);

  const getTypeInfo = useCallback(
    (typeKey: string): ResolvedTxTypeInfo => resolveTxTypeInfo(typeKey, typeMap),
    [typeMap]
  );

  const getCategoriesForType = useCallback(
    (typeKey: CategoryType): CategoryItem[] => {
      const list = categories.filter((c) => c.type === typeKey && c.active !== false);
      if (list.length > 0) return list;
      const fallbackNames = CATEGORIES[typeKey];
      if (Array.isArray(fallbackNames) && fallbackNames.length > 0) {
        return fallbackNames.map((name, idx) => ({
          id: `fallback-${typeKey}-${idx}`,
          type: typeKey,
          name,
          color: typeKey === 'income' ? '#2E7D5B' : '#602626',
          subCategories: [],
          sortOrder: idx + 1,
          active: true
        }));
      }
      return [];
    },
    [categories]
  );

  const activeExpenseCategories = useMemo(() => getCategoriesForType('expense'), [getCategoriesForType]);

  const activeIncomeCategories = useMemo(() => getCategoriesForType('income'), [getCategoriesForType]);

  const activeWallets = useMemo(() => {
    const list = wallets.filter((w) => w.active !== false);
    if (list.length > 0) return list;
    return WALLETS.map((name, idx) => ({
      id: `fallback-w-${idx}`,
      name,
      type: 'other' as const,
      initialBalance: 0,
      color: '#2370AA',
      sortOrder: idx + 1,
      active: true
    }));
  }, [wallets]);

  const getSubCategoriesFor = useCallback(
    (type: CategoryType, categoryName: string): string[] => {
      const found = categories.find(
        (c) => c.type === type && c.name.toLowerCase() === String(categoryName || '').toLowerCase()
      );
      return found?.subCategories || [];
    },
    [categories]
  );

  const getMasterItems = useCallback(
    (group: MasterItemGroup, includeInactive = false): MasterItem[] => {
      const fromDb = masterItems.filter((item) => item.group === group && (includeInactive || item.active !== false));
      if (fromDb.length > 0 || group === 'tag') return fromDb;
      return DEFAULT_MASTER_ITEMS_SEED.filter((s) => s.group === group).map((s, idx) => ({
        id: `fallback-${group}-${idx}`,
        ...s,
        active: true
      }));
    },
    [masterItems]
  );

  const walletTypes = useMemo(() => getMasterItems('wallet_type'), [getMasterItems]);
  const savingCategories = useMemo(() => getMasterItems('saving_category'), [getMasterItems]);
  const debtCategories = useMemo(() => getMasterItems('debt_category'), [getMasterItems]);
  const masterTags = useMemo(() => getMasterItems('tag'), [getMasterItems]);
  const rolePresets = useMemo(() => getMasterItems('role_preset'), [getMasterItems]);

  const getWalletTypeLabel = useCallback(
    (typeKey: string) => resolveWalletTypeLabel(typeKey, getMasterItems('wallet_type', true)),
    [getMasterItems]
  );

  // Role dinamis HANYA dari user terdaftar & role yang benar-benar tercatat di transaksi (tanpa paksa hardcoded lama)
  const roleOptions = useMemo(() => {
    const map = new Map<string, RoleMeta>();
    users
      .filter((u) => u.active !== false)
      .forEach((u) => {
        const key = u.role.toLowerCase();
        if (!map.has(key)) map.set(key, getRoleMeta(u.role, users));
      });
    [...transactions, ...feedTransactions].forEach((tx) => {
      const key = tx.role.toLowerCase();
      if (!map.has(key)) map.set(key, getRoleMeta(tx.role, users));
    });
    return Array.from(map.values());
  }, [users, transactions, feedTransactions]);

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
    let operationalExpense = 0;
    let billsTotal = 0;
    let savingsTotal = 0;
    let transfer = 0;
    let monthExpense = 0;
    let monthIncome = 0;
    const byCatMonth: Record<string, number> = {};
    const byRole = new Map<string, RoleSummaryItem>();
    const byType = new Map<string, TypeSummaryItem>();

    activeTransactionTypes.forEach((t) => {
      byType.set(t.key, {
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

    // Hanya inisialisasi role dari user aktif (tidak memunculkan role kosong yang tidak terdaftar)
    users
      .filter((u) => u.active !== false)
      .forEach((u) => {
        const key = u.role.toLowerCase();
        if (!byRole.has(key)) {
          byRole.set(key, { ...getRoleMeta(u.role, users), income: 0, expense: 0, count: 0 });
        }
      });

    transactions.forEach((tx) => {
      const key = tx.role.toLowerCase();
      if (!byRole.has(key)) {
        byRole.set(key, { ...getRoleMeta(tx.role, users), income: 0, expense: 0, count: 0 });
      }
      const entry = byRole.get(key)!;
      entry.count += 1;

      const tInfo = resolveTxTypeInfo(tx.type, typeMap);
      if (tInfo.isTransfer) {
        transfer += tx.amount;
        return;
      }

      if (!byType.has(tInfo.key)) {
        byType.set(tInfo.key, {
          key: tInfo.key,
          name: tInfo.name,
          direction: tInfo.direction as 'out' | 'in',
          includeInDailyAvg: tInfo.includeInDailyAvg,
          isSaving: tInfo.isSaving,
          color: tInfo.color,
          amount: 0,
          count: 0
        });
      }
      const tEntry = byType.get(tInfo.key)!;
      tEntry.amount += tx.amount;
      tEntry.count += 1;

      if (tInfo.direction === 'in') {
        income += tx.amount;
        entry.income += tx.amount;
      } else if (tInfo.isSaving) {
        savingsTotal += tx.amount;
      } else if (tInfo.includeInDailyAvg) {
        operationalExpense += tx.amount;
        entry.expense += tx.amount;
      } else {
        billsTotal += tx.amount;
        entry.expense += tx.amount;
      }
    });

    monthTransactions.forEach((tx) => {
      const tInfo = resolveTxTypeInfo(tx.type, typeMap);
      if (tInfo.isTransfer) return;
      if (tInfo.direction === 'in') {
        monthIncome += tx.amount;
      } else if (!tInfo.isSaving) {
        monthExpense += tx.amount;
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

    const expense = operationalExpense + billsTotal;
    const totalOutflow = expense + savingsTotal;
    // Rata-rata harian & proyeksi murni dari Pengeluaran Operasional (exclude Bills & Savings!)
    const avgDailyExpense = Math.round(operationalExpense / Math.max(1, elapsedDays));
    const projectedExpense = isCurrentMonth ? avgDailyExpense * totalRangeDays : operationalExpense;

    const overBudgetCats = Object.entries(categoryLimits)
      .filter(([cat, lim]) => lim > 0 && (byCatMonth[cat] || 0) > lim)
      .map(([cat]) => cat);

    const loggedRecSet = new Set(monthTransactions.map((t) => t.recurringId).filter(Boolean));
    const pendingRecs = recurring.filter((r) => !loggedRecSet.has(r.id));
    const pendingRecurringCount = pendingRecs.length;
    const pendingRecurringAmount = pendingRecs
      .filter((r) => resolveTxTypeInfo(r.type, typeMap).direction === 'out')
      .reduce((acc, r) => acc + r.amount, 0);

    const totalWalletBalance = walletBalances
      .filter((wb) => wb.active)
      .reduce((acc, wb) => acc + wb.balance, 0);

    const totalSavingBalance = goals.reduce((acc, g) => acc + g.currentAmount, 0);
    const totalSavingTarget = goals.reduce((acc, g) => acc + g.targetAmount, 0);

    let totalPayableOpen = 0;
    let totalReceivableOpen = 0;
    let overdueDebtCount = 0;
    debts.forEach((d) => {
      if (d.status !== 'open') return;
      const remain = Math.max(0, d.totalAmount - d.paidAmount);
      if (d.type === 'receivable') totalReceivableOpen += remain;
      else totalPayableOpen += remain;
      const diff = diffDaysFromToday(d.dueDate);
      if (diff !== null && diff <= 7) overdueDebtCount += 1;
    });

    const netWorth = totalWalletBalance + totalSavingBalance + totalReceivableOpen - totalPayableOpen;
    const balance = income - totalOutflow;
    const savingRate = income > 0 ? Math.round(((income - expense) / income) * 100) : 0;

    return {
      income,
      expense,
      operationalExpense,
      billsTotal,
      savingsTotal,
      totalOutflow,
      transfer,
      balance,
      savingRate,
      monthExpense,
      monthIncome,
      typeSummary: Array.from(byType.values()),
      roleSummary: Array.from(byRole.values()),
      avgDailyExpense,
      projectedExpense,
      elapsedDays,
      totalRangeDays,
      isCurrentMonth,
      remainingDays,
      overBudgetCats,
      pendingRecurringCount,
      pendingRecurringAmount,
      totalWalletBalance,
      totalSavingBalance,
      totalSavingTarget,
      totalPayableOpen,
      totalReceivableOpen,
      overdueDebtCount,
      netWorth
    };
  }, [
    transactions,
    monthTransactions,
    activeTransactionTypes,
    typeMap,
    rangeMode,
    rangeStart,
    rangeEnd,
    cycleRange,
    categoryLimits,
    recurring,
    users,
    walletBalances,
    goals,
    debts
  ]);

  const value: TrackerContextValue = {
    currentUser,
    authChecked,
    users,
    transactionTypes,
    activeTransactionTypes,
    typeMap,
    getTypeInfo,
    getCategoriesForType,
    categories,
    wallets,
    walletBalances,
    masterItems,
    getMasterItems,
    walletTypes,
    savingCategories,
    debtCategories,
    masterTags,
    rolePresets,
    getWalletTypeLabel,
    presets,
    savePresets,
    availableTags,
    activeExpenseCategories,
    activeIncomeCategories,
    activeWallets,
    roleOptions,
    getSubCategoriesFor,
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
    debts,
    loading,
    dbError,
    exporting,
    metrics,
    showSettingsModal,
    setShowSettingsModal,
    loginWithPin,
    logout,
    fetchDashboard,
    loadMoreFeed,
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
      {currentUser && (
        <SettingsModal
          open={showSettingsModal}
          cycleStartDay={cycleStartDay}
          onSave={saveCycleStartDay}
          onClose={() => setShowSettingsModal(false)}
        />
      )}
    </TrackerContext.Provider>
  );
}

export function useTracker(): TrackerContextValue {
  const ctx = useContext(TrackerContext);
  if (!ctx) throw new Error('useTracker must be used within TrackerProvider');
  return ctx;
}
