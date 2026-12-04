'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import dynamic from 'next/dynamic';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import CircularProgress from '@mui/material/CircularProgress';
import IconButton from '@mui/material/IconButton';
import Stack from '@mui/material/Stack';
import Tooltip from '@mui/material/Tooltip';
import Typography from '@mui/material/Typography';
import {
  ArrowCounterClockwise as IconReset,
  ArrowDownLeft as IconIncome,
  ArrowUpRight as IconExpense,
  CalendarBlank as IconCalendar,
  ChartBar as IconChartBar,
  ChartLineUp as IconLineUp,
  ChartPieSlice as IconChart,
  Check as IconCheck,
  DownloadSimple as IconDownload,
  Fire as IconFire,
  Funnel as IconFunnel,
  PencilSimple as IconPencil,
  Repeat as IconRepeat,
  Sparkle as IconSparkle,
  Tag as IconTag,
  UsersThree as IconUsers,
  Wallet as IconWallet
} from '@phosphor-icons/react';

import PageHeader from 'ui-component/extended/PageHeader';
import { FormSection, FormStack } from 'ui-component/extended/FormLayout';
import Field from 'ui-component/extended/Field';
import StatusPill from 'ui-component/extended/StatusPill';
import LippoTabs, { LippoTabPanel } from 'ui-component/extended/LippoTabs';
import LippoAlert from 'ui-component/extended/LippoAlert';
import EmptyState from 'ui-component/extended/EmptyState';
import { LippoLinearProgress } from 'ui-component/extended/LippoProgress';
import EditTransactionModal, { EditTransactionPayload } from 'components/paradisa/EditTransactionModal';
import useConfig from 'hooks/useConfig';
import { useTracker } from 'contexts/TrackerContext';
import {
  RangeMode,
  StatusPillType,
  Transaction,
  TransactionTypeItem,
  canUserModifyTransaction,
  formatCompactRupiah,
  formatDateDisplay,
  formatRupiah,
  getMonthFullLabel,
  getMonthShortLabel,
  getTodayDate,
  shiftDateDays
} from 'lib/constants';
import { ThemeMode } from 'types/config';

const Chart = dynamic(() => import('react-apexcharts'), { ssr: false });

type AnalyticsPreset = 'month' | '7d' | '30d' | '90d' | 'ytd' | 'all' | 'custom';
type AnalyticsTab = 'overview' | 'categories' | 'users';

interface AnalyticsMember {
  key: string;
  label: string;
  role: string;
  isAdmin: boolean;
  statusType: StatusPillType;
}

interface AnalyticsCategoryRow {
  category: string;
  amount: number;
  count: number;
  pct: number;
  color: string;
  subList: { sub: string; amount: number; pct: number }[];
}

interface AnalyticsDailyPoint {
  date: string;
  label: string;
  income: number;
  expense: number;
  cumulativeNet: number;
}

interface AnalyticsWeekdayRow {
  dayIndex: number;
  label: string;
  total: number;
  avgPerActiveDay: number;
  activeDays: number;
}

interface AnalyticsFrequentRow {
  label: string;
  category: string;
  count: number;
  total: number;
}

interface AnalyticsBudgetRow {
  category: string;
  limit: number;
  spent: number;
  pct: number;
}

interface AnalyticsUserRow extends AnalyticsMember {
  income: number;
  expense: number;
  transfer: number;
  balance: number;
  savingRate: number;
  count: number;
  expenseCount: number;
  avgExpenseTx: number;
  expenseSharePct: number;
  topCategory: string;
  topCategoryAmount: number;
  topCategories?: { category: string; amount: number; pct: number }[];
}

interface AnalyticsWalletRow {
  wallet: string;
  color: string;
  income: number;
  expense: number;
  count: number;
  actualBalance: number;
  pct: number;
}

interface AnalyticsTagRow {
  tag: string;
  expense: number;
  income: number;
  count: number;
}

interface AnalyticsInsight {
  type: 'success' | 'warning' | 'error' | 'info' | 'neutral';
  text: string;
}

interface AnalyticsTypeBreakdown {
  key: string;
  name: string;
  direction: 'out' | 'in';
  includeInDailyAvg: boolean;
  isSaving: boolean;
  color: string;
  amount: number;
  count: number;
}

interface AnalyticsPayload {
  month: string;
  refMonth: string;
  cycleStartDay: number;
  cycleRange: { startDate: string; endDate: string };
  rangeMode: RangeMode;
  startDate: string;
  endDate: string;
  prevRange: { startDate: string; endDate: string } | null;
  transactionTypes?: TransactionTypeItem[];
  members: AnalyticsMember[];
  selectedMembers: string[];
  summary: {
    income: number;
    expense: number;
    operationalExpense: number;
    billsTotal: number;
    savingsTotal: number;
    totalOutflow: number;
    transfer: number;
    balance: number;
    savingRate: number;
    txCount: number;
    expenseCount: number;
    operationalCount: number;
    billsCount: number;
    savingsCount: number;
    incomeCount: number;
    elapsedDays: number;
    avgDailyExpense: number;
    avgExpenseTx: number;
    maxExpenseTx: Transaction | null;
  };
  prevSummary: {
    income: number;
    expense: number;
    operationalExpense?: number;
    billsTotal?: number;
    savingsTotal?: number;
    balance: number;
  };
  typeBreakdown?: AnalyticsTypeBreakdown[];
  categoriesByType?: Record<string, AnalyticsCategoryRow[]>;
  transactions?: Transaction[];
  trend: {
    month: string;
    income: number;
    expense: number;
    operationalExpense?: number;
    bills?: number;
    savings?: number;
    balance: number;
  }[];
  sixMonths: string[];
  perUserTrend: { key: string; label: string; role: string; color: string; data: number[] }[];
  expenseCategories: AnalyticsCategoryRow[];
  incomeCategories: AnalyticsCategoryRow[];
  dailySeries: AnalyticsDailyPoint[];
  weekdayPattern: AnalyticsWeekdayRow[];
  topExpenses: Transaction[];
  frequentSpending: AnalyticsFrequentRow[];
  budgetVsActual: AnalyticsBudgetRow[];
  userComparison: AnalyticsUserRow[];
  walletBreakdown: AnalyticsWalletRow[];
  tagBreakdown: AnalyticsTagRow[];
  insights: AnalyticsInsight[];
}

function useThemeChartTokens(mode: ThemeMode) {
  const isDark = mode === ThemeMode.DARK;
  return useMemo(
    () => ({
      grid: isDark ? '#3C3837' : '#E6E9EC',
      label: isDark ? '#C4C4C4' : '#6C7583',
      surface: isDark ? '#1A1918' : '#FFFFFF',
      valueColor: isDark ? '#F1F1F1' : '#020617',
      income: isDark ? '#45A87D' : '#2E7D5B',
      expense: isDark ? '#EC7765' : '#F05A44',
      mahogany: isDark ? '#9B4646' : '#602626',
      blue: isDark ? '#60A5FA' : '#2563EB',
      amber: isDark ? '#F59E0B' : '#D97706',
      mutedBar: isDark ? '#4B4846' : '#CBD5E1'
    }),
    [isDark]
  );
}

function calcDeltaPct(current: number, prev: number): number | null {
  if (prev <= 0) return null;
  return Math.round(((current - prev) / prev) * 100);
}

const PRESET_OPTIONS: { id: AnalyticsPreset; label: string }[] = [
  { id: 'month', label: 'Bulan Dipilih' },
  { id: '7d', label: '7 Hari' },
  { id: '30d', label: '30 Hari' },
  { id: '90d', label: '90 Hari' },
  { id: 'ytd', label: 'Tahun Ini' },
  { id: 'all', label: 'Semua Waktu' }
];

