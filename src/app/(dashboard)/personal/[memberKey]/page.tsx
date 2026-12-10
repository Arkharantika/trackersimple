'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import dynamic from 'next/dynamic';
import Avatar from '@mui/material/Avatar';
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
  ArrowLeft as IconBack,
  ArrowRight as IconArrowRight,
  ArrowUpRight as IconExpense,
  ArrowsLeftRight as IconTransfer,
  CalendarBlank as IconCalendar,
  ChartBar as IconChartBar,
  ChartLineUp as IconLineUp,
  ChartPieSlice as IconChart,
  Handshake as IconDebt,
  ListBullets as IconList,
  MagnifyingGlass as IconSearch,
  PencilSimple as IconPencil,
  PiggyBank as IconPiggy,
  Repeat as IconRepeat,
  Sparkle as IconSparkle,
  SquaresFour as IconGrid,
  Tag as IconTag,
  Trash as IconTrash,
  UserCircle as IconUserCircle,
  Wallet as IconWallet
} from '@phosphor-icons/react';

import PageHeader from 'ui-component/extended/PageHeader';
import { FormSection, FormStack } from 'ui-component/extended/FormLayout';
import Field from 'ui-component/extended/Field';
import StatusPill from 'ui-component/extended/StatusPill';
import LippoTabs, { LippoTabPanel } from 'ui-component/extended/LippoTabs';
import LippoAlert from 'ui-component/extended/LippoAlert';
import LippoAlertDialog from 'ui-component/extended/LippoAlertDialog';
import EmptyState from 'ui-component/extended/EmptyState';
import { LippoLinearProgress } from 'ui-component/extended/LippoProgress';
import EditTransactionModal, { EditTransactionPayload } from 'components/paradisa/EditTransactionModal';
import useConfig from 'hooks/useConfig';
import { useTracker } from 'contexts/TrackerContext';
import {
  DebtItem,
  RangeMode,
  RecurringItem,
  SavingsGoal,
  StatusPillType,
  Transaction,
  canUserModifyTransaction,
  diffDaysFromToday,
  formatCompactRupiah,
  formatDateDisplay,
  formatRupiah,
  getMonthFullLabel,
  getMonthShortLabel,
  getTodayDate,
  parseDateParts,
  shiftDateDays
} from 'lib/constants';
import { ThemeMode } from 'types/config';

const Chart = dynamic(() => import('react-apexcharts'), { ssr: false });

type DetailPreset = 'month' | '7d' | '30d' | '90d' | 'ytd' | 'all' | 'custom';
type DetailTab = 'overview' | 'transactions' | 'analytics' | 'other';

interface MemberIdentity {
  key: string;
  slug: string;
  userId: string;
  label: string;
  role: string;
  isAdmin: boolean;
  active: boolean;
  statusType: StatusPillType;
}

interface PersonProfile extends MemberIdentity {
  totalTxAllTime: number;
  totalIncomeAllTime: number;
  totalExpenseAllTime: number;
  firstTxDate: string;
  lastTxDate: string;
  favoriteWallet: string;
}

interface CategoryBreakdownRow {
  category: string;
  amount: number;
  count: number;
  pct: number;
  color: string;
  subList: { sub: string; amount: number; pct: number }[];
}

interface PersonalTypeBreakdown {
  key: string;
  name: string;
  direction: 'out' | 'in';
  includeInDailyAvg: boolean;
  isSaving: boolean;
  color: string;
  amount: number;
  count: number;
}

interface PersonalDetailPayload {
  person: PersonProfile;
  allMembers: MemberIdentity[];
  month: string;
  refMonth: string;
  cycleStartDay: number;
  cycleRange: { startDate: string; endDate: string };
  rangeMode: RangeMode;
  startDate: string;
  endDate: string;
  prevRange: { startDate: string; endDate: string } | null;
  summary: {
    income: number;
    expense: number;
    operationalExpense?: number;
    billsTotal?: number;
    savingsTotal?: number;
    totalOutflow?: number;
    transfer: number;
    balance: number;
    savingRate: number;
    txCount: number;
    expenseCount: number;
    operationalCount?: number;
    incomeCount: number;
    elapsedDays: number;
    avgDailyExpense: number;
    avgExpenseTx: number;
    familyExpenseSharePct: number;
    maxExpenseTx: Transaction | null;
  };
  prevSummary: {
    income: number;
    expense: number;
    operationalExpense?: number;
    balance: number;
  };
  typeBreakdown?: PersonalTypeBreakdown[];
  categoriesByType?: Record<string, CategoryBreakdownRow[]>;
  insights: { type: 'success' | 'warning' | 'error' | 'info' | 'neutral'; text: string }[];
  transactions: Transaction[];
  trend: { month: string; income: number; expense: number; balance: number }[];
  expenseCategories: CategoryBreakdownRow[];
  incomeCategories: CategoryBreakdownRow[];
  dailySeries: { date: string; label: string; income: number; expense: number; cumulativeNet: number }[];
  weekdayPattern: { dayIndex: number; label: string; total: number; avgPerActiveDay: number; activeDays: number }[];
  topExpenses: Transaction[];
  frequentSpending: { label: string; category: string; count: number; total: number }[];
  walletBreakdown: {
    wallet: string;
    color: string;
    income: number;
    expense: number;
    transferOut: number;
    count: number;
    pct: number;
  }[];
  tagBreakdown: { tag: string; expense: number; income: number; count: number }[];
  goals: SavingsGoal[];
  debts: DebtItem[];
  recurring: RecurringItem[];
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
      mahogany: isDark ? '#9B4646' : '#602626'
    }),
    [isDark]
  );
}