export default function AnalitikPage() {
  const { mode } = useConfig();
  const chartTokens = useThemeChartTokens(mode);
  const {
    currentUser,
    month: ctxMonth,
    cycleRange: ctxCycleRange,
    rangeMode: ctxRangeMode,
    rangeStart: ctxRangeStart,
    rangeEnd: ctxRangeEnd,
    categories,
    activeWallets,
    metrics,
    exporting,
    exportExcel,
    fetchDashboard,
    notify
  } = useTracker();

  // Filter states (local to Analitik so user can freely slice multi-user & custom date ranges)
  const [preset, setPreset] = useState<AnalyticsPreset>(() =>
    ctxRangeMode === 'all' ? 'all' : ctxRangeMode === 'custom' ? 'custom' : 'month'
  );
  const [rangeMode, setRangeMode] = useState<RangeMode>(ctxRangeMode);
  const [startDate, setStartDate] = useState<string>(ctxRangeStart || ctxCycleRange.startDate);
  const [endDate, setEndDate] = useState<string>(ctxRangeEnd || ctxCycleRange.endDate);
  const [selectedMembers, setSelectedMembers] = useState<string[]>([]);
  const [filterWallet, setFilterWallet] = useState<string>('all');
  const [filterCategory, setFilterCategory] = useState<string>('all');

  // UI view states
  const [activeTab, setActiveTab] = useState<AnalyticsTab>('overview');
  const [donutType, setDonutType] = useState<string>('expense');
  const [selectedCategory, setSelectedCategory] = useState<string>('');
  const [selectedSubCategory, setSelectedSubCategory] = useState<string>('');
  const [editingTx, setEditingTx] = useState<Transaction | null>(null);

  // Server data states
  const [data, setData] = useState<AnalyticsPayload | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string>('');
  const [reloadNonce, setReloadNonce] = useState<number>(0);

  // Sync automatically when user switches month in the global top Header
  const prevCtxMonthRef = useRef<string>(ctxMonth);
  useEffect(() => {
    if (prevCtxMonthRef.current !== ctxMonth) {
      prevCtxMonthRef.current = ctxMonth;
      setPreset('month');
      setRangeMode('month');
      setStartDate(ctxCycleRange.startDate);
      setEndDate(ctxCycleRange.endDate);
    }
  }, [ctxMonth, ctxCycleRange.startDate, ctxCycleRange.endDate]);

  // Keep month-mode dates synced when cycleStartDay updates
  useEffect(() => {
    if (rangeMode === 'month') {
      setStartDate(ctxCycleRange.startDate);
      setEndDate(ctxCycleRange.endDate);
    }
  }, [rangeMode, ctxCycleRange.startDate, ctxCycleRange.endDate]);

  const membersParam = useMemo(() => selectedMembers.join(','), [selectedMembers]);

  // Fetch /api/analytics whenever filters change
  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError('');

    const params = new URLSearchParams();
    params.set('month', ctxMonth);
    params.set('rangeMode', rangeMode);
    if (rangeMode === 'custom') {
      if (startDate) params.set('startDate', startDate);
      if (endDate) params.set('endDate', endDate);
    }
    if (membersParam) params.set('members', membersParam);
    if (filterWallet !== 'all') params.set('wallet', filterWallet);
    if (filterCategory !== 'all') params.set('category', filterCategory);

    fetch(`/api/analytics?${params.toString()}`, {
      signal: controller.signal,
      cache: 'no-store'
    })
      .then(async (res) => {
        const json = await res.json();
        if (!res.ok) throw new Error(json?.error || 'Gagal memuat data analitik.');
        return json as AnalyticsPayload;
      })
      .then((payload) => {
        setData(payload);
        setLoading(false);
      })
      .catch((err) => {
        if (err?.name === 'AbortError') return;
        setError(err?.message || 'Gagal memuat data analitik.');
        setLoading(false);
      });

    return () => controller.abort();
  }, [ctxMonth, rangeMode, startDate, endDate, membersParam, filterWallet, filterCategory, reloadNonce]);

  const handleSelectPreset = useCallback(
    (nextPreset: AnalyticsPreset) => {
      setPreset(nextPreset);
      const today = getTodayDate();
      if (nextPreset === 'month') {
        setRangeMode('month');
        setStartDate(ctxCycleRange.startDate);
        setEndDate(ctxCycleRange.endDate);
      } else if (nextPreset === '7d') {
        setRangeMode('custom');
        setStartDate(shiftDateDays(today, -6));
        setEndDate(today);
      } else if (nextPreset === '30d') {
        setRangeMode('custom');
        setStartDate(shiftDateDays(today, -29));
        setEndDate(today);
      } else if (nextPreset === '90d') {
        setRangeMode('custom');
        setStartDate(shiftDateDays(today, -89));
        setEndDate(today);
      } else if (nextPreset === 'ytd') {
        setRangeMode('custom');
        setStartDate(`${today.slice(0, 4)}-01-01`);
        setEndDate(today);
      } else if (nextPreset === 'all') {
        setRangeMode('all');
        setStartDate('');
        setEndDate('');
      }
    },
    [ctxCycleRange.startDate, ctxCycleRange.endDate]
  );

  const handleStartDateChange = useCallback(
    (val: string) => {
      setPreset('custom');
      setRangeMode('custom');
      setStartDate(val);
      if (val && endDate && val > endDate) {
        setEndDate(val);
      } else if (val && !endDate) {
        setEndDate(getTodayDate());
      }
    },
    [endDate]
  );

  const handleEndDateChange = useCallback(
    (val: string) => {
      setPreset('custom');
      setRangeMode('custom');
      setEndDate(val);
      if (val && startDate && val < startDate) {
        setStartDate(val);
      } else if (val && !startDate) {
        setStartDate(val);
      }
    },
    [startDate]
  );

  const toggleMember = useCallback((key: string) => {
    setSelectedMembers((prev) => (prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]));
  }, []);

  const handleResetFilters = useCallback(() => {
    setPreset('month');
    setRangeMode('month');
    setStartDate(ctxCycleRange.startDate);
    setEndDate(ctxCycleRange.endDate);
    setSelectedMembers([]);
    setFilterWallet('all');
    setFilterCategory('all');
  }, [ctxCycleRange.startDate, ctxCycleRange.endDate]);

  const hasCustomFilters =
    preset !== 'month' || selectedMembers.length > 0 || filterWallet !== 'all' || filterCategory !== 'all';

  const allCategoryNames = useMemo(() => {
    const names = new Set<string>();
    categories.forEach((c) => names.add(c.name));
    return Array.from(names).sort((a, b) => a.localeCompare(b));
  }, [categories]);

  // Human-readable active scope label
  const activeScopeLabel = useMemo(() => {
    const periodText =
      rangeMode === 'all'
        ? 'Semua Waktu'
        : rangeMode === 'custom' && startDate && endDate
          ? `${formatDateDisplay(startDate)} – ${formatDateDisplay(endDate)}`
          : `${getMonthFullLabel(ctxMonth)} (${formatDateDisplay(ctxCycleRange.startDate)} – ${formatDateDisplay(ctxCycleRange.endDate)})`;

    const memberText =
      selectedMembers.length === 0
        ? 'Semua User'
        : selectedMembers.length === 1
          ? data?.members.find((m) => m.key === selectedMembers[0])?.label || '1 User'
          : `${selectedMembers.length} User Dipilih`;

    return `${periodText} • ${memberText}`;
  }, [rangeMode, startDate, endDate, ctxMonth, ctxCycleRange, selectedMembers, data?.members]);

  // Donut active dataset untuk SETIAP Jenis (Pengeluaran, Bills, Savings/Invest, Pemasukan, + custom Jenis!)
  const availableDonutTypes = useMemo(() => {
    if (data?.typeBreakdown && data.typeBreakdown.length > 0) {
      return data.typeBreakdown;
    }
    return [
      { key: 'expense', name: 'Pengeluaran', direction: 'out' as const, includeInDailyAvg: true, isSaving: false, color: '#F05A44', amount: data?.summary.operationalExpense ?? data?.summary.expense ?? 0, count: data?.summary.operationalCount ?? 0 },
      { key: 'income', name: 'Pemasukan', direction: 'in' as const, includeInDailyAvg: false, isSaving: false, color: '#2E7D5B', amount: data?.summary.income ?? 0, count: data?.summary.incomeCount ?? 0 }
    ];
  }, [data]);

  const activeDonutTypeObj = useMemo(
    () => availableDonutTypes.find((t) => t.key === donutType) || availableDonutTypes[0],
    [availableDonutTypes, donutType]
  );

  const activeDonutList = useMemo(() => {
    if (!data) return [];
    if (data.categoriesByType && data.categoriesByType[donutType]) {
      return data.categoriesByType[donutType];
    }
    return donutType === 'income' ? data.incomeCategories : data.expenseCategories;
  }, [data, donutType]);

  const activeDonutTotal = useMemo(() => {
    return activeDonutTypeObj?.amount ?? activeDonutList.reduce((acc, c) => acc + c.amount, 0);
  }, [activeDonutTypeObj, activeDonutList]);

  const activeCategoryDetail = useMemo(() => {
    if (activeDonutList.length === 0) return null;
    return activeDonutList.find((c) => c.category === selectedCategory) || activeDonutList[0];
  }, [activeDonutList, selectedCategory]);

  // Daftar transaksi detail untuk kategori & sub-kategori yang diklik (Drill-Down!)
  const drilldownTransactions = useMemo(() => {
    if (!data?.transactions || !activeCategoryDetail) return [];
    return data.transactions.filter((tx) => {
      if (tx.type !== donutType) return false;
      if (tx.category !== activeCategoryDetail.category) return false;
      if (selectedSubCategory) {
        const txSub = tx.subCategory || 'Tanpa Sub-Kategori';
        if (txSub !== selectedSubCategory) return false;
      }
      return true;
    });
  }, [data?.transactions, donutType, activeCategoryDetail, selectedSubCategory]);

  const handleSaveEditTx = async (id: string, payload: EditTransactionPayload) => {
    const res = await fetch(`/api/transactions/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json?.error || 'Gagal memperbarui transaksi.');
    notify('Transaksi diperbarui.', 'success');
    setEditingTx(null);
    setReloadNonce((n) => n + 1);
    await fetchDashboard({}, true);
  };

  // Peak weekday for badge highlight
  const peakWeekday = useMemo(() => {
    if (!data?.weekdayPattern?.length) return null;
    const top = [...data.weekdayPattern].sort((a, b) => b.total - a.total)[0];
    return top && top.total > 0 ? top : null;
  }, [data?.weekdayPattern]);

  const incomeDelta = data ? calcDeltaPct(data.summary.income, data.prevSummary.income) : null;
  const expenseDelta = data
    ? calcDeltaPct(
        data.summary.operationalExpense ?? data.summary.expense,
        data.prevSummary.operationalExpense ?? data.prevSummary.expense
      )
    : null;
  const savingRatePct = data ? Math.max(0, Math.min(100, data.summary.savingRate)) : 0;

  return (
    <>
      <PageHeader
        title="Analitik & Grafik"
        description={activeScopeLabel}
        actions={
          <Button
            size="small"
            variant="contained"
            color="secondary"
            startIcon={exporting ? <CircularProgress size={14} color="inherit" /> : <IconDownload size={15} />}
            onClick={exportExcel}
            disabled={exporting}
          >
            {exporting ? 'Menyiapkan...' : 'Export Excel'}
          </Button>
        }
      />

      <FormStack>
        {/* ==================== FILTER PANEL (MULTI-USER + RANGE TANGGAL + DOMPET/KATEGORI) ==================== */}
        <FormSection
          title="Filter Analitik"
          subtitle="Pilih rentang tanggal, bandingkan satu atau beberapa user sekaligus, serta saring dompet & kategori."
          actions={
            <Stack direction="row" spacing={1} alignItems="center">
              {loading && data && (
                <Stack direction="row" spacing={0.75} alignItems="center">
                  <CircularProgress size={14} />
                  <Typography sx={{ fontSize: '0.75rem', color: 'var(--color-text-secondary)' }}>Memuat...</Typography>
                </Stack>
              )}
              {hasCustomFilters && (
                <Button
                  size="small"
                  variant="outlined"
                  startIcon={<IconReset size={14} />}
                  onClick={handleResetFilters}
                >
                  Reset Filter
                </Button>
              )}
            </Stack>
          }
        >
          <Stack spacing={2}>
            {/* Row 1: Period Presets + Custom Date Range */}
            <Box
              sx={{
                display: 'grid',
                gap: 1.5,
                gridTemplateColumns: { xs: '1fr', lg: '1fr auto' },
                alignItems: 'end'
              }}
            >
              <Box sx={{ minWidth: 0 }}>
                <Stack direction="row" spacing={0.75} alignItems="center" sx={{ mb: 0.75 }}>
                  <IconCalendar size={14} color="var(--color-text-secondary)" />
                  <Typography sx={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--color-text-secondary)' }}>
                    Periode Waktu
                  </Typography>
                </Stack>
                <Stack direction="row" flexWrap="wrap" gap={0.75}>
                  {PRESET_OPTIONS.map((opt) => {
                    const active = preset === opt.id;
                    return (
                      <Chip
                        key={opt.id}
                        size="small"
                        label={opt.label}
                        clickable
                        onClick={() => handleSelectPreset(opt.id)}
                        sx={{
                          fontWeight: active ? 700 : 500,
                          fontSize: '0.75rem',
                          bgcolor: active ? 'var(--color-mahogany-700)' : 'var(--color-black-200)',
                          color: active ? '#FFFFFF' : 'var(--color-text-primary)',
                          border: `1px solid ${active ? 'var(--color-mahogany-700)' : 'var(--color-black-400)'}`,
                          '&:hover': {
                            bgcolor: active ? 'var(--color-mahogany-800)' : 'var(--color-black-300)'
                          },
                          '&:focus, &.Mui-focusVisible': {
                            bgcolor: active ? 'var(--color-mahogany-700)' : 'var(--color-black-200)'
                          }
                        }}
                      />
                    );
                  })}
                </Stack>
              </Box>

              <Box
                sx={{
                  display: 'grid',
                  gap: 1.25,
                  gridTemplateColumns: { xs: 'repeat(2, minmax(0, 1fr))', sm: '165px 165px' },
                  alignItems: 'end'
                }}
              >
                <Field
                  size="small"
                  label="Dari Tanggal"
                  inputType="date"
                  value={rangeMode === 'all' ? '' : startDate}
                  onChange={(e) => handleStartDateChange(e.target.value)}
                />
                <Field
                  size="small"
                  label="Sampai Tanggal"
                  inputType="date"
                  value={rangeMode === 'all' ? '' : endDate}
                  onChange={(e) => handleEndDateChange(e.target.value)}
                />
              </Box>
            </Box>

            {/* Row 2: Multi-User Chips + Wallet & Category Selects */}
            <Box
              sx={{
                display: 'grid',
                gap: 1.5,
                gridTemplateColumns: { xs: '1fr', lg: '1fr 340px' },
                alignItems: 'end'
              }}
            >
              <Box sx={{ minWidth: 0 }}>
                <Stack direction="row" spacing={0.75} alignItems="center" sx={{ mb: 0.75 }}>
                  <IconUsers size={14} color="var(--color-text-secondary)" />
                  <Typography sx={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--color-text-secondary)' }}>
                    Filter User / Multi-User (klik untuk pilih 1 atau lebih)
                  </Typography>
                </Stack>
                <Stack direction="row" flexWrap="wrap" gap={0.75}>
                  <Chip
                    size="small"
                    label="Semua User"
                    icon={selectedMembers.length === 0 ? <IconCheck size={13} color="#FFFFFF" /> : undefined}
                    clickable
                    onClick={() => setSelectedMembers([])}
                    sx={{
                      fontWeight: selectedMembers.length === 0 ? 700 : 500,
                      fontSize: '0.75rem',
                      bgcolor: selectedMembers.length === 0 ? 'var(--color-mahogany-700)' : 'var(--color-black-200)',
                      color: selectedMembers.length === 0 ? '#FFFFFF' : 'var(--color-text-primary)',
                      border: `1px solid ${
                        selectedMembers.length === 0 ? 'var(--color-mahogany-700)' : 'var(--color-black-400)'
                      }`,
                      '&:hover': {
                        bgcolor:
                          selectedMembers.length === 0 ? 'var(--color-mahogany-800)' : 'var(--color-black-300)'
                      },
                      '&:focus, &.Mui-focusVisible': {
                        bgcolor:
                          selectedMembers.length === 0 ? 'var(--color-mahogany-700)' : 'var(--color-black-200)'
                      }
                    }}
                  />
                  {(data?.members || []).map((m) => {
                    const isSelected = selectedMembers.includes(m.key);
                    const isMe = currentUser && m.key === `user:${currentUser.id}`;
                    const labelText =
                      m.role && m.role.toLowerCase() !== m.label.toLowerCase()
                        ? `${m.label} (${m.role})${isMe ? ' • Anda' : ''}`
                        : `${m.label}${isMe ? ' • Anda' : ''}`;
                    return (
                      <Chip
                        key={m.key}
                        size="small"
                        label={labelText}
                        icon={isSelected ? <IconCheck size={13} color="#FFFFFF" /> : undefined}
                        clickable
                        onClick={() => toggleMember(m.key)}
                        sx={{
                          fontWeight: isSelected ? 700 : 500,
                          fontSize: '0.75rem',
                          bgcolor: isSelected ? 'var(--color-mahogany-700)' : 'var(--color-black-200)',
                          color: isSelected ? '#FFFFFF' : 'var(--color-text-primary)',
                          border: `1px solid ${
                            isSelected ? 'var(--color-mahogany-700)' : 'var(--color-black-400)'
                          }`,
                          '&:hover': {
                            bgcolor: isSelected ? 'var(--color-mahogany-800)' : 'var(--color-black-300)'
                          },
                          '&:focus, &.Mui-focusVisible': {
                            bgcolor: isSelected ? 'var(--color-mahogany-700)' : 'var(--color-black-200)'
                          }
                        }}
                      />
                    );
                  })}
                </Stack>
              </Box>

              <Box
                sx={{
                  display: 'grid',
                  gap: 1.25,
                  gridTemplateColumns: 'repeat(2, minmax(0, 1fr))'
                }}
              >
                <Field
                  type="select"
                  size="small"
                  label="Dompet"
                  value={filterWallet}
                  onChange={(e) => setFilterWallet(e.target.value)}
                  options={[
                    { value: 'all', label: 'Semua Dompet' },
                    ...activeWallets.map((w) => ({ value: w.name, label: w.name }))
                  ]}
                />
                <Field
                  type="select"
                  size="small"
                  label="Kategori"
                  value={filterCategory}
                  onChange={(e) => setFilterCategory(e.target.value)}
                  options={[
                    { value: 'all', label: 'Semua Kategori' },
                    ...allCategoryNames.map((c) => ({ value: c, label: c }))
                  ]}
                />
              </Box>
            </Box>
          </Stack>
        </FormSection>

        {/* Error state */}
        {error && (
          <LippoAlert
            severity="error"
            title="Gagal memuat analitik"
            description={error}
            action={
              <Button size="small" variant="outlined" onClick={() => setReloadNonce((n) => n + 1)}>
                Coba Lagi
              </Button>
            }
          />
        )}

        {/* Initial loading spinner */}
        {loading && !data ? (
          <Box sx={{ py: 8, display: 'grid', placeItems: 'center', gap: 1.5 }}>
            <CircularProgress size={32} />
            <Typography sx={{ fontSize: '0.875rem', color: 'var(--color-text-secondary)' }}>
              Menghitung analitik keuangan...
            </Typography>
          </Box>
        ) : data ? (
          <>
            {/* ==================== PAGE TABS ==================== */}
            <Box sx={{ borderBottom: '1px solid var(--color-black-400)' }}>
              <LippoTabs
                id="analitik-tabs"
                level="page"
                ariaLabel="Tab analitik keuangan"
                value={activeTab}
                onChange={(val) => setActiveTab(val as AnalyticsTab)}
                items={[
                  { value: 'overview', label: 'Ringkasan', icon: <IconLineUp size={15} /> },
                  { value: 'categories', label: 'Kategori', icon: <IconChart size={15} /> },
                  { value: 'users', label: 'User & Dompet', icon: <IconUsers size={15} /> }
                ]}
              />
            </Box>

            {/* ==================== TAB 1: RINGKASAN ==================== */}
            <LippoTabPanel tabsId="analitik-tabs" value="overview" activeValue={activeTab}>
              <FormStack>
                {/* Insight Cerdas */}
                {data.insights.length > 0 && (
                  <Box
                    sx={{
                      p: { xs: 1.5, sm: 2 },
                      borderRadius: '10px',
                      bgcolor: 'var(--color-background-primary)',
                      border: '1px solid var(--color-black-400)'
                    }}
                  >
                    <Stack direction="row" spacing={0.75} alignItems="center" sx={{ mb: 1.25 }}>
                      <IconSparkle size={16} weight="fill" color="var(--color-mahogany-700)" />
                      <Typography sx={{ fontSize: '0.8125rem', fontWeight: 700, color: 'var(--color-text-primary)' }}>
                        Insight Otomatis
                      </Typography>
                    </Stack>
                    <Box
                      sx={{
                        display: 'grid',
                        gap: 1,
                        gridTemplateColumns: { xs: '1fr', md: 'repeat(2, minmax(0, 1fr))' }
                      }}
                    >
                      {data.insights.map((ins, i) => {
                        const statusType: StatusPillType =
                          ins.type === 'success'
                            ? 'success'
                            : ins.type === 'warning'
                              ? 'waiting'
                              : ins.type === 'error'
                                ? 'error'
                                : ins.type === 'info'
                                  ? 'info'
                                  : 'neutral';
                        const badgeLabel =
                          ins.type === 'success'
                            ? 'Positif'
                            : ins.type === 'warning'
                              ? 'Perhatian'
                              : ins.type === 'error'
                                ? 'Defisit'
                                : ins.type === 'info'
                                  ? 'Sorotan'
                                  : 'Pola';
                        return (
                          <Stack
                            key={i}
                            direction="row"
                            spacing={1}
                            alignItems="flex-start"
                            sx={{
                              p: 1.25,
                              borderRadius: '8px',
                              bgcolor: 'var(--color-black-200)',
                              border: '1px solid var(--color-black-400)'
                            }}
                          >
                            <Box sx={{ flexShrink: 0, mt: '1px' }}>
                              <StatusPill label={badgeLabel} type={statusType} />
                            </Box>
                            <Typography
                              sx={{
                                fontSize: '0.8125rem',
                                color: 'var(--color-text-primary)',
                                lineHeight: 1.45,
                                minWidth: 0
                              }}
                            >
                              {ins.text}
                            </Typography>
                          </Stack>
                        );
                      })}
                    </Box>
                  </Box>
                )}

                {/* 4 KPI Cards (Filtered Period & Users) */}
                <Box
                  sx={{
                    display: 'grid',
                    gap: { xs: 1.25, sm: 2 },
                    gridTemplateColumns: { xs: 'repeat(2, minmax(0, 1fr))', lg: 'repeat(4, minmax(0, 1fr))' }
                  }}
                >
                  {/* Arus Kas Bersih */}
                  <Box
                    sx={{
                      p: { xs: 1.5, sm: 2 },
                      borderRadius: '10px',
                      bgcolor: 'var(--color-background-primary)',
                      border: '1px solid var(--color-black-400)',
                      minWidth: 0
                    }}
                  >
                    <Typography sx={{ fontSize: '0.75rem', color: 'var(--color-text-secondary)' }}>
                      Arus Kas Periode
                    </Typography>
                    <Typography
                      sx={{
                        fontSize: { xs: '1rem', sm: '1.25rem' },
                        fontWeight: 700,
                        mt: 0.5,
                        fontVariantNumeric: 'tabular-nums',
                        color:
                          data.summary.balance < 0
                            ? 'var(--color-status-error-text)'
                            : 'var(--color-text-primary)',
                        wordBreak: 'break-word'
                      }}
                    >
                      {formatRupiah(data.summary.balance)}
                    </Typography>
                    <Stack direction="row" spacing={0.75} alignItems="center" flexWrap="wrap" sx={{ mt: 0.75 }}>
                      <StatusPill
                        label={
                          data.summary.income > 0
                            ? `Saving ${data.summary.savingRate}%`
                            : `${data.summary.txCount} transaksi`
                        }
                        type={
                          data.summary.income === 0
                            ? 'neutral'
                            : data.summary.savingRate >= 20
                              ? 'success'
                              : data.summary.savingRate >= 0
                                ? 'waiting'
                                : 'error'
                        }
                      />
                    </Stack>
                  </Box>

                  {/* Total Pemasukan */}
                  <Box
                    sx={{
                      p: { xs: 1.5, sm: 2 },
                      borderRadius: '10px',
                      bgcolor: 'var(--color-background-primary)',
                      border: '1px solid var(--color-black-400)',
                      minWidth: 0
                    }}
                  >
                    <Stack direction="row" justifyContent="space-between" alignItems="center">
                      <Typography sx={{ fontSize: '0.75rem', color: 'var(--color-text-secondary)' }}>
                        Total Pemasukan
                      </Typography>
                      <IconIncome size={15} color="var(--color-status-success-text)" />
                    </Stack>
                    <Typography
                      sx={{
                        fontSize: { xs: '1rem', sm: '1.25rem' },
                        fontWeight: 700,
                        mt: 0.5,
                        fontVariantNumeric: 'tabular-nums',
                        color: 'var(--color-status-success-text)',
                        wordBreak: 'break-word'
                      }}
                    >
                      {formatRupiah(data.summary.income)}
                    </Typography>
                    <Typography sx={{ fontSize: '0.75rem', color: 'var(--color-text-secondary)', mt: 0.5 }}>
                      {data.summary.incomeCount} tx
                      {incomeDelta !== null && (
                        <>
                          {' • '}
                          <Box
                            component="span"
                            sx={{
                              fontWeight: 600,
                              color:
                                incomeDelta >= 0
                                  ? 'var(--color-status-success-text)'
                                  : 'var(--color-status-error-text)'
                            }}
                          >
                            {incomeDelta >= 0 ? `+${incomeDelta}%` : `${incomeDelta}%`}
                          </Box>{' '}
                          vs lalu
                        </>
                      )}
                    </Typography>
                  </Box>

                  {/* Pengeluaran Operasional */}
                  <Box
                    sx={{
                      p: { xs: 1.5, sm: 2 },
                      borderRadius: '10px',
                      bgcolor: 'var(--color-background-primary)',
                      border: '1px solid var(--color-black-400)',
                      minWidth: 0
                    }}
                  >
                    <Stack direction="row" justifyContent="space-between" alignItems="center">
                      <Typography sx={{ fontSize: '0.75rem', color: 'var(--color-text-secondary)' }}>
                        Pengeluaran Operasional
                      </Typography>
                      <IconExpense size={15} color="var(--color-status-error-text)" />
                    </Stack>
                    <Typography
                      sx={{
                        fontSize: { xs: '1rem', sm: '1.25rem' },
                        fontWeight: 700,
                        mt: 0.5,
                        fontVariantNumeric: 'tabular-nums',
                        color: 'var(--color-status-error-text)',
                        wordBreak: 'break-word'
                      }}
                    >
                      {formatRupiah(data.summary.operationalExpense ?? data.summary.expense)}
                    </Typography>
                    <Typography sx={{ fontSize: '0.75rem', color: 'var(--color-text-secondary)', mt: 0.5 }}>
                      {data.summary.operationalCount ?? data.summary.expenseCount} tx
                      {expenseDelta !== null && (
                        <>
                          {' • '}
                          <Box
                            component="span"
                            sx={{
                              fontWeight: 600,
                              color:
                                expenseDelta <= 0
                                  ? 'var(--color-status-success-text)'
                                  : 'var(--color-status-error-text)'
                            }}
                          >
                            {expenseDelta >= 0 ? `+${expenseDelta}%` : `${expenseDelta}%`}
                          </Box>{' '}
                          vs lalu
                        </>
                      )}
                    </Typography>
                  </Box>

                  {/* Rata-rata Harian Operasional (Exclude Bills & Savings) */}
                  <Box
                    sx={{
                      p: { xs: 1.5, sm: 2 },
                      borderRadius: '10px',
                      bgcolor: 'var(--color-background-primary)',
                      border: '1px solid var(--color-black-400)',
                      minWidth: 0
                    }}
                  >
                    <Typography sx={{ fontSize: '0.75rem', color: 'var(--color-text-secondary)' }}>
                      Rata-rata Operasional / Hari
                    </Typography>
                    <Typography
                      sx={{
                        fontSize: { xs: '1rem', sm: '1.25rem' },
                        fontWeight: 700,
                        mt: 0.5,
                        fontVariantNumeric: 'tabular-nums',
                        color: 'var(--color-text-primary)',
                        wordBreak: 'break-word'
                      }}
                    >
                      {formatRupiah(data.summary.avgDailyExpense)}
                    </Typography>
                    <Typography sx={{ fontSize: '0.75rem', color: 'var(--color-text-secondary)', mt: 0.5 }}>
                      {data.summary.elapsedDays} hr • Exclude bills/saving • Avg/tx: {formatCompactRupiah(data.summary.avgExpenseTx)}
                    </Typography>
                  </Box>
                </Box>

                {/* Ringkasan per Jenis Transaksi (Dinamis) */}
                {data.typeBreakdown && data.typeBreakdown.length > 0 && (
                  <FormSection
                    title="Ringkasan per Jenis Transaksi"
                    subtitle="Alokasi arus dana per jenis (Pengeluaran Operasional, Bills / Tagihan, Savings / Invest, Pemasukan, dan jenis custom)"
                  >
                    <Box
                      sx={{
                        display: 'grid',
                        gap: 1.25,
                        gridTemplateColumns: {
                          xs: 'repeat(2, minmax(0, 1fr))',
                          md: `repeat(${Math.min(4, data.typeBreakdown.length)}, minmax(0, 1fr))`
                        }
                      }}
                    >
                      {data.typeBreakdown.map((tb) => (
                        <Box
                          key={tb.key}
                          component="button"
                          type="button"
                          onClick={() => {
                            setDonutType(tb.key);
                            setSelectedCategory('');
                            setSelectedSubCategory('');
                            setActiveTab('categories');
                          }}
                          sx={{
                            textAlign: 'left',
                            cursor: 'pointer',
                            p: 1.5,
                            borderRadius: '8px',
                            bgcolor: 'var(--color-black-200)',
                            border: '1px solid var(--color-black-400)',
                            minWidth: 0,
                            transition: 'border-color 0.15s ease',
                            '&:hover': { borderColor: tb.color }
                          }}
                        >
                          <Stack direction="row" spacing={0.75} alignItems="center">
                            <Box sx={{ width: 9, height: 9, borderRadius: '50%', bgcolor: tb.color, flexShrink: 0 }} />
                            <Typography noWrap sx={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--color-text-secondary)' }}>
                              {tb.name}
                            </Typography>
                          </Stack>
                          <Typography
                            sx={{
                              fontSize: { xs: '0.95rem', sm: '1.0625rem' },
                              fontWeight: 700,
                              color: 'var(--color-text-primary)',
                              mt: 0.375,
                              fontVariantNumeric: 'tabular-nums'
                            }}
                          >
                            {formatRupiah(tb.amount)}
                          </Typography>
                          <Typography sx={{ fontSize: '0.7rem', color: 'var(--color-text-secondary)' }}>
                            {tb.count} tx • Lihat kategori →
                          </Typography>
                        </Box>
                      ))}
                    </Box>
                  </FormSection>
                )}

                {/* Kesehatan Arus Kas & Kekayaan Bersih */}
                <FormSection
                  title="Kesehatan Keuangan & Kekayaan Bersih Keluarga"
                  subtitle="Posisi aset keluarga saat ini (Net Worth = Saldo Dompet + Dana Saving − Hutang Aktif) & rasio menabung periode terfilter."
                  actions={
                    <StatusPill
                      label={
                        data.summary.income === 0
                          ? 'Belum ada pemasukan'
                          : data.summary.savingRate >= 20
                            ? `Sehat (${data.summary.savingRate}%)`
                            : data.summary.savingRate >= 10
                              ? `Cukup (${data.summary.savingRate}%)`
                              : `Perhatian (${data.summary.savingRate}%)`
                      }
                      type={
                        data.summary.income === 0
                          ? 'neutral'
                          : data.summary.savingRate >= 20
                            ? 'success'
                            : data.summary.savingRate >= 10
                              ? 'waiting'
                              : 'error'
                      }
                    />
                  }
                >
                  <Box
                    sx={{
                      display: 'grid',
                      gap: 1.5,
                      gridTemplateColumns: { xs: 'repeat(2, minmax(0, 1fr))', md: 'repeat(4, minmax(0, 1fr))' }
                    }}
                  >
                    <Box
                      sx={{
                        p: 1.5,
                        borderRadius: '8px',
                        bgcolor: 'var(--color-black-200)',
                        border: '1px solid var(--color-black-400)',
                        minWidth: 0
                      }}
                    >
                      <Typography sx={{ fontSize: '0.75rem', color: 'var(--color-text-secondary)' }}>
                        Net Worth
                      </Typography>
                      <Typography
                        sx={{
                          fontSize: { xs: '0.95rem', sm: '1.0625rem' },
                          fontWeight: 700,
                          color: 'var(--color-text-primary)',
                          mt: 0.25,
                          fontVariantNumeric: 'tabular-nums'
                        }}
                      >
                        {formatRupiah(metrics.netWorth)}
                      </Typography>
                    </Box>
                    <Box
                      sx={{
                        p: 1.5,
                        borderRadius: '8px',
                        bgcolor: 'var(--color-black-200)',
                        border: '1px solid var(--color-black-400)',
                        minWidth: 0
                      }}
                    >
                      <Typography sx={{ fontSize: '0.75rem', color: 'var(--color-text-secondary)' }}>
                        Saldo Dompet
                      </Typography>
                      <Typography
                        sx={{
                          fontSize: { xs: '0.95rem', sm: '1.0625rem' },
                          fontWeight: 700,
                          color: 'var(--color-text-primary)',
                          mt: 0.25,
                          fontVariantNumeric: 'tabular-nums'
                        }}
                      >
                        {formatRupiah(metrics.totalWalletBalance)}
                      </Typography>
                    </Box>
                    <Box
                      sx={{
                        p: 1.5,
                        borderRadius: '8px',
                        bgcolor: 'var(--color-black-200)',
                        border: '1px solid var(--color-black-400)',
                        minWidth: 0
                      }}
                    >
                      <Typography sx={{ fontSize: '0.75rem', color: 'var(--color-text-secondary)' }}>
                        Dana Saving
                      </Typography>
                      <Typography
                        sx={{
                          fontSize: { xs: '0.95rem', sm: '1.0625rem' },
                          fontWeight: 700,
                          color: 'var(--color-status-success-text)',
                          mt: 0.25,
                          fontVariantNumeric: 'tabular-nums'
                        }}
                      >
                        {formatRupiah(metrics.totalSavingBalance)}
                      </Typography>
                    </Box>
                    <Box
                      sx={{
                        p: 1.5,
                        borderRadius: '8px',
                        bgcolor: 'var(--color-black-200)',
                        border: '1px solid var(--color-black-400)',
                        minWidth: 0
                      }}
                    >
                      <Typography sx={{ fontSize: '0.75rem', color: 'var(--color-text-secondary)' }}>
                        Hutang Aktif
                      </Typography>
                      <Typography
                        sx={{
                          fontSize: { xs: '0.95rem', sm: '1.0625rem' },
                          fontWeight: 700,
                          color: 'var(--color-status-error-text)',
                          mt: 0.25,
                          fontVariantNumeric: 'tabular-nums'
                        }}
                      >
                        {formatRupiah(metrics.totalPayableOpen)}
                      </Typography>
                    </Box>
                  </Box>

                  {data.summary.income > 0 && (
                    <Box sx={{ mt: 1.5 }}>
                      <LippoLinearProgress
                        label={`Saving Rate Periode Terfilter (${data.summary.savingRate}% • target ideal ≥ 20%)`}
                        value={savingRatePct}
                        error={
                          data.summary.savingRate < 0
                            ? 'Pengeluaran melebihi pemasukan pada filter periode/user ini.'
                            : undefined
                        }
                      />
                    </Box>
                  )}
                </FormSection>

                {/* Tren 6 Siklus Terakhir */}
                <FormSection
                  title="Tren 6 Siklus Terakhir"
                  subtitle={`Perbandingan pemasukan, pengeluaran, dan selisih bersih mengikuti filter user/dompet/kategori aktif`}
                >
                  {data.trend.every((t) => t.income === 0 && t.expense === 0) ? (
                    <EmptyState
                      headingLevel="h3"
                      illustration={
                        <Box
                          sx={{
                            width: 56,
                            height: 56,
                            borderRadius: '50%',
                            bgcolor: 'var(--color-black-300)',
                            color: 'var(--color-text-secondary)',
                            display: 'grid',
                            placeItems: 'center'
                          }}
                        >
                          <IconChartBar size={28} />
                        </Box>
                      }
                      title="Belum ada data tren"
                      description="Tidak ada transaksi pada 6 siklus terakhir untuk filter yang dipilih."
                    />
                  ) : (
                    <Box sx={{ width: '100%', minWidth: 0, overflow: 'hidden' }}>
                      <Chart
                        key={`trend-${mode}-${data.trend.map((t) => `${t.income}-${t.expense}`).join('_')}`}
                        type="bar"
                        height={300}
                        series={[
                          { name: 'Pemasukan', data: data.trend.map((t) => t.income) },
                          { name: 'Pengeluaran', data: data.trend.map((t) => t.expense) }
                        ]}
                        options={{
                          chart: {
                            background: 'transparent',
                            toolbar: { show: false },
                            fontFamily: 'Inter, sans-serif',
                            animations: { enabled: false }
                          },
                          theme: { mode: mode === ThemeMode.DARK ? 'dark' : 'light' },
                          colors: [chartTokens.income, chartTokens.expense],
                          plotOptions: { bar: { columnWidth: '52%', borderRadius: 4 } },
                          dataLabels: { enabled: false },
                          xaxis: {
                            categories: data.trend.map((t) => getMonthShortLabel(t.month)),
                            labels: { style: { colors: chartTokens.label, fontSize: '12px' } },
                            axisBorder: { color: chartTokens.grid },
                            axisTicks: { color: chartTokens.grid }
                          },
                          yaxis: {
                            labels: {
                              style: { colors: chartTokens.label, fontSize: '11px' },
                              formatter: (val: number) => `Rp ${formatCompactRupiah(val)}`
                            }
                          },
                          grid: { borderColor: chartTokens.grid, strokeDashArray: 4 },
                          legend: { position: 'bottom', fontSize: '12px', labels: { colors: chartTokens.label } },
                          tooltip: {
                            shared: true,
                            intersect: false,
                            y: { formatter: (val: number) => formatRupiah(val) }
                          }
                        }}
                      />
                    </Box>
                  )}
                </FormSection>

                {/* Arus Kas Kumulatif + Pengeluaran Harian */}
                <Box
                  sx={{
                    display: 'grid',
                    gap: '20px',
                    gridTemplateColumns: { xs: '1fr', lg: '1fr 1fr' }
                  }}
                >
                  <FormSection
                    title="Arus Kas Kumulatif (Net Cashflow)"
                    subtitle="Pergerakan selisih pemasukan dikurangi pengeluaran secara akumulatif sepanjang periode"
                  >
                    {data.dailySeries.length === 0 ? (
                      <EmptyState
                        headingLevel="h3"
                        illustration={
                          <Box
                            sx={{
                              width: 52,
                              height: 52,
                              borderRadius: '50%',
                              bgcolor: 'var(--color-black-300)',
                              color: 'var(--color-text-secondary)',
                              display: 'grid',
                              placeItems: 'center'
                            }}
                          >
                            <IconLineUp size={26} />
                          </Box>
                        }
                        title="Belum ada pergerakan arus kas"
                        description="Belum ada transaksi pada periode dan filter yang dipilih."
                      />
                    ) : (
                      <Box sx={{ width: '100%', minWidth: 0, overflow: 'hidden' }}>
                        <Chart
                          key={`cum-${mode}-${data.dailySeries.length}-${data.summary.balance}`}
                          type="area"
                          height={270}
                          series={[
                            {
                              name: 'Saldo Kumulatif',
                              data: data.dailySeries.map((d) => d.cumulativeNet)
                            }
                          ]}
                          options={{
                            chart: {
                              background: 'transparent',
                              toolbar: { show: false },
                              fontFamily: 'Inter, sans-serif',
                              animations: { enabled: false }
                            },
                            theme: { mode: mode === ThemeMode.DARK ? 'dark' : 'light' },
                            colors: [data.summary.balance >= 0 ? chartTokens.income : chartTokens.expense],
                            stroke: { curve: 'smooth', width: 2.5 },
                            fill: {
                              type: 'gradient',
                              gradient: {
                                shadeIntensity: 0.6,
                                opacityFrom: 0.35,
                                opacityTo: 0.04,
                                stops: [0, 95, 100]
                              }
                            },
                            dataLabels: { enabled: false },
                            xaxis: {
                              categories: data.dailySeries.map((d) => d.label),
                              labels: {
                                style: { colors: chartTokens.label, fontSize: '11px' },
                                hideOverlappingLabels: true
                              },
                              axisBorder: { color: chartTokens.grid },
                              axisTicks: { color: chartTokens.grid }
                            },
                            yaxis: {
                              labels: {
                                style: { colors: chartTokens.label, fontSize: '11px' },
                                formatter: (val: number) =>
                                  `${val < 0 ? '-' : ''}Rp ${formatCompactRupiah(Math.abs(val))}`
                              }
                            },
                            grid: { borderColor: chartTokens.grid, strokeDashArray: 4 },
                            tooltip: {
                              x: {
                                formatter: (_val: number, opts?: any) => {
                                  const idx = opts?.dataPointIndex ?? 0;
                                  return formatDateDisplay(data.dailySeries[idx]?.date || '');
                                }
                              },
                              y: { formatter: (val: number) => formatRupiah(val) }
                            }
                          }}
                        />
                      </Box>
                    )}
                  </FormSection>

                  <FormSection
                    title="Pengeluaran Harian"
                    subtitle="Distribusi belanja per tanggal aktif pada periode terfilter"
                  >
                    {data.dailySeries.every((d) => d.expense === 0) ? (
                      <EmptyState
                        headingLevel="h3"
                        illustration={
                          <Box
                            sx={{
                              width: 52,
                              height: 52,
                              borderRadius: '50%',
                              bgcolor: 'var(--color-black-300)',
                              color: 'var(--color-text-secondary)',
                              display: 'grid',
                              placeItems: 'center'
                            }}
                          >
                            <IconChartBar size={26} />
                          </Box>
                        }
                        title="Belum ada pengeluaran harian"
                        description="Catat pengeluaran atau ubah filter untuk melihat pola harian."
                      />
                    ) : (
                      <Box sx={{ width: '100%', minWidth: 0, overflow: 'hidden' }}>
                        <Chart
                          key={`daily-${mode}-${data.dailySeries.length}-${data.summary.expense}`}
                          type="bar"
                          height={270}
                          series={[{ name: 'Pengeluaran', data: data.dailySeries.map((d) => d.expense) }]}
                          options={{
                            chart: {
                              background: 'transparent',
                              toolbar: { show: false },
                              fontFamily: 'Inter, sans-serif',
                              animations: { enabled: false }
                            },
                            theme: { mode: mode === ThemeMode.DARK ? 'dark' : 'light' },
                            colors: [chartTokens.mahogany],
                            plotOptions: { bar: { columnWidth: '52%', borderRadius: 4 } },
                            dataLabels: { enabled: false },
                            xaxis: {
                              categories: data.dailySeries.map((d) => d.label),
                              labels: {
                                style: { colors: chartTokens.label, fontSize: '11px' },
                                hideOverlappingLabels: true
                              },
                              axisBorder: { color: chartTokens.grid },
                              axisTicks: { color: chartTokens.grid }
                            },
                            yaxis: {
                              labels: {
                                style: { colors: chartTokens.label, fontSize: '11px' },
                                formatter: (val: number) => `Rp ${formatCompactRupiah(val)}`
                              }
                            },
                            grid: { borderColor: chartTokens.grid, strokeDashArray: 4 },
                            tooltip: {
                              x: {
                                formatter: (_val: number, opts?: any) => {
                                  const idx = opts?.dataPointIndex ?? 0;
                                  return formatDateDisplay(data.dailySeries[idx]?.date || '');
                                }
                              },
                              y: { formatter: (val: number) => formatRupiah(val) }
                            }
                          }}
                        />
                      </Box>
                    )}
                  </FormSection>
                </Box>
              </FormStack>
            </LippoTabPanel>

            {/* ==================== TAB 2: KATEGORI & POLA ==================== */}
            <LippoTabPanel tabsId="analitik-tabs" value="categories" activeValue={activeTab}>
              <FormStack>
                {/* Donut Kategori, Sub-Kategori, & DRILL-DOWN Detail Transaksi */}
                <FormSection
                  title="Distribusi Kategori, Sub-Kategori & Detail Transaksi"
                  subtitle={`Total ${activeDonutTypeObj?.name || donutType}: ${formatRupiah(activeDonutTotal)} • Klik kategori atau sub-kategori untuk melihat daftar transaksi rincinya`}
                >
                  {/* Pemilih Jenis Transaksi (Dinamis dari Master Jenis) */}
                  <Stack direction="row" flexWrap="wrap" gap={0.75} sx={{ mb: 2 }}>
                    {availableDonutTypes.map((tb) => {
                      const active = tb.key === donutType;
                      return (
                        <Chip
                          key={tb.key}
                          size="small"
                          clickable
                          onClick={() => {
                            setDonutType(tb.key);
                            setSelectedCategory('');
                            setSelectedSubCategory('');
                          }}
                          icon={
                            <Box
                              sx={{
                                width: 8,
                                height: 8,
                                borderRadius: '50%',
                                bgcolor: active ? '#FFFFFF' : tb.color,
                                ml: 1
                              }}
                            />
                          }
                          label={`${tb.name} (${formatCompactRupiah(tb.amount)})`}
                          sx={{
                            fontWeight: active ? 700 : 500,
                            fontSize: '0.75rem',
                            bgcolor: active ? 'var(--color-mahogany-700)' : 'var(--color-black-200)',
                            color: active ? '#FFFFFF' : 'var(--color-text-primary)',
                            border: `1px solid ${active ? 'var(--color-mahogany-700)' : 'var(--color-black-400)'}`,
                            '&:hover': {
                              bgcolor: active ? 'var(--color-mahogany-800)' : 'var(--color-black-300)'
                            },
                            '&:focus, &.Mui-focusVisible': {
                              bgcolor: active ? 'var(--color-mahogany-700)' : 'var(--color-black-200)'
                            }
                          }}
                        />
                      );
                    })}
                  </Stack>

                  {activeDonutList.length === 0 ? (
                    <EmptyState
                      headingLevel="h3"
                      illustration={
                        <Box
                          sx={{
                            width: 56,
                            height: 56,
                            borderRadius: '50%',
                            bgcolor: 'var(--color-black-300)',
                            color: 'var(--color-text-secondary)',
                            display: 'grid',
                            placeItems: 'center'
                          }}
                        >
                          <IconChart size={28} />
                        </Box>
                      }
                      title={`Belum ada data ${activeDonutTypeObj?.name || donutType}`}
                      description="Ubah filter periode, user, atau pilih jenis transaksi lainnya di atas."
                    />
                  ) : (
                    <Stack spacing={2.5}>
                      <Box
                        sx={{
                          display: 'grid',
                          gap: 2.5,
                          gridTemplateColumns: { xs: '1fr', md: '250px 1fr' },
                          alignItems: 'start'
                        }}
                      >
                        <Box sx={{ display: 'grid', placeItems: 'center', minHeight: 220 }}>
                          <Chart
                            key={`donut-${mode}-${donutType}-${activeDonutTotal}-${activeDonutList.length}`}
                            type="donut"
                            width={230}
                            height={230}
                            series={activeDonutList.map((c) => c.amount)}
                            options={{
                              chart: {
                                background: 'transparent',
                                animations: { enabled: false },
                                fontFamily: 'Inter, sans-serif'
                              },
                              theme: { mode: mode === ThemeMode.DARK ? 'dark' : 'light' },
                              labels: activeDonutList.map((c) => c.category),
                              colors: activeDonutList.map((c) => c.color),
                              legend: { show: false },
                              dataLabels: { enabled: false },
                              stroke: { width: 2, colors: [chartTokens.surface] },
                              tooltip: { y: { formatter: (val: number) => formatRupiah(val) } },
                              plotOptions: {
                                pie: {
                                  donut: {
                                    size: '74%',
                                    labels: {
                                      show: true,
                                      name: { show: true, fontSize: '12px', color: chartTokens.label, offsetY: -6 },
                                      value: {
                                        show: true,
                                        fontSize: '15px',
                                        fontWeight: 700,
                                        offsetY: 4,
                                        color: chartTokens.valueColor,
                                        formatter: (val: string) => `Rp ${formatCompactRupiah(Number(val))}`
                                      },
                                      total: {
                                        show: true,
                                        label: activeDonutTypeObj?.name || 'Total',
                                        fontSize: '11px',
                                        color: chartTokens.label,
                                        formatter: () => `Rp ${formatCompactRupiah(activeDonutTotal)}`
                                      }
                                    }
                                  }
                                }
                              }
                            }}
                          />
                        </Box>

                        <Stack spacing={1.5} sx={{ minWidth: 0 }}>
                          <Box
                            sx={{
                              display: 'grid',
                              gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, minmax(0, 1fr))' },
                              gap: 1
                            }}
                          >
                            {activeDonutList.map((item) => {
                              const isSelected = activeCategoryDetail?.category === item.category;
                              return (
                                <Stack
                                  key={item.category}
                                  component="button"
                                  type="button"
                                  onClick={() => {
                                    setSelectedCategory(item.category);
                                    setSelectedSubCategory('');
                                  }}
                                  direction="row"
                                  spacing={1.25}
                                  alignItems="center"
                                  sx={{
                                    textAlign: 'left',
                                    cursor: 'pointer',
                                    bgcolor: isSelected ? 'var(--color-mahogany-200)' : 'var(--color-black-200)',
                                    border: `1px solid ${
                                      isSelected ? 'var(--color-mahogany-700)' : 'var(--color-black-400)'
                                    }`,
                                    borderRadius: '8px',
                                    p: '10px 12px',
                                    minWidth: 0
                                  }}
                                >
                                  <Box
                                    sx={{
                                      width: 10,
                                      height: 10,
                                      borderRadius: '50%',
                                      bgcolor: item.color,
                                      flexShrink: 0
                                    }}
                                  />
                                  <Box sx={{ minWidth: 0, flex: 1 }}>
                                    <Stack direction="row" justifyContent="space-between" spacing={0.5}>
                                      <Typography
                                        noWrap
                                        sx={{
                                          fontSize: '0.8125rem',
                                          fontWeight: 600,
                                          color: 'var(--color-text-primary)'
                                        }}
                                      >
                                        {item.category}
                                      </Typography>
                                      <Typography
                                        sx={{
                                          fontSize: '0.75rem',
                                          fontWeight: 700,
                                          color: 'var(--color-text-secondary)',
                                          flexShrink: 0
                                        }}
                                      >
                                        {item.pct}%
                                      </Typography>
                                    </Stack>
                                    <Typography sx={{ fontSize: '0.75rem', color: 'var(--color-text-secondary)' }}>
                                      {formatRupiah(item.amount)} • {item.count} tx
                                    </Typography>
                                  </Box>
                                </Stack>
                              );
                            })}
                          </Box>

                          {activeCategoryDetail && activeCategoryDetail.subList.length > 0 && (
                            <Box
                              sx={{
                                p: 1.5,
                                borderRadius: '8px',
                                bgcolor: 'var(--color-black-200)',
                                border: '1px solid var(--color-black-400)'
                              }}
                            >
                              <Typography
                                sx={{
                                  fontSize: '0.75rem',
                                  fontWeight: 600,
                                  color: 'var(--color-text-secondary)',
                                  mb: 1
                                }}
                              >
                                Rincian Sub-Kategori: {activeCategoryDetail.category} (klik untuk filter detail transaksi)
                              </Typography>
                              <Stack direction="row" flexWrap="wrap" gap={0.75}>
                                <Chip
                                  size="small"
                                  clickable
                                  label={`Semua (${activeCategoryDetail.count} tx)`}
                                  onClick={() => setSelectedSubCategory('')}
                                  sx={{
                                    bgcolor: !selectedSubCategory
                                      ? 'var(--color-mahogany-700)'
                                      : 'var(--color-background-primary)',
                                    border: `1px solid ${!selectedSubCategory ? 'var(--color-mahogany-700)' : 'var(--color-black-400)'}`,
                                    color: !selectedSubCategory ? '#FFFFFF' : 'var(--color-text-primary)',
                                    fontSize: '0.75rem',
                                    fontWeight: !selectedSubCategory ? 700 : 500,
                                    '&:focus, &.Mui-focusVisible': {
                                      bgcolor: !selectedSubCategory
                                        ? 'var(--color-mahogany-700)'
                                        : 'var(--color-background-primary)'
                                    }
                                  }}
                                />
                                {activeCategoryDetail.subList.map((s) => {
                                  const subActive = selectedSubCategory === s.sub;
                                  return (
                                    <Chip
                                      key={s.sub}
                                      size="small"
                                      clickable
                                      label={`${s.sub}: ${formatRupiah(s.amount)} (${s.pct}%)`}
                                      onClick={() => setSelectedSubCategory(subActive ? '' : s.sub)}
                                      sx={{
                                        bgcolor: subActive
                                          ? 'var(--color-mahogany-700)'
                                          : 'var(--color-background-primary)',
                                        border: `1px solid ${subActive ? 'var(--color-mahogany-700)' : 'var(--color-black-400)'}`,
                                        color: subActive ? '#FFFFFF' : 'var(--color-text-primary)',
                                        fontSize: '0.75rem',
                                        fontWeight: subActive ? 700 : 500,
                                        '&:focus, &.Mui-focusVisible': {
                                          bgcolor: subActive
                                            ? 'var(--color-mahogany-700)'
                                            : 'var(--color-background-primary)'
                                        }
                                      }}
                                    />
                                  );
                                })}
                              </Stack>
                            </Box>
                          )}
                        </Stack>
                      </Box>

                      {/* DRILL-DOWN DAFTAR TRANSAKSI DETAIL PER KATEGORI / SUB-KATEGORI */}
                      {activeCategoryDetail && (
                        <Box
                          sx={{
                            p: { xs: 1.5, sm: 2 },
                            borderRadius: '10px',
                            bgcolor: 'var(--color-black-200)',
                            border: '1px solid var(--color-black-400)'
                          }}
                        >
                          <Stack
                            direction={{ xs: 'column', sm: 'row' }}
                            justifyContent="space-between"
                            alignItems={{ xs: 'flex-start', sm: 'center' }}
                            spacing={0.5}
                            sx={{ mb: 1.5 }}
                          >
                            <Typography sx={{ fontSize: '0.875rem', fontWeight: 700, color: 'var(--color-text-primary)' }}>
                              Detail Transaksi: {activeCategoryDetail.category}
                              {selectedSubCategory ? ` › ${selectedSubCategory}` : ''}
                            </Typography>
                            <Typography sx={{ fontSize: '0.78rem', color: 'var(--color-text-secondary)' }}>
                              {drilldownTransactions.length} transaksi • Total{' '}
                              <strong style={{ color: 'var(--color-text-primary)' }}>
                                {formatRupiah(drilldownTransactions.reduce((acc, tx) => acc + tx.amount, 0))}
                              </strong>
                            </Typography>
                          </Stack>

                          {drilldownTransactions.length === 0 ? (
                            <Typography sx={{ fontSize: '0.8125rem', color: 'var(--color-text-secondary)' }}>
                              Tidak ada transaksi pada filter ini.
                            </Typography>
                          ) : (
                            <Stack spacing={1} sx={{ maxHeight: 380, overflowY: 'auto', pr: 0.25 }}>
                              {drilldownTransactions.map((tx) => {
                                const canEdit = canUserModifyTransaction(currentUser, tx);
                                return (
                                  <Stack
                                    key={tx.id}
                                    direction="row"
                                    justifyContent="space-between"
                                    alignItems="center"
                                    spacing={1.25}
                                    sx={{
                                      p: 1.25,
                                      borderRadius: '8px',
                                      bgcolor: 'var(--color-background-primary)',
                                      border: '1px solid var(--color-black-400)',
                                      minWidth: 0
                                    }}
                                  >
                                    <Box sx={{ minWidth: 0, flex: 1 }}>
                                      <Typography
                                        noWrap
                                        sx={{ fontSize: '0.84rem', fontWeight: 600, color: 'var(--color-text-primary)' }}
                                      >
                                        {tx.note || tx.subCategory || tx.category}
                                      </Typography>
                                      <Typography noWrap sx={{ fontSize: '0.74rem', color: 'var(--color-text-secondary)' }}>
                                        {formatDateDisplay(tx.date)}
                                        {tx.subCategory ? ` • ${tx.subCategory}` : ''} • {tx.createdBy || tx.role} • {tx.wallet}
                                        {tx.tag ? ` • #${tx.tag}` : ''}
                                      </Typography>
                                    </Box>
                                    <Stack direction="row" spacing={0.5} alignItems="center" sx={{ flexShrink: 0 }}>
                                      <Typography
                                        sx={{
                                          fontSize: '0.85rem',
                                          fontWeight: 700,
                                          fontVariantNumeric: 'tabular-nums',
                                          color:
                                            activeDonutTypeObj?.direction === 'in'
                                              ? 'var(--color-status-success-text)'
                                              : activeDonutTypeObj?.isSaving
                                                ? 'var(--color-status-info-text)'
                                                : 'var(--color-status-error-text)'
                                        }}
                                      >
                                        {formatRupiah(tx.amount)}
                                      </Typography>
                                      {canEdit && (
                                        <Tooltip title="Edit / pindahkan jenis transaksi">
                                          <IconButton
                                            size="small"
                                            onClick={() => setEditingTx(tx)}
                                            sx={{ p: 0.5, color: 'var(--color-text-secondary)' }}
                                          >
                                            <IconPencil size={15} />
                                          </IconButton>
                                        </Tooltip>
                                      )}
                                    </Stack>
                                  </Stack>
                                );
                              })}
                            </Stack>
                          )}
                        </Box>
                      )}
                    </Stack>
                  )}
                </FormSection>

                {/* Budget vs Realisasi + Pola Hari dalam Seminggu */}
                <Box
                  sx={{
                    display: 'grid',
                    gap: '20px',
                    gridTemplateColumns: { xs: '1fr', lg: '1.1fr 0.9fr' }
                  }}
                >
                  <FormSection
                    title="Budget vs Realisasi per Kategori"
                    subtitle={`Acuan batas budget bulan ${getMonthFullLabel(data.refMonth)} dibandingkan realisasi filter aktif`}
                    actions={
                      <Button component={Link} href="/budget-kategori" size="small" variant="outlined">
                        Atur Budget
                      </Button>
                    }
                  >
                    {data.budgetVsActual.length === 0 ? (
                      <EmptyState
                        headingLevel="h3"
                        illustration={
                          <Box
                            sx={{
                              width: 52,
                              height: 52,
                              borderRadius: '50%',
                              bgcolor: 'var(--color-black-300)',
                              color: 'var(--color-text-secondary)',
                              display: 'grid',
                              placeItems: 'center'
                            }}
                          >
                            <IconFunnel size={26} />
                          </Box>
                        }
                        title="Belum ada batas budget kategori"
                        description="Tetapkan batas pengeluaran per kategori agar perbandingan Budget vs Realisasi muncul di sini."
                      />
                    ) : (
                      <Box sx={{ width: '100%', minWidth: 0, overflow: 'hidden' }}>
                        <Chart
                          key={`bva-${mode}-${data.budgetVsActual.map((b) => `${b.spent}-${b.limit}`).join('_')}`}
                          type="bar"
                          height={Math.max(240, data.budgetVsActual.length * 48)}
                          series={[
                            { name: 'Realisasi', data: data.budgetVsActual.map((b) => b.spent) },
                            { name: 'Batas Budget', data: data.budgetVsActual.map((b) => b.limit) }
                          ]}
                          options={{
                            chart: {
                              background: 'transparent',
                              toolbar: { show: false },
                              fontFamily: 'Inter, sans-serif',
                              animations: { enabled: false }
                            },
                            theme: { mode: mode === ThemeMode.DARK ? 'dark' : 'light' },
                            colors: [chartTokens.expense, chartTokens.mutedBar],
                            plotOptions: {
                              bar: {
                                horizontal: true,
                                barHeight: '66%',
                                borderRadius: 4
                              }
                            },
                            dataLabels: { enabled: false },
                            xaxis: {
                              categories: data.budgetVsActual.map((b) => `${b.category} (${b.pct}%)`),
                              labels: {
                                style: { colors: chartTokens.label, fontSize: '11px' },
                                formatter: (val: string) => `Rp ${formatCompactRupiah(Number(val))}`
                              }
                            },
                            yaxis: {
                              labels: {
                                style: { colors: chartTokens.label, fontSize: '11px' },
                                maxWidth: 145
                              }
                            },
                            grid: { borderColor: chartTokens.grid, strokeDashArray: 4 },
                            legend: { position: 'bottom', fontSize: '12px', labels: { colors: chartTokens.label } },
                            tooltip: {
                              shared: true,
                              intersect: false,
                              y: { formatter: (val: number) => formatRupiah(val) }
                            }
                          }}
                        />
                      </Box>
                    )}
                  </FormSection>

                  <FormSection
                    title="Pola Belanja per Hari (Sen–Min)"
                    subtitle="Temukan hari dalam seminggu di mana pengeluaran cenderung memuncak"
                    actions={
                      peakWeekday ? (
                        <StatusPill label={`Puncak: ${peakWeekday.label}`} type="waiting" />
                      ) : undefined
                    }
                  >
                    {data.weekdayPattern.every((w) => w.total === 0) ? (
                      <EmptyState
                        headingLevel="h3"
                        illustration={
                          <Box
                            sx={{
                              width: 52,
                              height: 52,
                              borderRadius: '50%',
                              bgcolor: 'var(--color-black-300)',
                              color: 'var(--color-text-secondary)',
                              display: 'grid',
                              placeItems: 'center'
                            }}
                          >
                            <IconCalendar size={26} />
                          </Box>
                        }
                        title="Belum ada pola mingguan"
                        description="Belum ada transaksi pengeluaran pada periode ini."
                      />
                    ) : (
                      <Box sx={{ width: '100%', minWidth: 0, overflow: 'hidden' }}>
                        <Chart
                          key={`wd-${mode}-${data.weekdayPattern.map((w) => w.total).join('_')}`}
                          type="bar"
                          height={280}
                          series={[{ name: 'Total Pengeluaran', data: data.weekdayPattern.map((w) => w.total) }]}
                          options={{
                            chart: {
                              background: 'transparent',
                              toolbar: { show: false },
                              fontFamily: 'Inter, sans-serif',
                              animations: { enabled: false }
                            },
                            theme: { mode: mode === ThemeMode.DARK ? 'dark' : 'light' },
                            colors: data.weekdayPattern.map((w) =>
                              peakWeekday && w.dayIndex === peakWeekday.dayIndex
                                ? chartTokens.expense
                                : chartTokens.mahogany
                            ),
                            plotOptions: {
                              bar: {
                                distributed: true,
                                columnWidth: '56%',
                                borderRadius: 4
                              }
                            },
                            legend: { show: false },
                            dataLabels: { enabled: false },
                            xaxis: {
                              categories: data.weekdayPattern.map((w) => w.label),
                              labels: { style: { colors: chartTokens.label, fontSize: '12px' } },
                              axisBorder: { color: chartTokens.grid },
                              axisTicks: { color: chartTokens.grid }
                            },
                            yaxis: {
                              labels: {
                                style: { colors: chartTokens.label, fontSize: '11px' },
                                formatter: (val: number) => `Rp ${formatCompactRupiah(val)}`
                              }
                            },
                            grid: { borderColor: chartTokens.grid, strokeDashArray: 4 },
                            tooltip: {
                              y: {
                                formatter: (val: number, opts?: any) => {
                                  const row = data.weekdayPattern[opts?.dataPointIndex ?? 0];
                                  if (!row) return formatRupiah(val);
                                  return `${formatRupiah(val)} (${row.activeDays} hari aktif • avg ${formatRupiah(row.avgPerActiveDay)})`;
                                }
                              }
                            }
                          }}
                        />
                      </Box>
                    )}
                  </FormSection>
                </Box>

                {/* Top 5 Pengeluaran Terbesar + Kebiasaan / Catatan Paling Sering */}
                <Box
                  sx={{
                    display: 'grid',
                    gap: '20px',
                    gridTemplateColumns: { xs: '1fr', lg: '1fr 1fr' }
                  }}
                >
                  <FormSection
                    title="Top 5 Pengeluaran Terbesar"
                    subtitle="Transaksi pengeluaran dengan nominal paling besar pada periode & user terfilter"
                  >
                    {data.topExpenses.length === 0 ? (
                      <Typography sx={{ fontSize: '0.875rem', color: 'var(--color-text-secondary)' }}>
                        Belum ada pengeluaran pada filter ini.
                      </Typography>
                    ) : (
                      <Stack spacing={1.25}>
                        {data.topExpenses.map((tx, idx) => (
                          <Stack
                            key={tx.id}
                            direction="row"
                            spacing={1.25}
                            alignItems="center"
                            sx={{
                              p: 1.25,
                              borderRadius: '8px',
                              bgcolor: 'var(--color-black-200)',
                              border: '1px solid var(--color-black-400)',
                              minWidth: 0
                            }}
                          >
                            <Box
                              sx={{
                                width: 28,
                                height: 28,
                                borderRadius: '8px',
                                bgcolor: idx === 0 ? 'var(--color-mahogany-700)' : 'var(--color-black-300)',
                                color: idx === 0 ? '#FFFFFF' : 'var(--color-text-primary)',
                                display: 'grid',
                                placeItems: 'center',
                                fontSize: '0.75rem',
                                fontWeight: 700,
                                flexShrink: 0
                              }}
                            >
                              #{idx + 1}
                            </Box>
                            <Box sx={{ minWidth: 0, flex: 1 }}>
                              <Typography
                                noWrap
                                sx={{ fontSize: '0.875rem', fontWeight: 600, color: 'var(--color-text-primary)' }}
                              >
                                {tx.note || tx.subCategory || tx.category}
                              </Typography>
                              <Typography noWrap sx={{ fontSize: '0.75rem', color: 'var(--color-text-secondary)' }}>
                                {formatDateDisplay(tx.date)} • {tx.category}
                                {tx.subCategory ? ` / ${tx.subCategory}` : ''} • {tx.createdBy || tx.role} • {tx.wallet}
                              </Typography>
                            </Box>
                            <Typography
                              sx={{
                                fontSize: '0.875rem',
                                fontWeight: 700,
                                color: 'var(--color-status-error-text)',
                                fontVariantNumeric: 'tabular-nums',
                                flexShrink: 0
                              }}
                            >
                              {formatRupiah(tx.amount)}
                            </Typography>
                          </Stack>
                        ))}
                      </Stack>
                    )}
                  </FormSection>

                  <FormSection
                    title="Kebiasaan & Belanja Paling Sering"
                    subtitle="Item atau catatan yang berulang — bantu deteksi kebocoran kecil (latte factor)"
                  >
                    {data.frequentSpending.length === 0 ? (
                      <Typography sx={{ fontSize: '0.875rem', color: 'var(--color-text-secondary)' }}>
                        Belum ada pola pengeluaran berulang pada periode ini.
                      </Typography>
                    ) : (
                      <Stack spacing={1.25}>
                        {data.frequentSpending.map((item) => {
                          const avgEach = item.count > 0 ? Math.round(item.total / item.count) : 0;
                          return (
                            <Stack
                              key={`${item.label}-${item.category}`}
                              direction="row"
                              spacing={1.25}
                              alignItems="center"
                              sx={{
                                p: 1.25,
                                borderRadius: '8px',
                                bgcolor: 'var(--color-black-200)',
                                border: '1px solid var(--color-black-400)',
                                minWidth: 0
                              }}
                            >
                              <Box
                                sx={{
                                  width: 28,
                                  height: 28,
                                  borderRadius: '8px',
                                  bgcolor: 'var(--color-black-300)',
                                  color: 'var(--color-mahogany-700)',
                                  display: 'grid',
                                  placeItems: 'center',
                                  flexShrink: 0
                                }}
                              >
                                <IconRepeat size={15} />
                              </Box>
                              <Box sx={{ minWidth: 0, flex: 1 }}>
                                <Stack direction="row" spacing={0.75} alignItems="center">
                                  <Typography
                                    noWrap
                                    sx={{
                                      fontSize: '0.875rem',
                                      fontWeight: 600,
                                      color: 'var(--color-text-primary)'
                                    }}
                                  >
                                    {item.label}
                                  </Typography>
                                  <Chip
                                    size="small"
                                    label={`${item.count}x`}
                                    sx={{
                                      height: 20,
                                      fontSize: '0.7rem',
                                      fontWeight: 700,
                                      bgcolor: 'var(--color-mahogany-200)',
                                      color: 'var(--color-mahogany-800)'
                                    }}
                                  />
                                </Stack>
                                <Typography noWrap sx={{ fontSize: '0.75rem', color: 'var(--color-text-secondary)' }}>
                                  {item.category} • Rata-rata {formatRupiah(avgEach)} / transaksi
                                </Typography>
                              </Box>
                              <Typography
                                sx={{
                                  fontSize: '0.875rem',
                                  fontWeight: 700,
                                  color: 'var(--color-text-primary)',
                                  fontVariantNumeric: 'tabular-nums',
                                  flexShrink: 0
                                }}
                              >
                                {formatRupiah(item.total)}
                              </Typography>
                            </Stack>
                          );
                        })}
                      </Stack>
                    )}
                  </FormSection>
                </Box>

                {/* Rekap per Event / Tag */}
                {data.tagBreakdown.length > 0 && (
                  <FormSection
                    title="Rekap per Event / Tag (#Tag)"
                    subtitle="Total pengeluaran & pemasukan proyek khusus, liburan, atau acara bertag"
                  >
                    <Box
                      sx={{
                        display: 'grid',
                        gap: 1.5,
                        gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, 1fr)', md: 'repeat(3, 1fr)' }
                      }}
                    >
                      {data.tagBreakdown.map((item) => (
                        <Box
                          key={item.tag}
                          sx={{
                            p: 1.75,
                            borderRadius: '8px',
                            border: '1px solid var(--color-black-400)',
                            bgcolor: 'var(--color-black-200)'
                          }}
                        >
                          <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 0.75 }}>
                            <Stack direction="row" spacing={0.75} alignItems="center" sx={{ minWidth: 0 }}>
                              <IconTag size={15} color="var(--color-mahogany-700)" />
                              <Typography
                                noWrap
                                sx={{ fontSize: '0.875rem', fontWeight: 700, color: 'var(--color-text-primary)' }}
                              >
                                #{item.tag}
                              </Typography>
                            </Stack>
                            <Typography sx={{ fontSize: '0.75rem', color: 'var(--color-text-secondary)' }}>
                              {item.count} tx
                            </Typography>
                          </Stack>
                          <Typography
                            sx={{
                              fontSize: '0.9375rem',
                              fontWeight: 700,
                              color: 'var(--color-status-error-text)',
                              fontVariantNumeric: 'tabular-nums'
                            }}
                          >
                            Keluar: {formatRupiah(item.expense)}
                          </Typography>
                          {item.income > 0 && (
                            <Typography
                              sx={{
                                fontSize: '0.75rem',
                                color: 'var(--color-status-success-text)',
                                fontVariantNumeric: 'tabular-nums'
                              }}
                            >
                              Masuk: {formatRupiah(item.income)}
                            </Typography>
                          )}
                        </Box>
                      ))}
                    </Box>
                  </FormSection>
                )}
              </FormStack>
            </LippoTabPanel>

            {/* ==================== TAB 3: USER & DOMPET ==================== */}
            <LippoTabPanel tabsId="analitik-tabs" value="users" activeValue={activeTab}>
              <FormStack>
                {/* Grafik Perbandingan Multi-User + Tren 6 Siklus per User */}
                <Box
                  sx={{
                    display: 'grid',
                    gap: '20px',
                    gridTemplateColumns: { xs: '1fr', lg: '1fr 1fr' }
                  }}
                >
                  <FormSection
                    title="Perbandingan Multi-User"
                    subtitle="Perbandingan total pemasukan vs pengeluaran antar user pada periode aktif"
                  >
                    {data.userComparison.length === 0 ? (
                      <EmptyState
                        headingLevel="h3"
                        illustration={
                          <Box
                            sx={{
                              width: 52,
                              height: 52,
                              borderRadius: '50%',
                              bgcolor: 'var(--color-black-300)',
                              color: 'var(--color-text-secondary)',
                              display: 'grid',
                              placeItems: 'center'
                            }}
                          >
                            <IconUsers size={26} />
                          </Box>
                        }
                        title="Belum ada data user"
                        description="Catat transaksi untuk melihat perbandingan antar anggota."
                      />
                    ) : (
                      <Box sx={{ width: '100%', minWidth: 0, overflow: 'hidden' }}>
                        <Chart
                          key={`ucomp-${mode}-${data.userComparison.map((u) => `${u.key}-${u.expense}-${u.income}`).join('_')}`}
                          type="bar"
                          height={290}
                          series={[
                            { name: 'Pemasukan', data: data.userComparison.map((u) => u.income) },
                            { name: 'Pengeluaran', data: data.userComparison.map((u) => u.expense) }
                          ]}
                          options={{
                            chart: {
                              background: 'transparent',
                              toolbar: { show: false },
                              fontFamily: 'Inter, sans-serif',
                              animations: { enabled: false }
                            },
                            theme: { mode: mode === ThemeMode.DARK ? 'dark' : 'light' },
                            colors: [chartTokens.income, chartTokens.expense],
                            plotOptions: { bar: { columnWidth: '48%', borderRadius: 4 } },
                            dataLabels: { enabled: false },
                            xaxis: {
                              categories: data.userComparison.map((u) => u.label),
                              labels: { style: { colors: chartTokens.label, fontSize: '12px' } },
                              axisBorder: { color: chartTokens.grid },
                              axisTicks: { color: chartTokens.grid }
                            },
                            yaxis: {
                              labels: {
                                style: { colors: chartTokens.label, fontSize: '11px' },
                                formatter: (val: number) => `Rp ${formatCompactRupiah(val)}`
                              }
                            },
                            grid: { borderColor: chartTokens.grid, strokeDashArray: 4 },
                            legend: { position: 'bottom', fontSize: '12px', labels: { colors: chartTokens.label } },
                            tooltip: {
                              shared: true,
                              intersect: false,
                              y: { formatter: (val: number) => formatRupiah(val) }
                            }
                          }}
                        />
                      </Box>
                    )}
                  </FormSection>

                  <FormSection
                    title="Tren Pengeluaran 6 Siklus per User"
                    subtitle="Lacak tren belanja masing-masing anggota selama 6 siklus terakhir"
                  >
                    {data.perUserTrend.length === 0 ? (
                      <EmptyState
                        headingLevel="h3"
                        illustration={
                          <Box
                            sx={{
                              width: 52,
                              height: 52,
                              borderRadius: '50%',
                              bgcolor: 'var(--color-black-300)',
                              color: 'var(--color-text-secondary)',
                              display: 'grid',
                              placeItems: 'center'
                            }}
                          >
                            <IconFire size={26} />
                          </Box>
                        }
                        title="Belum ada tren per user"
                        description="Tambahkan pengeluaran dari beberapa user untuk membandingkan tren 6 siklus."
                      />
                    ) : (
                      <Box sx={{ width: '100%', minWidth: 0, overflow: 'hidden' }}>
                        <Chart
                          key={`utrend-${mode}-${data.perUserTrend.map((u) => `${u.key}-${u.data.join(',')}`).join('|')}`}
                          type="line"
                          height={290}
                          series={data.perUserTrend.map((u) => ({
                            name: u.label,
                            data: u.data
                          }))}
                          options={{
                            chart: {
                              background: 'transparent',
                              toolbar: { show: false },
                              fontFamily: 'Inter, sans-serif',
                              animations: { enabled: false }
                            },
                            theme: { mode: mode === ThemeMode.DARK ? 'dark' : 'light' },
                            colors: data.perUserTrend.map((u) => u.color),
                            stroke: { curve: 'smooth', width: 2.5 },
                            markers: { size: 4 },
                            dataLabels: { enabled: false },
                            xaxis: {
                              categories: data.sixMonths.map((m) => getMonthShortLabel(m)),
                              labels: { style: { colors: chartTokens.label, fontSize: '12px' } },
                              axisBorder: { color: chartTokens.grid },
                              axisTicks: { color: chartTokens.grid }
                            },
                            yaxis: {
                              labels: {
                                style: { colors: chartTokens.label, fontSize: '11px' },
                                formatter: (val: number) => `Rp ${formatCompactRupiah(val)}`
                              }
                            },
                            grid: { borderColor: chartTokens.grid, strokeDashArray: 4 },
                            legend: { position: 'bottom', fontSize: '12px', labels: { colors: chartTokens.label } },
                            tooltip: {
                              shared: true,
                              intersect: false,
                              y: { formatter: (val: number) => formatRupiah(val) }
                            }
                          }}
                        />
                      </Box>
                    )}
                  </FormSection>
                </Box>

                {/* Kartu Detail per User */}
                <FormSection
                  title="Rincian Kinerja per User"
                  subtitle="Klik 'Fokus User Ini' untuk melihat seluruh grafik Ringkasan & Kategori khusus user tersebut"
                >
                  {data.userComparison.length === 0 ? (
                    <Typography sx={{ fontSize: '0.875rem', color: 'var(--color-text-secondary)' }}>
                      Belum ada aktivitas user pada periode terfilter.
                    </Typography>
                  ) : (
                    <Box
                      sx={{
                        display: 'grid',
                        gap: 2,
                        gridTemplateColumns: { xs: '1fr', md: 'repeat(2, minmax(0, 1fr))', xl: 'repeat(3, minmax(0, 1fr))' }
                      }}
                    >
                      {data.userComparison.map((u) => {
                        const isSoleFocus = selectedMembers.length === 1 && selectedMembers[0] === u.key;
                        return (
                          <Box
                            key={u.key}
                            sx={{
                              p: 2,
                              borderRadius: '10px',
                              border: `1px solid ${
                                isSoleFocus ? 'var(--color-mahogany-700)' : 'var(--color-black-400)'
                              }`,
                              bgcolor: 'var(--color-black-200)',
                              display: 'flex',
                              flexDirection: 'column',
                              gap: 1.5,
                              minWidth: 0
                            }}
                          >
                            <Stack direction="row" justifyContent="space-between" alignItems="center" spacing={1}>
                              <Stack direction="row" spacing={0.75} alignItems="center" sx={{ minWidth: 0 }}>
                                <StatusPill label={u.label} type={u.statusType} />
                                {u.role && u.role.toLowerCase() !== u.label.toLowerCase() && (
                                  <Typography noWrap sx={{ fontSize: '0.75rem', color: 'var(--color-text-secondary)' }}>
                                    {u.role}
                                  </Typography>
                                )}
                              </Stack>
                              <Typography
                                sx={{ fontSize: '0.75rem', color: 'var(--color-text-secondary)', flexShrink: 0 }}
                              >
                                {u.count} tx
                              </Typography>
                            </Stack>

                            <Stack spacing={0.625}>
                              <Stack direction="row" justifyContent="space-between">
                                <Typography sx={{ fontSize: '0.8125rem', color: 'var(--color-text-secondary)' }}>
                                  Pengeluaran
                                </Typography>
                                <Typography
                                  sx={{
                                    fontSize: '0.9375rem',
                                    fontWeight: 700,
                                    color: 'var(--color-status-error-text)',
                                    fontVariantNumeric: 'tabular-nums'
                                  }}
                                >
                                  {formatRupiah(u.expense)}
                                </Typography>
                              </Stack>
                              <Stack direction="row" justifyContent="space-between">
                                <Typography sx={{ fontSize: '0.8125rem', color: 'var(--color-text-secondary)' }}>
                                  Pemasukan
                                </Typography>
                                <Typography
                                  sx={{
                                    fontSize: '0.875rem',
                                    fontWeight: 600,
                                    color: 'var(--color-status-success-text)',
                                    fontVariantNumeric: 'tabular-nums'
                                  }}
                                >
                                  {formatRupiah(u.income)}
                                </Typography>
                              </Stack>
                              <Stack direction="row" justifyContent="space-between">
                                <Typography sx={{ fontSize: '0.8125rem', color: 'var(--color-text-secondary)' }}>
                                  Selisih Bersih
                                </Typography>
                                <Typography
                                  sx={{
                                    fontSize: '0.875rem',
                                    fontWeight: 600,
                                    color:
                                      u.balance < 0
                                        ? 'var(--color-status-error-text)'
                                        : 'var(--color-text-primary)',
                                    fontVariantNumeric: 'tabular-nums'
                                  }}
                                >
                                  {formatRupiah(u.balance)}
                                </Typography>
                              </Stack>
                              <Stack direction="row" justifyContent="space-between">
                                <Typography sx={{ fontSize: '0.75rem', color: 'var(--color-text-secondary)' }}>
                                  Rata-rata / Transaksi Keluar
                                </Typography>
                                <Typography
                                  sx={{
                                    fontSize: '0.75rem',
                                    fontWeight: 600,
                                    color: 'var(--color-text-primary)',
                                    fontVariantNumeric: 'tabular-nums'
                                  }}
                                >
                                  {formatRupiah(u.avgExpenseTx)}
                                </Typography>
                              </Stack>
                            </Stack>

                            <LippoLinearProgress label="Porsi Pengeluaran (Filter Aktif)" value={u.expenseSharePct} />

                            {u.topCategories && u.topCategories.length > 0 && (
                              <Box>
                                <Typography
                                  sx={{ fontSize: '0.72rem', color: 'var(--color-text-secondary)', mb: 0.5 }}
                                >
                                  Kategori Terbesar:
                                </Typography>
                                <Stack direction="row" flexWrap="wrap" gap={0.5}>
                                  {u.topCategories.map((tc) => (
                                    <Chip
                                      key={tc.category}
                                      size="small"
                                      label={`${tc.category} ${tc.pct}%`}
                                      sx={{
                                        height: 22,
                                        fontSize: '0.7rem',
                                        bgcolor: 'var(--color-background-primary)',
                                        border: '1px solid var(--color-black-400)',
                                        color: 'var(--color-text-primary)'
                                      }}
                                    />
                                  ))}
                                </Stack>
                              </Box>
                            )}

                            <Box sx={{ mt: 'auto', pt: 0.5 }}>
                              <Button
                                size="small"
                                fullWidth
                                variant={isSoleFocus ? 'outlined' : 'contained'}
                                color="secondary"
                                onClick={() => {
                                  if (isSoleFocus) {
                                    setSelectedMembers([]);
                                  } else {
                                    setSelectedMembers([u.key]);
                                    setActiveTab('overview');
                                  }
                                }}
                              >
                                {isSoleFocus ? 'Tampilkan Semua User' : 'Fokus Analitik User Ini'}
                              </Button>
                            </Box>
                          </Box>
                        );
                      })}
                    </Box>
                  )}
                </FormSection>

                {/* Ringkasan & Saldo Dompet */}
                <FormSection
                  title="Ringkasan & Saldo Dompet"
                  subtitle={`Total saldo aktual gabungan: ${formatRupiah(metrics.totalWalletBalance)} • Aktivitas keluar/masuk mengikuti filter periode & user`}
                >
                  <Box
                    sx={{
                      display: 'grid',
                      gap: 1.5,
                      gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, minmax(0, 1fr))' }
                    }}
                  >
                    {data.walletBreakdown.map((w) => (
                      <Box
                        key={w.wallet}
                        sx={{
                          p: 1.75,
                          borderRadius: '8px',
                          border: '1px solid var(--color-black-400)',
                          bgcolor: 'var(--color-black-200)',
                          minWidth: 0
                        }}
                      >
                        <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 0.75 }}>
                          <Stack direction="row" spacing={1} alignItems="center" sx={{ minWidth: 0 }}>
                            <IconWallet size={16} color={w.color || 'var(--color-mahogany-700)'} />
                            <Typography
                              noWrap
                              sx={{ fontSize: '0.875rem', fontWeight: 600, color: 'var(--color-text-primary)' }}
                            >
                              {w.wallet}
                            </Typography>
                          </Stack>
                          <Typography
                            sx={{
                              fontSize: '0.875rem',
                              fontWeight: 700,
                              fontVariantNumeric: 'tabular-nums',
                              color:
                                w.actualBalance < 0 ? 'var(--color-status-error-text)' : 'var(--color-text-primary)',
                              flexShrink: 0
                            }}
                          >
                            {formatRupiah(w.actualBalance)}
                          </Typography>
                        </Stack>
                        <Stack direction="row" justifyContent="space-between" sx={{ mb: 1 }}>
                          <Typography sx={{ fontSize: '0.75rem', color: 'var(--color-status-success-text)' }}>
                            Masuk: {formatRupiah(w.income)}
                          </Typography>
                          <Typography
                            sx={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--color-status-error-text)' }}
                          >
                            Keluar: {formatRupiah(w.expense)} ({w.count} tx)
                          </Typography>
                        </Stack>
                        <LippoLinearProgress label="Porsi Pengeluaran Periode" value={w.pct} minimal />
                      </Box>
                    ))}
                  </Box>
                </FormSection>
              </FormStack>
            </LippoTabPanel>
          </>
        ) : null}
      </FormStack>

      <EditTransactionModal
        transaction={editingTx}
        onSave={handleSaveEditTx}
        onClose={() => setEditingTx(null)}
      />
    </>
  );
}