function getInitials(name: string): string {
  const parts = String(name || 'U')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return 'U';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

function calcDeltaPct(current: number, prev: number): number | null {
  if (prev <= 0) return null;
  return Math.round(((current - prev) / prev) * 100);
}

const PRESETS: { id: DetailPreset; label: string }[] = [
  { id: 'month', label: 'Bulan Dipilih' },
  { id: '7d', label: '7 Hari' },
  { id: '30d', label: '30 Hari' },
  { id: '90d', label: '90 Hari' },
  { id: 'ytd', label: 'Tahun Ini' },
  { id: 'all', label: 'Semua Waktu' }
];

export default function PersonalDetailPage() {
  const params = useParams();
  const router = useRouter();
  const memberKey = String(params?.memberKey || '');

  const { mode } = useConfig();
  const chartTokens = useThemeChartTokens(mode);
  const {
    currentUser,
    activeTransactionTypes,
    getTypeInfo,
    month: ctxMonth,
    cycleRange: ctxCycleRange,
    rangeMode: ctxRangeMode,
    rangeStart: ctxRangeStart,
    rangeEnd: ctxRangeEnd,
    fetchDashboard,
    notify
  } = useTracker();

  // Period filter states
  const [preset, setPreset] = useState<DetailPreset>(() =>
    ctxRangeMode === 'all' ? 'all' : ctxRangeMode === 'custom' ? 'custom' : 'month'
  );
  const [rangeMode, setRangeMode] = useState<RangeMode>(ctxRangeMode);
  const [startDate, setStartDate] = useState<string>(ctxRangeStart || ctxCycleRange.startDate);
  const [endDate, setEndDate] = useState<string>(ctxRangeEnd || ctxCycleRange.endDate);

  // Page tab & interactive states
  const [activeTab, setActiveTab] = useState<DetailTab>('overview');
  const [donutType, setDonutType] = useState<string>('expense');
  const [selectedCategory, setSelectedCategory] = useState<string>('');
  const [selectedSubCategory, setSelectedSubCategory] = useState<string>('');

  // Transaction list filter states (Tab Transaksi)
  const [txSearch, setTxSearch] = useState('');
  const [txTypeFilter, setTxTypeFilter] = useState<string>('all');
  const [txWalletFilter, setTxWalletFilter] = useState('all');
  const [txCategoryFilter, setTxCategoryFilter] = useState('all');
  const [txVisibleCount, setTxVisibleCount] = useState(40);

  // Edit / Delete transaction modals
  const [editingTx, setEditingTx] = useState<Transaction | null>(null);
  const [deletingTx, setDeletingTx] = useState<Transaction | null>(null);
  const [deleting, setDeleting] = useState(false);

  // Server data states
  const [data, setData] = useState<PersonalDetailPayload | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string>('');
  const [reloadNonce, setReloadNonce] = useState<number>(0);

  // Sync with global Header month picker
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

  useEffect(() => {
    if (rangeMode === 'month') {
      setStartDate(ctxCycleRange.startDate);
      setEndDate(ctxCycleRange.endDate);
    }
  }, [rangeMode, ctxCycleRange.startDate, ctxCycleRange.endDate]);

  // Reset transaction local filters when switching person
  useEffect(() => {
    setTxSearch('');
    setTxTypeFilter('all');
    setTxWalletFilter('all');
    setTxCategoryFilter('all');
    setTxVisibleCount(40);
    setSelectedCategory('');
  }, [memberKey]);

  // Fetch /api/personal/[memberKey]
  useEffect(() => {
    if (!memberKey) return;
    const controller = new AbortController();
    setLoading(true);
    setError('');

    const qs = new URLSearchParams();
    qs.set('month', ctxMonth);
    qs.set('rangeMode', rangeMode);
    if (rangeMode === 'custom') {
      if (startDate) qs.set('startDate', startDate);
      if (endDate) qs.set('endDate', endDate);
    }

    fetch(`/api/personal/${encodeURIComponent(memberKey)}?${qs.toString()}`, {
      signal: controller.signal,
      cache: 'no-store'
    })
      .then(async (res) => {
        const json = await res.json();
        if (!res.ok) throw new Error(json?.error || 'Gagal memuat data detail person.');
        return json as PersonalDetailPayload;
      })
      .then((payload) => {
        setData(payload);
        setLoading(false);
      })
      .catch((err) => {
        if (err?.name === 'AbortError') return;
        setError(err?.message || 'Gagal memuat data detail person.');
        setLoading(false);
      });

    return () => controller.abort();
  }, [memberKey, ctxMonth, rangeMode, startDate, endDate, reloadNonce]);

  const handleSelectPreset = useCallback(
    (nextPreset: DetailPreset) => {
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
      setTxVisibleCount(40);
    },
    [ctxCycleRange.startDate, ctxCycleRange.endDate]
  );

  const handleStartDateChange = useCallback(
    (val: string) => {
      setPreset('custom');
      setRangeMode('custom');
      setStartDate(val);
      if (val && endDate && val > endDate) setEndDate(val);
      else if (val && !endDate) setEndDate(getTodayDate());
    },
    [endDate]
  );

  const handleEndDateChange = useCallback(
    (val: string) => {
      setPreset('custom');
      setRangeMode('custom');
      setEndDate(val);
      if (val && startDate && val < startDate) setStartDate(val);
      else if (val && !startDate) setStartDate(val);
    },
    [startDate]
  );

  // Edit & Delete handlers
  const handleSaveEdit = async (id: string, payload: EditTransactionPayload) => {
    const res = await fetch(`/api/transactions/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json?.error || 'Gagal memperbarui transaksi.');
    notify('Transaksi berhasil diperbarui.', 'success');
    setEditingTx(null);
    setReloadNonce((n) => n + 1);
    await fetchDashboard({}, true);
  };

  const handleConfirmDelete = async () => {
    if (!deletingTx) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/transactions/${deletingTx.id}`, { method: 'DELETE' });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error || 'Gagal menghapus transaksi.');
      notify('Transaksi berhasil dihapus.', 'success');
      setDeletingTx(null);
      setReloadNonce((n) => n + 1);
      await fetchDashboard({}, true);
    } catch (err: any) {
      notify(err?.message || 'Gagal menghapus transaksi.', 'error');
    } finally {
      setDeleting(false);
    }
  };

  // Filtered transactions inside Tab Transaksi
  const personWalletOptions = useMemo(() => {
    const set = new Set<string>();
    (data?.transactions || []).forEach((tx) => {
      if (tx.wallet) set.add(tx.wallet);
      if (tx.toWallet) set.add(tx.toWallet);
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [data?.transactions]);

  const personCategoryOptions = useMemo(() => {
    const set = new Set<string>();
    (data?.transactions || []).forEach((tx) => {
      if (tx.category) set.add(tx.category);
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [data?.transactions]);

  const filteredTransactions = useMemo(() => {
    const list = data?.transactions || [];
    const q = txSearch.trim().toLowerCase();
    return list.filter((tx) => {
      if (txTypeFilter !== 'all' && tx.type !== txTypeFilter) return false;
      if (txWalletFilter !== 'all' && tx.wallet !== txWalletFilter && tx.toWallet !== txWalletFilter) return false;
      if (txCategoryFilter !== 'all' && tx.category !== txCategoryFilter) return false;
      if (q) {
        const hay = `${tx.note} ${tx.category} ${tx.subCategory} ${tx.wallet} ${tx.toWallet} ${tx.tag} ${tx.date}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [data?.transactions, txSearch, txTypeFilter, txWalletFilter, txCategoryFilter]);

  const filteredTxTotals = useMemo(() => {
    let inc = 0;
    let exp = 0;
    filteredTransactions.forEach((tx) => {
      const ti = getTypeInfo(tx.type);
      if (ti.direction === 'in') inc += tx.amount;
      else if (!ti.isTransfer && !ti.isSaving) exp += tx.amount;
    });
    return { inc, exp };
  }, [filteredTransactions, getTypeInfo]);

  const hasTxFilter =
    txSearch.trim() !== '' || txTypeFilter !== 'all' || txWalletFilter !== 'all' || txCategoryFilter !== 'all';

  // Donut datasets untuk semua Jenis (Pengeluaran, Bills, Savings/Invest, Pemasukan, + custom Jenis)
  const availableDonutTypes = useMemo(() => {
    if (data?.typeBreakdown && data.typeBreakdown.length > 0) return data.typeBreakdown;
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
    if (data.categoriesByType && data.categoriesByType[donutType]) return data.categoriesByType[donutType];
    return donutType === 'income' ? data.incomeCategories : data.expenseCategories;
  }, [data, donutType]);

  const activeDonutTotal = useMemo(() => {
    return activeDonutTypeObj?.amount ?? activeDonutList.reduce((acc, c) => acc + c.amount, 0);
  }, [activeDonutTypeObj, activeDonutList]);

  const activeCategoryDetail = useMemo(() => {
    if (activeDonutList.length === 0) return null;
    return activeDonutList.find((c) => c.category === selectedCategory) || activeDonutList[0];
  }, [activeDonutList, selectedCategory]);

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

  const overviewCategoryDetail = useMemo(() => {
    if (!data || data.expenseCategories.length === 0) return null;
    return data.expenseCategories.find((c) => c.category === selectedCategory) || data.expenseCategories[0];
  }, [data, selectedCategory]);

  const peakWeekday = useMemo(() => {
    if (!data?.weekdayPattern?.length) return null;
    const top = [...data.weekdayPattern].sort((a, b) => b.total - a.total)[0];
    return top && top.total > 0 ? top : null;
  }, [data?.weekdayPattern]);

  const periodText = useMemo(() => {
    if (rangeMode === 'all') return 'Semua Waktu';
    if (rangeMode === 'custom' && startDate && endDate) {
      return `${formatDateDisplay(startDate)} – ${formatDateDisplay(endDate)}`;
    }
    return `${getMonthFullLabel(ctxMonth)} (${formatDateDisplay(ctxCycleRange.startDate)} – ${formatDateDisplay(ctxCycleRange.endDate)})`;
  }, [rangeMode, startDate, endDate, ctxMonth, ctxCycleRange]);

  const incomeDelta = data ? calcDeltaPct(data.summary.income, data.prevSummary.income) : null;
  const expenseDelta = data ? calcDeltaPct(data.summary.expense, data.prevSummary.expense) : null;
  const isMe = Boolean(currentUser && data?.person?.userId && data.person.userId === currentUser.id);

  const renderTransactionRow = (tx: Transaction) => {
    const tInfo = getTypeInfo(tx.type);
    const isIncome = tInfo.direction === 'in';
    const isTransfer = tInfo.isTransfer;
    const isSavingTx = tInfo.isSaving;
    const canModify = canUserModifyTransaction(currentUser, tx);
    const parts = parseDateParts(tx.date);

    return (
      <Box
        key={tx.id}
        sx={{
          p: { xs: 1.25, sm: 1.5 },
          borderRadius: '10px',
          bgcolor: 'var(--color-black-200)',
          border: '1px solid var(--color-black-400)',
          display: 'flex',
          alignItems: 'center',
          gap: { xs: 1.25, sm: 1.5 },
          minWidth: 0
        }}
      >
        {/* Date Pill */}
        <Box
          sx={{
            width: 44,
            minHeight: 44,
            borderRadius: '8px',
            bgcolor: 'var(--color-background-primary)',
            border: '1px solid var(--color-black-400)',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0,
            py: 0.5
          }}
        >
          <Typography sx={{ fontSize: '0.875rem', fontWeight: 700, lineHeight: 1.1, color: 'var(--color-text-primary)' }}>
            {parts.day}
          </Typography>
          <Typography sx={{ fontSize: '0.65rem', color: 'var(--color-text-secondary)', textTransform: 'uppercase' }}>
            {parts.monthShort}
          </Typography>
        </Box>

        {/* Main 2-line content */}
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Stack direction="row" justifyContent="space-between" alignItems="baseline" spacing={1}>
            <Typography
              noWrap
              sx={{
                fontSize: '0.875rem',
                fontWeight: 600,
                color: 'var(--color-text-primary)',
                minWidth: 0
              }}
            >
              {tx.note || (isTransfer ? `${tx.wallet} → ${tx.toWallet}` : tx.subCategory || tx.category)}
            </Typography>
            <Typography
              sx={{
                fontSize: { xs: '0.875rem', sm: '0.9375rem' },
                fontWeight: 700,
                fontVariantNumeric: 'tabular-nums',
                flexShrink: 0,
                color: isIncome
                  ? 'var(--color-status-success-text)'
                  : isTransfer || isSavingTx
                    ? 'var(--color-status-info-text)'
                    : 'var(--color-status-error-text)'
              }}
            >
              {isIncome ? '+' : isTransfer ? '⇄ ' : '-'}
              {formatRupiah(tx.amount)}
            </Typography>
          </Stack>

          <Stack
            direction="row"
            justifyContent="space-between"
            alignItems="center"
            spacing={1}
            sx={{ mt: 0.375, minWidth: 0 }}
          >
            <Typography noWrap sx={{ fontSize: '0.75rem', color: 'var(--color-text-secondary)', minWidth: 0 }}>
              {isTransfer
                ? `Transfer • ${tx.wallet} → ${tx.toWallet}`
                : `${tx.category}${tx.subCategory ? ` / ${tx.subCategory}` : ''} • ${tx.wallet}`}
              {tx.tag ? ` • #${tx.tag}` : ''}
            </Typography>

            {canModify && (
              <Stack direction="row" spacing={0.25} sx={{ flexShrink: 0 }}>
                <Tooltip title="Edit transaksi">
                  <IconButton
                    size="small"
                    aria-label={`Edit ${tx.note || tx.category}`}
                    onClick={() => setEditingTx(tx)}
                    sx={{ p: 0.5, color: 'var(--color-text-secondary)' }}
                  >
                    <IconPencil size={15} />
                  </IconButton>
                </Tooltip>
                <Tooltip title="Hapus transaksi">
                  <IconButton
                    size="small"
                    aria-label={`Hapus ${tx.note || tx.category}`}
                    onClick={() => setDeletingTx(tx)}
                    sx={{ p: 0.5, color: 'var(--color-status-error-text)' }}
                  >
                    <IconTrash size={15} />
                  </IconButton>
                </Tooltip>
              </Stack>
            )}
          </Stack>
        </Box>
      </Box>
    );
  };

  return (
    <>
      <PageHeader
        title={data?.person ? `Data Person: ${data.person.label}` : 'Detail Person'}
        description={
          data?.person
            ? `Semua data transaksi, analitik, tabungan, hutang & jadwal rutin ${data.person.label} (${data.person.role}) — ${periodText}`
            : 'Memuat halaman khusus anggota keluarga...'
        }
        actions={
          <Button
            component={Link}
            href="/personal"
            size="small"
            variant="outlined"
            startIcon={<IconBack size={15} />}
          >
            Semua Person
          </Button>
        }
      />

      <FormStack>
        {error && (
          <LippoAlert
            severity="error"
            title="Data person tidak dapat dimuat"
            description={error}
            action={
              <Stack direction="row" spacing={1}>
                <Button size="small" variant="outlined" onClick={() => setReloadNonce((n) => n + 1)}>
                  Coba Lagi
                </Button>
                <Button component={Link} href="/personal" size="small" variant="contained" color="secondary">
                  Kembali
                </Button>
              </Stack>
            }
          />
        )}

        {loading && !data ? (
          <Box sx={{ py: 8, display: 'grid', placeItems: 'center', gap: 1.5 }}>
            <CircularProgress size={32} />
            <Typography sx={{ fontSize: '0.875rem', color: 'var(--color-text-secondary)' }}>
              Memuat seluruh data personal...
            </Typography>
          </Box>
        ) : data ? (
          <>
            {/* ==================== HERO PROFILE & QUICK PERSON SWITCHER ==================== */}
            <Box
              sx={{
                p: { xs: 1.75, sm: 2.25 },
                borderRadius: '12px',
                bgcolor: 'var(--color-background-primary)',
                border: '1px solid var(--color-black-400)',
                display: 'flex',
                flexDirection: 'column',
                gap: 1.75
              }}
            >
              <Stack
                direction={{ xs: 'column', md: 'row' }}
                justifyContent="space-between"
                alignItems={{ xs: 'flex-start', md: 'center' }}
                spacing={1.5}
              >
                <Stack direction="row" spacing={1.5} alignItems="center" sx={{ minWidth: 0 }}>
                  <Avatar
                    sx={{
                      width: 52,
                      height: 52,
                      bgcolor: 'var(--color-mahogany-700)',
                      color: '#FFFFFF',
                      fontWeight: 700,
                      fontSize: '1.125rem',
                      flexShrink: 0
                    }}
                  >
                    {getInitials(data.person.label)}
                  </Avatar>
                  <Box sx={{ minWidth: 0 }}>
                    <Stack direction="row" spacing={0.75} alignItems="center" flexWrap="wrap">
                      <Typography sx={{ fontSize: '1.125rem', fontWeight: 700, color: 'var(--color-text-primary)' }}>
                        {data.person.label}
                      </Typography>
                      <StatusPill label={data.person.role} type={data.person.statusType} />
                      {isMe && (
                        <Chip
                          size="small"
                          label="Akun Anda"
                          sx={{
                            height: 20,
                            fontSize: '0.7rem',
                            fontWeight: 700,
                            bgcolor: 'var(--color-mahogany-200)',
                            color: 'var(--color-mahogany-800)'
                          }}
                        />
                      )}
                      {data.person.isAdmin && (
                        <Chip
                          size="small"
                          label="Admin"
                          sx={{
                            height: 20,
                            fontSize: '0.7rem',
                            fontWeight: 600,
                            bgcolor: 'var(--color-black-200)',
                            border: '1px solid var(--color-black-400)',
                            color: 'var(--color-text-primary)'
                          }}
                        />
                      )}
                    </Stack>
                    <Typography sx={{ fontSize: '0.78rem', color: 'var(--color-text-secondary)', mt: 0.5 }}>
                      Total histori: <strong>{data.person.totalTxAllTime} transaksi</strong> • Dompet favorit:{' '}
                      <strong>{data.person.favoriteWallet}</strong>
                      {data.person.lastTxDate ? ` • Terakhir aktif ${formatDateDisplay(data.person.lastTxDate)}` : ''}
                    </Typography>
                  </Box>
                </Stack>

                {/* All-time lifetime compact counters */}
                <Stack
                  direction="row"
                  spacing={1.25}
                  sx={{ width: { xs: '100%', md: 'auto' }, flexShrink: 0 }}
                >
                  <Box
                    sx={{
                      flex: { xs: 1, md: 'none' },
                      px: 1.5,
                      py: 1,
                      borderRadius: '8px',
                      bgcolor: 'var(--color-black-200)',
                      border: '1px solid var(--color-black-400)'
                    }}
                  >
                    <Typography sx={{ fontSize: '0.7rem', color: 'var(--color-text-secondary)' }}>
                      Masuk Sepanjang Waktu
                    </Typography>
                    <Typography
                      sx={{
                        fontSize: '0.875rem',
                        fontWeight: 700,
                        color: 'var(--color-status-success-text)',
                        fontVariantNumeric: 'tabular-nums'
                      }}
                    >
                      {formatRupiah(data.person.totalIncomeAllTime)}
                    </Typography>
                  </Box>
                  <Box
                    sx={{
                      flex: { xs: 1, md: 'none' },
                      px: 1.5,
                      py: 1,
                      borderRadius: '8px',
                      bgcolor: 'var(--color-black-200)',
                      border: '1px solid var(--color-black-400)'
                    }}
                  >
                    <Typography sx={{ fontSize: '0.7rem', color: 'var(--color-text-secondary)' }}>
                      Keluar Sepanjang Waktu
                    </Typography>
                    <Typography
                      sx={{
                        fontSize: '0.875rem',
                        fontWeight: 700,
                        color: 'var(--color-status-error-text)',
                        fontVariantNumeric: 'tabular-nums'
                      }}
                    >
                      {formatRupiah(data.person.totalExpenseAllTime)}
                    </Typography>
                  </Box>
                </Stack>
              </Stack>

              {/* Quick switcher antar person */}
              {data.allMembers.length > 1 && (
                <Stack
                  direction="row"
                  alignItems="center"
                  flexWrap="wrap"
                  gap={0.75}
                  sx={{ pt: 1.25, borderTop: '1px solid var(--color-black-400)' }}
                >
                  <Typography sx={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--color-text-secondary)', mr: 0.5 }}>
                    Pindah Person:
                  </Typography>
                  {data.allMembers.map((m) => {
                    const active = m.key === data.person.key;
                    return (
                      <Chip
                        key={m.key}
                        size="small"
                        label={m.role && m.role.toLowerCase() !== m.label.toLowerCase() ? `${m.label} (${m.role})` : m.label}
                        clickable={!active}
                        onClick={() => {
                          if (!active) router.push(`/personal/${m.slug}`);
                        }}
                        sx={{
                          fontSize: '0.75rem',
                          fontWeight: active ? 700 : 500,
                          bgcolor: active ? 'var(--color-mahogany-700)' : 'var(--color-black-200)',
                          color: active ? '#FFFFFF' : 'var(--color-text-primary)',
                          border: `1px solid ${active ? 'var(--color-mahogany-700)' : 'var(--color-black-400)'}`,
                          '&:hover': {
                            bgcolor: active ? 'var(--color-mahogany-700)' : 'var(--color-black-300)'
                          },
                          '&:focus, &.Mui-focusVisible': {
                            bgcolor: active ? 'var(--color-mahogany-700)' : 'var(--color-black-200)'
                          }
                        }}
                      />
                    );
                  })}
                </Stack>
              )}
            </Box>

            {/* ==================== PERIOD FILTER BAR ==================== */}
            <FormSection
              title="Rentang Waktu Data"
              subtitle={`Filter periode untuk seluruh ringkasan, transaksi, dan grafik ${data.person.label}.`}
              actions={
                <Stack direction="row" spacing={1} alignItems="center">
                  {loading && (
                    <Stack direction="row" spacing={0.75} alignItems="center">
                      <CircularProgress size={14} />
                      <Typography sx={{ fontSize: '0.75rem', color: 'var(--color-text-secondary)' }}>Memuat...</Typography>
                    </Stack>
                  )}
                  {preset !== 'month' && (
                    <Button
                      size="small"
                      variant="outlined"
                      startIcon={<IconReset size={14} />}
                      onClick={() => handleSelectPreset('month')}
                    >
                      Bulan Ini
                    </Button>
                  )}
                </Stack>
              }
            >
              <Box
                sx={{
                  display: 'grid',
                  gap: 1.5,
                  gridTemplateColumns: { xs: '1fr', lg: '1fr auto' },
                  alignItems: 'end'
                }}
              >
                <Box sx={{ minWidth: 0 }}>
                  <Stack direction="row" flexWrap="wrap" gap={0.75}>
                    {PRESETS.map((opt) => {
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
            </FormSection>

            {/* ==================== 4 KPI CARDS ==================== */}
            <Box
              sx={{
                display: 'grid',
                gap: { xs: 1.25, sm: 2 },
                gridTemplateColumns: { xs: 'repeat(2, minmax(0, 1fr))', lg: 'repeat(4, minmax(0, 1fr))' }
              }}
            >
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
                  Arus Kas Bersih
                </Typography>
                <Typography
                  sx={{
                    fontSize: { xs: '1rem', sm: '1.25rem' },
                    fontWeight: 700,
                    mt: 0.5,
                    fontVariantNumeric: 'tabular-nums',
                    color:
                      data.summary.balance < 0 ? 'var(--color-status-error-text)' : 'var(--color-text-primary)',
                    wordBreak: 'break-word'
                  }}
                >
                  {formatRupiah(data.summary.balance)}
                </Typography>
                <Box sx={{ mt: 0.75 }}>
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
                </Box>
              </Box>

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
                    Pemasukan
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
                      </Box>
                    </>
                  )}
                </Typography>
              </Box>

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
                    Pengeluaran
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
                  {formatRupiah(data.summary.expense)}
                </Typography>
                <Typography sx={{ fontSize: '0.75rem', color: 'var(--color-text-secondary)', mt: 0.5 }}>
                  {data.summary.expenseCount} tx • {data.summary.familyExpenseSharePct}% keluarga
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
                      </Box>
                    </>
                  )}
                </Typography>
              </Box>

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
                  Rata-rata / Hari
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
                  Avg/tx: {formatCompactRupiah(data.summary.avgExpenseTx)} ({data.summary.elapsedDays} hr)
                </Typography>
              </Box>
            </Box>

            {/* ==================== 4 PAGE TABS (MOBILE-SAFE FIT) ==================== */}
            <Box sx={{ borderBottom: '1px solid var(--color-black-400)' }}>
              <LippoTabs
                id="personal-detail-tabs"
                level="page"
                ariaLabel="Tab detail person"
                value={activeTab}
                onChange={(val) => setActiveTab(val as DetailTab)}
                sx={{
                  '& .MuiTab-iconWrapper': {
                    display: { xs: 'none', sm: 'inline-flex' }
                  },
                  '& .MuiTab-root': {
                    px: { xs: '6px', sm: '16px' }
                  }
                }}
                items={[
                  { value: 'overview', label: 'Ringkasan', icon: <IconGrid size={15} /> },
                  { value: 'transactions', label: 'Transaksi', icon: <IconList size={15} /> },
                  { value: 'analytics', label: 'Analitik', icon: <IconLineUp size={15} /> },
                  { value: 'other', label: 'Lainnya', icon: <IconPiggy size={15} /> }
                ]}
              />
            </Box>

            {/* ==================== TAB 1: RINGKASAN ==================== */}
            <LippoTabPanel tabsId="personal-detail-tabs" value="overview" activeValue={activeTab}>
              <FormStack>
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
                        Ringkasan Cerdas — {data.person.label}
                      </Typography>
                    </Stack>
                    <Box
                      sx={{
                        display: 'grid',
                        gap: 1,
                        gridTemplateColumns: { xs: '1fr', md: 'repeat(2, minmax(0, 1fr))' }
                      }}
                    >
                      {data.insights.map((ins, idx) => (
                        <Stack
                          key={idx}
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
                            <StatusPill
                              label={
                                ins.type === 'success'
                                  ? 'Positif'
                                  : ins.type === 'warning'
                                    ? 'Perhatian'
                                    : ins.type === 'error'
                                      ? 'Defisit'
                                      : ins.type === 'info'
                                        ? 'Sorotan'
                                        : 'Info'
                              }
                              type={
                                ins.type === 'warning'
                                  ? 'waiting'
                                  : ins.type === 'error'
                                    ? 'error'
                                    : ins.type === 'success'
                                      ? 'success'
                                      : ins.type === 'info'
                                        ? 'info'
                                        : 'neutral'
                              }
                            />
                          </Box>
                          <Typography sx={{ fontSize: '0.8125rem', color: 'var(--color-text-primary)', lineHeight: 1.45 }}>
                            {ins.text}
                          </Typography>
                        </Stack>
                      ))}
                    </Box>
                  </Box>
                )}

                {/* Tren 6 Siklus + Donut Kategori Pengeluaran */}
                <Box
                  sx={{
                    display: 'grid',
                    gap: '20px',
                    gridTemplateColumns: { xs: '1fr', lg: '1.25fr 1fr' }
                  }}
                >
                  <FormSection
                    title="Tren 6 Siklus Terakhir"
                    subtitle={`Pemasukan vs Pengeluaran khusus ${data.person.label}`}
                  >
                    {data.trend.every((t) => t.income === 0 && t.expense === 0) ? (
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
                        title="Belum ada data tren"
                        description={`Belum ada transaksi ${data.person.label} dalam 6 siklus terakhir.`}
                      />
                    ) : (
                      <Box sx={{ width: '100%', minWidth: 0, overflow: 'hidden' }}>
                        <Chart
                          key={`p-trend-${mode}-${data.person.key}-${data.trend.map((t) => `${t.income}-${t.expense}`).join('_')}`}
                          type="bar"
                          height={290}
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

                  <FormSection
                    title="Pos Pengeluaran Terbesar"
                    subtitle="Klik kategori untuk melihat rincian sub-kategori"
                  >
                    {data.expenseCategories.length === 0 ? (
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
                            <IconChart size={26} />
                          </Box>
                        }
                        title="Belum ada pengeluaran"
                        description="Tidak ada pengeluaran pada periode yang dipilih."
                      />
                    ) : (
                      <Stack spacing={1.5}>
                        <Box sx={{ display: 'grid', placeItems: 'center', minHeight: 190 }}>
                          <Chart
                            key={`p-ov-donut-${mode}-${data.person.key}-${data.summary.expense}`}
                            type="donut"
                            width={200}
                            height={200}
                            series={data.expenseCategories.map((c) => c.amount)}
                            options={{
                              chart: {
                                background: 'transparent',
                                animations: { enabled: false },
                                fontFamily: 'Inter, sans-serif'
                              },
                              theme: { mode: mode === ThemeMode.DARK ? 'dark' : 'light' },
                              labels: data.expenseCategories.map((c) => c.category),
                              colors: data.expenseCategories.map((c) => c.color),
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
                                      name: { show: true, fontSize: '11px', color: chartTokens.label, offsetY: -6 },
                                      value: {
                                        show: true,
                                        fontSize: '14px',
                                        fontWeight: 700,
                                        offsetY: 4,
                                        color: chartTokens.valueColor,
                                        formatter: (val: string) => `Rp ${formatCompactRupiah(Number(val))}`
                                      },
                                      total: {
                                        show: true,
                                        label: 'Total Keluar',
                                        fontSize: '10px',
                                        color: chartTokens.label,
                                        formatter: () => `Rp ${formatCompactRupiah(data.summary.expense)}`
                                      }
                                    }
                                  }
                                }
                              }
                            }}
                          />
                        </Box>

                        <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 1 }}>
                          {data.expenseCategories.slice(0, 6).map((c) => {
                            const active = overviewCategoryDetail?.category === c.category;
                            return (
                              <Stack
                                key={c.category}
                                component="button"
                                type="button"
                                onClick={() => setSelectedCategory(c.category)}
                                direction="row"
                                spacing={1}
                                alignItems="center"
                                sx={{
                                  textAlign: 'left',
                                  cursor: 'pointer',
                                  bgcolor: active ? 'var(--color-mahogany-200)' : 'var(--color-black-200)',
                                  border: `1px solid ${active ? 'var(--color-mahogany-700)' : 'var(--color-black-400)'}`,
                                  borderRadius: '8px',
                                  p: '8px 10px',
                                  minWidth: 0
                                }}
                              >
                                <Box sx={{ width: 9, height: 9, borderRadius: '50%', bgcolor: c.color, flexShrink: 0 }} />
                                <Box sx={{ minWidth: 0, flex: 1 }}>
                                  <Typography noWrap sx={{ fontSize: '0.78rem', fontWeight: 600, color: 'var(--color-text-primary)' }}>
                                    {c.category}
                                  </Typography>
                                  <Typography sx={{ fontSize: '0.72rem', color: 'var(--color-text-secondary)' }}>
                                    {formatCompactRupiah(c.amount)} ({c.pct}%)
                                  </Typography>
                                </Box>
                              </Stack>
                            );
                          })}
                        </Box>

                        {overviewCategoryDetail && overviewCategoryDetail.subList.length > 0 && (
                          <Box
                            sx={{
                              p: 1.25,
                              borderRadius: '8px',
                              bgcolor: 'var(--color-black-200)',
                              border: '1px solid var(--color-black-400)'
                            }}
                          >
                            <Typography sx={{ fontSize: '0.72rem', fontWeight: 600, color: 'var(--color-text-secondary)', mb: 0.75 }}>
                              Sub-Kategori: {overviewCategoryDetail.category}
                            </Typography>
                            <Stack direction="row" flexWrap="wrap" gap={0.625}>
                              {overviewCategoryDetail.subList.map((s) => (
                                <Chip
                                  key={s.sub}
                                  size="small"
                                  label={`${s.sub}: ${formatCompactRupiah(s.amount)} (${s.pct}%)`}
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
                      </Stack>
                    )}
                  </FormSection>
                </Box>

                {/* 5 Transaksi Terbaru */}
                <FormSection
                  title="Transaksi Terbaru"
                  subtitle={`Menampilkan hingga 5 transaksi terakhir ${data.person.label} pada periode aktif`}
                  actions={
                    <Button
                      size="small"
                      variant="outlined"
                      endIcon={<IconArrowRight size={14} />}
                      onClick={() => setActiveTab('transactions')}
                    >
                      Lihat Semua ({data.transactions.length})
                    </Button>
                  }
                >
                  {data.transactions.length === 0 ? (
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
                          <IconList size={26} />
                        </Box>
                      }
                      title="Belum ada transaksi di periode ini"
                      description={
                        data.person.totalTxAllTime > 0
                          ? `${data.person.label} memiliki ${data.person.totalTxAllTime} transaksi di periode lain. Klik "Semua Waktu" untuk melihat semuanya.`
                          : `Belum ada catatan transaksi milik ${data.person.label}.`
                      }
                      action={
                        data.person.totalTxAllTime > 0 && preset !== 'all' ? (
                          <Button size="small" variant="contained" color="secondary" onClick={() => handleSelectPreset('all')}>
                            Tampilkan Semua Waktu
                          </Button>
                        ) : undefined
                      }
                    />
                  ) : (
                    <Stack spacing={1}>{data.transactions.slice(0, 5).map(renderTransactionRow)}</Stack>
                  )}
                </FormSection>
              </FormStack>
            </LippoTabPanel>

            {/* ==================== TAB 2: TRANSAKSI ==================== */}
            <LippoTabPanel tabsId="personal-detail-tabs" value="transactions" activeValue={activeTab}>
              <FormStack>
                <FormSection
                  title={`Riwayat Transaksi — ${data.person.label}`}
                  subtitle={`${filteredTransactions.length} dari ${data.transactions.length} transaksi • Masuk: ${formatRupiah(filteredTxTotals.inc)} • Keluar: ${formatRupiah(filteredTxTotals.exp)}`}
                  actions={
                    <Stack direction="row" spacing={1} flexWrap="wrap">
                      {preset !== 'all' && (
                        <Button size="small" variant="outlined" onClick={() => handleSelectPreset('all')}>
                          Lihat Semua Waktu ({data.person.totalTxAllTime})
                        </Button>
                      )}
                      {hasTxFilter && (
                        <Button
                          size="small"
                          variant="outlined"
                          startIcon={<IconReset size={14} />}
                          onClick={() => {
                            setTxSearch('');
                            setTxTypeFilter('all');
                            setTxWalletFilter('all');
                            setTxCategoryFilter('all');
                          }}
                        >
                          Reset
                        </Button>
                      )}
                    </Stack>
                  }
                >
                  {/* Filter toolbar */}
                  <Box
                    sx={{
                      display: 'grid',
                      gap: 1.25,
                      gridTemplateColumns: { xs: '1fr', sm: '1.5fr 1fr', lg: '2fr 1fr 1fr 1fr' },
                      mb: 2
                    }}
                  >
                    <Field
                      size="small"
                      placeholder="Cari catatan, kategori, dompet, #tag..."
                      startIcon={<IconSearch size={15} />}
                      value={txSearch}
                      onChange={(e) => {
                        setTxSearch(e.target.value);
                        setTxVisibleCount(40);
                      }}
                    />
                    <Field
                      type="select"
                      size="small"
                      value={txTypeFilter}
                      onChange={(e) => {
                        setTxTypeFilter(e.target.value);
                        setTxVisibleCount(40);
                      }}
                      options={[
                        { value: 'all', label: 'Semua Jenis' },
                        ...activeTransactionTypes.map((t) => ({ value: t.key, label: t.name })),
                        { value: 'transfer', label: 'Transfer' }
                      ]}
                    />
                    <Field
                      type="select"
                      size="small"
                      value={txWalletFilter}
                      onChange={(e) => {
                        setTxWalletFilter(e.target.value);
                        setTxVisibleCount(40);
                      }}
                      options={[
                        { value: 'all', label: 'Semua Dompet' },
                        ...personWalletOptions.map((w) => ({ value: w, label: w }))
                      ]}
                    />
                    <Field
                      type="select"
                      size="small"
                      value={txCategoryFilter}
                      onChange={(e) => {
                        setTxCategoryFilter(e.target.value);
                        setTxVisibleCount(40);
                      }}
                      options={[
                        { value: 'all', label: 'Semua Kategori' },
                        ...personCategoryOptions.map((c) => ({ value: c, label: c }))
                      ]}
                    />
                  </Box>

                  {filteredTransactions.length === 0 ? (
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
                          <IconList size={26} />
                        </Box>
                      }
                      title="Tidak ada transaksi yang cocok"
                      description={
                        hasTxFilter
                          ? 'Coba bersihkan kata kunci atau filter tipe/dompet/kategori.'
                          : preset !== 'all' && data.person.totalTxAllTime > 0
                            ? `Tidak ada transaksi pada periode ini. Klik "Lihat Semua Waktu" untuk menampilkan seluruh ${data.person.totalTxAllTime} transaksi.`
                            : `Belum ada transaksi tercatat atas nama ${data.person.label}.`
                      }
                    />
                  ) : (
                    <Stack spacing={1}>
                      {filteredTransactions.slice(0, txVisibleCount).map(renderTransactionRow)}
                      {filteredTransactions.length > txVisibleCount && (
                        <Box sx={{ pt: 1, display: 'flex', justifyContent: 'center' }}>
                          <Button
                            size="small"
                            variant="outlined"
                            onClick={() => setTxVisibleCount((c) => c + 40)}
                          >
                            Muat Lebih Banyak ({filteredTransactions.length - txVisibleCount} tersisa)
                          </Button>
                        </Box>
                      )}
                    </Stack>
                  )}
                </FormSection>
              </FormStack>
            </LippoTabPanel>

            {/* ==================== TAB 3: ANALITIK LENGKAP ==================== */}
            <LippoTabPanel tabsId="personal-detail-tabs" value="analytics" activeValue={activeTab}>
              <FormStack>
                {/* Arus Kas Kumulatif + Pengeluaran Harian */}
                <Box
                  sx={{
                    display: 'grid',
                    gap: '20px',
                    gridTemplateColumns: { xs: '1fr', lg: '1fr 1fr' }
                  }}
                >
                  <FormSection
                    title="Arus Kas Kumulatif"
                    subtitle={`Pergerakan akumulasi pemasukan − pengeluaran ${data.person.label}`}
                  >
                    {data.dailySeries.length === 0 ? (
                      <Typography sx={{ fontSize: '0.875rem', color: 'var(--color-text-secondary)' }}>
                        Belum ada data harian pada periode ini.
                      </Typography>
                    ) : (
                      <Box sx={{ width: '100%', minWidth: 0, overflow: 'hidden' }}>
                        <Chart
                          key={`p-cum-${mode}-${data.person.key}-${data.dailySeries.length}-${data.summary.balance}`}
                          type="area"
                          height={265}
                          series={[{ name: 'Saldo Kumulatif', data: data.dailySeries.map((d) => d.cumulativeNet) }]}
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
                              gradient: { shadeIntensity: 0.6, opacityFrom: 0.35, opacityTo: 0.04, stops: [0, 95, 100] }
                            },
                            dataLabels: { enabled: false },
                            xaxis: {
                              categories: data.dailySeries.map((d) => d.label),
                              labels: { style: { colors: chartTokens.label, fontSize: '11px' }, hideOverlappingLabels: true },
                              axisBorder: { color: chartTokens.grid },
                              axisTicks: { color: chartTokens.grid }
                            },
                            yaxis: {
                              labels: {
                                style: { colors: chartTokens.label, fontSize: '11px' },
                                formatter: (val: number) => `${val < 0 ? '-' : ''}Rp ${formatCompactRupiah(Math.abs(val))}`
                              }
                            },
                            grid: { borderColor: chartTokens.grid, strokeDashArray: 4 },
                            tooltip: {
                              x: {
                                formatter: (_v: number, opts?: any) =>
                                  formatDateDisplay(data.dailySeries[opts?.dataPointIndex ?? 0]?.date || '')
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
                    subtitle="Distribusi belanja per tanggal aktif"
                  >
                    {data.dailySeries.every((d) => d.expense === 0) ? (
                      <Typography sx={{ fontSize: '0.875rem', color: 'var(--color-text-secondary)' }}>
                        Belum ada pengeluaran harian pada periode ini.
                      </Typography>
                    ) : (
                      <Box sx={{ width: '100%', minWidth: 0, overflow: 'hidden' }}>
                        <Chart
                          key={`p-daily-${mode}-${data.person.key}-${data.dailySeries.length}-${data.summary.expense}`}
                          type="bar"
                          height={265}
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
                              labels: { style: { colors: chartTokens.label, fontSize: '11px' }, hideOverlappingLabels: true },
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
                                formatter: (_v: number, opts?: any) =>
                                  formatDateDisplay(data.dailySeries[opts?.dataPointIndex ?? 0]?.date || '')
                              },
                              y: { formatter: (val: number) => formatRupiah(val) }
                            }
                          }}
                        />
                      </Box>
                    )}
                  </FormSection>
                </Box>

                {/* Donut Pemasukan / Pengeluaran + Pola Hari */}
                <Box
                  sx={{
                    display: 'grid',
                    gap: '20px',
                    gridTemplateColumns: { xs: '1fr', lg: '1.1fr 0.9fr' }
                  }}
                >
                  <FormSection
                    title="Distribusi Kategori, Sub-Kategori & Detail Transaksi"
                    subtitle={`Total ${activeDonutTypeObj?.name || donutType}: ${formatRupiah(activeDonutTotal)} • Klik kategori/sub-kategori untuk rincian transaksi`}
                  >
                    <Stack direction="row" flexWrap="wrap" gap={0.625} sx={{ mb: 1.75 }}>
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
                            label={`${tb.name} (${formatCompactRupiah(tb.amount)})`}
                            sx={{
                              fontSize: '0.73rem',
                              fontWeight: active ? 700 : 500,
                              bgcolor: active ? 'var(--color-mahogany-700)' : 'var(--color-black-200)',
                              color: active ? '#FFFFFF' : 'var(--color-text-primary)',
                              border: `1px solid ${active ? 'var(--color-mahogany-700)' : 'var(--color-black-400)'}`,
                              '&:focus, &.Mui-focusVisible': {
                                bgcolor: active ? 'var(--color-mahogany-700)' : 'var(--color-black-200)'
                              }
                            }}
                          />
                        );
                      })}
                    </Stack>

                    {activeDonutList.length === 0 ? (
                      <Typography sx={{ fontSize: '0.875rem', color: 'var(--color-text-secondary)' }}>
                        Belum ada data {activeDonutTypeObj?.name || donutType} pada periode ini.
                      </Typography>
                    ) : (
                      <Stack spacing={1.5}>
                        <Box sx={{ display: 'grid', placeItems: 'center', minHeight: 200 }}>
                          <Chart
                            key={`p-an-donut-${mode}-${donutType}-${activeDonutTotal}-${activeDonutList.length}`}
                            type="donut"
                            width={215}
                            height={215}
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

                        <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 1 }}>
                          {activeDonutList.map((item) => {
                            const selected = activeCategoryDetail?.category === item.category;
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
                                spacing={1}
                                alignItems="center"
                                sx={{
                                  textAlign: 'left',
                                  cursor: 'pointer',
                                  bgcolor: selected ? 'var(--color-mahogany-200)' : 'var(--color-black-200)',
                                  border: `1px solid ${selected ? 'var(--color-mahogany-700)' : 'var(--color-black-400)'}`,
                                  borderRadius: '8px',
                                  p: '8px 10px',
                                  minWidth: 0
                                }}
                              >
                                <Box sx={{ width: 9, height: 9, borderRadius: '50%', bgcolor: item.color, flexShrink: 0 }} />
                                <Box sx={{ minWidth: 0, flex: 1 }}>
                                  <Typography noWrap sx={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--color-text-primary)' }}>
                                    {item.category}
                                  </Typography>
                                  <Typography sx={{ fontSize: '0.73rem', color: 'var(--color-text-secondary)' }}>
                                    {formatRupiah(item.amount)} ({item.pct}%)
                                  </Typography>
                                </Box>
                              </Stack>
                            );
                          })}
                        </Box>

                        {activeCategoryDetail && activeCategoryDetail.subList.length > 0 && (
                          <Box
                            sx={{
                              p: 1.25,
                              borderRadius: '8px',
                              bgcolor: 'var(--color-black-200)',
                              border: '1px solid var(--color-black-400)'
                            }}
                          >
                            <Typography sx={{ fontSize: '0.72rem', fontWeight: 600, color: 'var(--color-text-secondary)', mb: 0.75 }}>
                              Sub-Kategori: {activeCategoryDetail.category} (klik untuk filter detail)
                            </Typography>
                            <Stack direction="row" flexWrap="wrap" gap={0.625}>
                              <Chip
                                size="small"
                                clickable
                                label={`Semua (${activeCategoryDetail.count})`}
                                onClick={() => setSelectedSubCategory('')}
                                sx={{
                                  height: 22,
                                  fontSize: '0.72rem',
                                  bgcolor: !selectedSubCategory ? 'var(--color-mahogany-700)' : 'var(--color-background-primary)',
                                  border: `1px solid ${!selectedSubCategory ? 'var(--color-mahogany-700)' : 'var(--color-black-400)'}`,
                                  color: !selectedSubCategory ? '#FFFFFF' : 'var(--color-text-primary)'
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
                                      height: 22,
                                      fontSize: '0.72rem',
                                      bgcolor: subActive ? 'var(--color-mahogany-700)' : 'var(--color-background-primary)',
                                      border: `1px solid ${subActive ? 'var(--color-mahogany-700)' : 'var(--color-black-400)'}`,
                                      color: subActive ? '#FFFFFF' : 'var(--color-text-primary)'
                                    }}
                                  />
                                );
                              })}
                            </Stack>
                          </Box>
                        )}

                        {activeCategoryDetail && drilldownTransactions.length > 0 && (
                          <Box
                            sx={{
                              p: 1.25,
                              borderRadius: '8px',
                              bgcolor: 'var(--color-black-200)',
                              border: '1px solid var(--color-black-400)'
                            }}
                          >
                            <Typography sx={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--color-text-primary)', mb: 1 }}>
                              Detail Transaksi: {activeCategoryDetail.category}
                              {selectedSubCategory ? ` › ${selectedSubCategory}` : ''} ({drilldownTransactions.length} tx)
                            </Typography>
                            <Stack spacing={0.75} sx={{ maxHeight: 280, overflowY: 'auto' }}>
                              {drilldownTransactions.map(renderTransactionRow)}
                            </Stack>
                          </Box>
                        )}
                      </Stack>
                    )}
                  </FormSection>

                  <FormSection
                    title="Pola Belanja per Hari (Sen–Min)"
                    subtitle={`Hari dengan pengeluaran tertinggi bagi ${data.person.label}`}
                    actions={peakWeekday ? <StatusPill label={`Puncak: ${peakWeekday.label}`} type="waiting" /> : undefined}
                  >
                    {data.weekdayPattern.every((w) => w.total === 0) ? (
                      <Typography sx={{ fontSize: '0.875rem', color: 'var(--color-text-secondary)' }}>
                        Belum ada data pola mingguan.
                      </Typography>
                    ) : (
                      <Box sx={{ width: '100%', minWidth: 0, overflow: 'hidden' }}>
                        <Chart
                          key={`p-wd-${mode}-${data.person.key}-${data.weekdayPattern.map((w) => w.total).join('_')}`}
                          type="bar"
                          height={280}
                          series={[{ name: 'Pengeluaran', data: data.weekdayPattern.map((w) => w.total) }]}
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
                            plotOptions: { bar: { distributed: true, columnWidth: '56%', borderRadius: 4 } },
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

                {/* Top 5 Pengeluaran + Kebiasaan Sering */}
                <Box
                  sx={{
                    display: 'grid',
                    gap: '20px',
                    gridTemplateColumns: { xs: '1fr', lg: '1fr 1fr' }
                  }}
                >
                  <FormSection title="Top 5 Pengeluaran Terbesar" subtitle="Transaksi keluar terbesar pada periode ini">
                    {data.topExpenses.length === 0 ? (
                      <Typography sx={{ fontSize: '0.875rem', color: 'var(--color-text-secondary)' }}>
                        Belum ada pengeluaran pada periode ini.
                      </Typography>
                    ) : (
                      <Stack spacing={1}>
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
                                width: 26,
                                height: 26,
                                borderRadius: '6px',
                                bgcolor: idx === 0 ? 'var(--color-mahogany-700)' : 'var(--color-black-300)',
                                color: idx === 0 ? '#FFFFFF' : 'var(--color-text-primary)',
                                display: 'grid',
                                placeItems: 'center',
                                fontSize: '0.72rem',
                                fontWeight: 700,
                                flexShrink: 0
                              }}
                            >
                              #{idx + 1}
                            </Box>
                            <Box sx={{ minWidth: 0, flex: 1 }}>
                              <Typography noWrap sx={{ fontSize: '0.875rem', fontWeight: 600, color: 'var(--color-text-primary)' }}>
                                {tx.note || tx.subCategory || tx.category}
                              </Typography>
                              <Typography noWrap sx={{ fontSize: '0.75rem', color: 'var(--color-text-secondary)' }}>
                                {formatDateDisplay(tx.date)} • {tx.category} • {tx.wallet}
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

                  <FormSection title="Kebiasaan Belanja Paling Sering" subtitle="Catatan/pos pengeluaran yang berulang">
                    {data.frequentSpending.length === 0 ? (
                      <Typography sx={{ fontSize: '0.875rem', color: 'var(--color-text-secondary)' }}>
                        Belum ada kebiasaan belanja berulang.
                      </Typography>
                    ) : (
                      <Stack spacing={1}>
                        {data.frequentSpending.map((item) => (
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
                                width: 26,
                                height: 26,
                                borderRadius: '6px',
                                bgcolor: 'var(--color-black-300)',
                                color: 'var(--color-mahogany-700)',
                                display: 'grid',
                                placeItems: 'center',
                                flexShrink: 0
                              }}
                            >
                              <IconRepeat size={14} />
                            </Box>
                            <Box sx={{ minWidth: 0, flex: 1 }}>
                              <Stack direction="row" spacing={0.75} alignItems="center">
                                <Typography noWrap sx={{ fontSize: '0.875rem', fontWeight: 600, color: 'var(--color-text-primary)' }}>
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
                                {item.category} • Avg {formatRupiah(Math.round(item.total / Math.max(1, item.count)))}/tx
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
                        ))}
                      </Stack>
                    )}
                  </FormSection>
                </Box>

                {/* Aktivitas Dompet & Rekap Tag */}
                <Box
                  sx={{
                    display: 'grid',
                    gap: '20px',
                    gridTemplateColumns: { xs: '1fr', lg: data.tagBreakdown.length > 0 ? '1fr 1fr' : '1fr' }
                  }}
                >
                  <FormSection
                    title="Aktivitas Dompet yang Dipakai"
                    subtitle={`Dompet yang digunakan ${data.person.label} pada periode aktif`}
                  >
                    {data.walletBreakdown.length === 0 ? (
                      <Typography sx={{ fontSize: '0.875rem', color: 'var(--color-text-secondary)' }}>
                        Belum ada aktivitas dompet pada periode ini.
                      </Typography>
                    ) : (
                      <Box
                        sx={{
                          display: 'grid',
                          gap: 1.25,
                          gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, minmax(0, 1fr))' }
                        }}
                      >
                        {data.walletBreakdown.map((w) => (
                          <Box
                            key={w.wallet}
                            sx={{
                              p: 1.5,
                              borderRadius: '8px',
                              bgcolor: 'var(--color-black-200)',
                              border: '1px solid var(--color-black-400)',
                              minWidth: 0
                            }}
                          >
                            <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 0.75 }}>
                              <Stack direction="row" spacing={0.75} alignItems="center" sx={{ minWidth: 0 }}>
                                <IconWallet size={15} color={w.color} />
                                <Typography noWrap sx={{ fontSize: '0.875rem', fontWeight: 600, color: 'var(--color-text-primary)' }}>
                                  {w.wallet}
                                </Typography>
                              </Stack>
                              <Typography sx={{ fontSize: '0.75rem', color: 'var(--color-text-secondary)' }}>
                                {w.count} tx
                              </Typography>
                            </Stack>
                            <Stack direction="row" justifyContent="space-between" sx={{ mb: 0.75 }}>
                              <Typography sx={{ fontSize: '0.75rem', color: 'var(--color-status-success-text)' }}>
                                Masuk: {formatRupiah(w.income)}
                              </Typography>
                              <Typography sx={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--color-status-error-text)' }}>
                                Keluar: {formatRupiah(w.expense)}
                              </Typography>
                            </Stack>
                            <LippoLinearProgress label="Porsi Belanja" value={w.pct} minimal />
                          </Box>
                        ))}
                      </Box>
                    )}
                  </FormSection>

                  {data.tagBreakdown.length > 0 && (
                    <FormSection title="Rekap Event / #Tag" subtitle="Transaksi bertag khusus milik person ini">
                      <Stack spacing={1}>
                        {data.tagBreakdown.map((t) => (
                          <Stack
                            key={t.tag}
                            direction="row"
                            justifyContent="space-between"
                            alignItems="center"
                            sx={{
                              p: 1.25,
                              borderRadius: '8px',
                              bgcolor: 'var(--color-black-200)',
                              border: '1px solid var(--color-black-400)'
                            }}
                          >
                            <Stack direction="row" spacing={0.75} alignItems="center">
                              <IconTag size={15} color="var(--color-mahogany-700)" />
                              <Typography sx={{ fontSize: '0.875rem', fontWeight: 600, color: 'var(--color-text-primary)' }}>
                                #{t.tag}
                              </Typography>
                              <Typography sx={{ fontSize: '0.75rem', color: 'var(--color-text-secondary)' }}>
                                ({t.count} tx)
                              </Typography>
                            </Stack>
                            <Typography sx={{ fontSize: '0.875rem', fontWeight: 700, color: 'var(--color-status-error-text)' }}>
                              {formatRupiah(t.expense)}
                            </Typography>
                          </Stack>
                        ))}
                      </Stack>
                    </FormSection>
                  )}
                </Box>
              </FormStack>
            </LippoTabPanel>

            {/* ==================== TAB 4: LAINNYA (TABUNGAN, HUTANG, RUTIN) ==================== */}
            <LippoTabPanel tabsId="personal-detail-tabs" value="other" activeValue={activeTab}>
              <FormStack>
                {/* Kantong Tabungan / Saving */}
                <FormSection
                  title={`Saving & Tabungan (${data.goals.length})`}
                  subtitle={`Kantong tabungan yang dikelola oleh ${data.person.label}`}
                  actions={
                    <Button component={Link} href="/tabungan" size="small" variant="outlined">
                      Kelola Tabungan
                    </Button>
                  }
                >
                  {data.goals.length === 0 ? (
                    <Typography sx={{ fontSize: '0.875rem', color: 'var(--color-text-secondary)' }}>
                      Belum ada kantong tabungan tercatat atas nama {data.person.label}.
                    </Typography>
                  ) : (
                    <Box
                      sx={{
                        display: 'grid',
                        gap: 1.5,
                        gridTemplateColumns: { xs: '1fr', md: 'repeat(2, minmax(0, 1fr))' }
                      }}
                    >
                      {data.goals.map((g) => {
                        const pct = g.targetAmount > 0 ? Math.min(100, Math.round((g.currentAmount / g.targetAmount) * 100)) : 0;
                        return (
                          <Box
                            key={g.id}
                            sx={{
                              p: 1.75,
                              borderRadius: '10px',
                              bgcolor: 'var(--color-black-200)',
                              border: '1px solid var(--color-black-400)',
                              display: 'flex',
                              flexDirection: 'column',
                              gap: 1
                            }}
                          >
                            <Stack direction="row" justifyContent="space-between" alignItems="center" spacing={1}>
                              <Stack direction="row" spacing={0.75} alignItems="center" sx={{ minWidth: 0 }}>
                                <IconPiggy size={16} color={g.color || 'var(--color-status-success-text)'} />
                                <Typography noWrap sx={{ fontSize: '0.9rem', fontWeight: 700, color: 'var(--color-text-primary)' }}>
                                  {g.title}
                                </Typography>
                              </Stack>
                              <StatusPill label={pct >= 100 ? 'Tercapai' : `${pct}%`} type={pct >= 100 ? 'success' : 'info'} />
                            </Stack>
                            <Stack direction="row" justifyContent="space-between">
                              <Typography sx={{ fontSize: '0.8125rem', fontWeight: 700, color: 'var(--color-status-success-text)' }}>
                                {formatRupiah(g.currentAmount)}
                              </Typography>
                              <Typography sx={{ fontSize: '0.78rem', color: 'var(--color-text-secondary)' }}>
                                Target {formatRupiah(g.targetAmount)}
                              </Typography>
                            </Stack>
                            <LippoLinearProgress label={g.category} value={pct} minimal />
                            {g.deadline && (
                              <Typography sx={{ fontSize: '0.75rem', color: 'var(--color-text-secondary)' }}>
                                Target tanggal: {formatDateDisplay(g.deadline)}
                              </Typography>
                            )}
                          </Box>
                        );
                      })}
                    </Box>
                  )}
                </FormSection>

                {/* Hutang & Piutang */}
                <FormSection
                  title={`Hutang & Piutang (${data.debts.length})`}
                  subtitle={`Catatan hutang maupun piutang atas nama ${data.person.label}`}
                  actions={
                    <Button component={Link} href="/hutang-rutin" size="small" variant="outlined">
                      Kelola Hutang
                    </Button>
                  }
                >
                  {data.debts.length === 0 ? (
                    <Typography sx={{ fontSize: '0.875rem', color: 'var(--color-text-secondary)' }}>
                      Tidak ada catatan hutang atau piutang milik {data.person.label}.
                    </Typography>
                  ) : (
                    <Stack spacing={1.25}>
                      {data.debts.map((d) => {
                        const remaining = Math.max(0, d.totalAmount - d.paidAmount);
                        const daysLeft = d.dueDate ? diffDaysFromToday(d.dueDate) : null;
                        return (
                          <Box
                            key={d.id}
                            sx={{
                              p: 1.5,
                              borderRadius: '10px',
                              bgcolor: 'var(--color-black-200)',
                              border: '1px solid var(--color-black-400)'
                            }}
                          >
                            <Stack direction="row" justifyContent="space-between" alignItems="center" spacing={1} flexWrap="wrap">
                              <Stack direction="row" spacing={0.75} alignItems="center">
                                <IconDebt size={16} color="var(--color-mahogany-700)" />
                                <Typography sx={{ fontSize: '0.9rem', fontWeight: 700, color: 'var(--color-text-primary)' }}>
                                  {d.title}
                                </Typography>
                                <StatusPill
                                  label={d.type === 'payable' ? 'Hutang' : 'Piutang'}
                                  type={d.type === 'payable' ? 'error' : 'success'}
                                />
                                {d.category && <StatusPill label={d.category} type="neutral" size="small" />}
                              </Stack>
                              <StatusPill
                                label={d.status === 'paid' ? 'Lunas' : `Sisa ${formatRupiah(remaining)}`}
                                type={d.status === 'paid' ? 'success' : 'waiting'}
                              />
                            </Stack>
                            <Typography sx={{ fontSize: '0.78rem', color: 'var(--color-text-secondary)', mt: 0.5 }}>
                              Pihak: <strong>{d.person}</strong> • Total {formatRupiah(d.totalAmount)} • Terbayar{' '}
                              {formatRupiah(d.paidAmount)}
                              {d.dueDate
                                ? ` • Jatuh tempo ${formatDateDisplay(d.dueDate)}${
                                    d.status === 'open' && daysLeft !== null && daysLeft < 0
                                      ? ` (lewat ${Math.abs(daysLeft)} hr)`
                                      : ''
                                  }`
                                : ''}
                            </Typography>
                          </Box>
                        );
                      })}
                    </Stack>
                  )}
                </FormSection>

                {/* Tagihan & Pemasukan Rutin */}
                <FormSection
                  title={`Tagihan & Pemasukan Rutin (${data.recurring.length})`}
                  subtitle={`Jadwal rutin bulanan yang terkait dengan ${data.person.label}`}
                  actions={
                    <Button component={Link} href="/hutang-rutin" size="small" variant="outlined">
                      Kelola Rutin
                    </Button>
                  }
                >
                  {data.recurring.length === 0 ? (
                    <Typography sx={{ fontSize: '0.875rem', color: 'var(--color-text-secondary)' }}>
                      Belum ada jadwal rutin milik {data.person.label}.
                    </Typography>
                  ) : (
                    <Box
                      sx={{
                        display: 'grid',
                        gap: 1.25,
                        gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, minmax(0, 1fr))' }
                      }}
                    >
                      {data.recurring.map((r) => {
                        const rTypeInfo = getTypeInfo(r.type);
                        const isTransferRec = rTypeInfo.isTransfer;
                        return (
                          <Stack
                            key={r.id}
                            direction="row"
                            justifyContent="space-between"
                            alignItems="center"
                            spacing={1}
                            sx={{
                              p: 1.5,
                              borderRadius: '10px',
                              bgcolor: 'var(--color-black-200)',
                              border: '1px solid var(--color-black-400)'
                            }}
                          >
                            <Box sx={{ minWidth: 0 }}>
                              <Typography noWrap sx={{ fontSize: '0.875rem', fontWeight: 700, color: 'var(--color-text-primary)' }}>
                                {r.title}
                              </Typography>
                              <Typography noWrap sx={{ fontSize: '0.75rem', color: 'var(--color-text-secondary)' }}>
                                Tiap Tgl {r.dayOfMonth} •{' '}
                                {isTransferRec
                                  ? `${r.wallet} → ${r.toWallet}`
                                  : `${rTypeInfo.name} • ${r.category} • ${r.wallet}`}
                              </Typography>
                            </Box>
                            <Typography
                              sx={{
                                fontSize: '0.875rem',
                                fontWeight: 700,
                                flexShrink: 0,
                                color:
                                  isTransferRec || rTypeInfo.isSaving
                                    ? 'var(--color-status-info-text)'
                                    : rTypeInfo.direction === 'in'
                                      ? 'var(--color-status-success-text)'
                                      : 'var(--color-status-error-text)',
                                fontVariantNumeric: 'tabular-nums'
                              }}
                            >
                              {isTransferRec ? '⇄ ' : rTypeInfo.direction === 'in' ? '+' : '-'}
                              {formatRupiah(r.amount)}
                            </Typography>
                          </Stack>
                        );
                      })}
                    </Box>
                  )}
                </FormSection>
              </FormStack>
            </LippoTabPanel>
          </>
        ) : null}
      </FormStack>

      {/* Edit & Delete Transaction Modals */}
      <EditTransactionModal
        transaction={editingTx}
        onSave={handleSaveEdit}
        onClose={() => setEditingTx(null)}
      />

      <LippoAlertDialog
        open={Boolean(deletingTx)}
        onClose={() => !deleting && setDeletingTx(null)}
        onCancel={() => !deleting && setDeletingTx(null)}
        onConfirm={handleConfirmDelete}
        severity="error"
        destructive
        title="Hapus Transaksi?"
        description={
          deletingTx
            ? `Transaksi "${deletingTx.note || deletingTx.category}" sebesar ${formatRupiah(deletingTx.amount)} pada ${formatDateDisplay(deletingTx.date)} akan dihapus permanen.`
            : ''
        }
        confirmLabel={deleting ? 'Menghapus...' : 'Ya, Hapus'}
        cancelLabel="Batal"
        loading={deleting}
      />
    </>
  );
}
