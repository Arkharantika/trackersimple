'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import CircularProgress from '@mui/material/CircularProgress';
import IconButton from '@mui/material/IconButton';
import Stack from '@mui/material/Stack';
import Tooltip from '@mui/material/Tooltip';
import Typography from '@mui/material/Typography';
import {
  ArrowClockwise as IconRefresh,
  ArrowDownLeft as IconIncome,
  ArrowRight as IconArrowRight,
  ArrowUpRight as IconExpense,
  ArrowsLeftRight as IconTransfer,
  CalendarBlank as IconCalendar,
  DownloadSimple as IconDownload,
  MagnifyingGlass as IconSearch,
  PencilSimple as IconPencil,
  PiggyBank as IconPiggy,
  Plus as IconPlus,
  Scales as IconNetWorth,
  Trash as IconTrash,
  TrendUp as IconTrend,
  Wallet as IconWallet,
  X as IconClose
} from '@phosphor-icons/react';

import PageHeader from 'ui-component/extended/PageHeader';
import { FormRow, FormSection, FormStack } from 'ui-component/extended/FormLayout';
import Field from 'ui-component/extended/Field';
import StatusPill from 'ui-component/extended/StatusPill';
import LippoAlert from 'ui-component/extended/LippoAlert';
import LippoAlertDialog from 'ui-component/extended/LippoAlertDialog';
import EmptyState from 'ui-component/extended/EmptyState';
import { LippoLinearProgress } from 'ui-component/extended/LippoProgress';

import { useTracker } from 'contexts/TrackerContext';
import EditTransactionModal, { EditTransactionPayload } from 'components/paradisa/EditTransactionModal';
import BudgetTargetModal from 'components/paradisa/BudgetTargetModal';
import ActorSelectorField, { buildActorValue, parseActorValue } from 'components/paradisa/ActorSelectorField';
import QuickMasterModal, { InlineCustomizeButton, QuickMasterMode } from 'components/paradisa/QuickMasterModal';
import {
  PeriodPreset,
  TRANSFER_CATEGORY,
  Transaction,
  TxType,
  canUserModifyTransaction,
  formatCompactRupiah,
  formatDateDisplay,
  formatNumericInput,
  formatRupiah,
  getMonthFullLabel,
  getRoleMeta,
  getTodayDate,
  parseDateParts,
  parseNumericInput
} from 'lib/constants';

// ==============================|| KPI HERO CARD ||============================== //

function HeroStatCard({
  label,
  value,
  subText,
  deltaBadge,
  bg,
  icon
}: {
  label: string;
  value: string;
  subText: string;
  deltaBadge?: React.ReactNode;
  bg: string;
  icon: React.ReactNode;
}) {
  return (
    <Box
      sx={{
        position: 'relative',
        overflow: 'hidden',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 1.25,
        minHeight: { xs: 96, sm: 118 },
        p: { xs: 2, sm: 2.5 },
        borderRadius: '10px',
        bgcolor: bg
      }}
    >
      <Box
        aria-hidden
        sx={{
          position: 'absolute',
          right: -46,
          top: -64,
          width: 156,
          height: 156,
          borderRadius: '50%',
          bgcolor: 'rgba(255,255,255,0.08)',
          pointerEvents: 'none'
        }}
      />
      <Box
        aria-hidden
        sx={{
          position: 'absolute',
          left: -48,
          bottom: -68,
          width: 128,
          height: 128,
          borderRadius: '50%',
          bgcolor: 'rgba(255,255,255,0.06)',
          pointerEvents: 'none'
        }}
      />
      <Stack spacing={0.5} sx={{ position: 'relative', minWidth: 0 }}>
        <Typography sx={{ fontSize: '0.8125rem', lineHeight: '18px', color: 'rgba(255,255,255,0.82)', fontWeight: 500 }}>
          {label}
        </Typography>
        <Typography
          sx={{
            fontSize: { xs: '1.25rem', xl: '1.5rem' },
            lineHeight: '30px',
            fontWeight: 700,
            color: '#FFFFFF',
            fontVariantNumeric: 'tabular-nums',
            wordBreak: 'break-word'
          }}
        >
          {value}
        </Typography>
        <Stack direction="row" alignItems="center" flexWrap="wrap" gap={0.75} sx={{ pt: 0.25 }}>
          <Typography sx={{ fontSize: '0.75rem', lineHeight: '16px', color: 'rgba(255,255,255,0.78)' }}>
            {subText}
          </Typography>
          {deltaBadge}
        </Stack>
      </Stack>
      <Box
        sx={{
          position: 'relative',
          width: 48,
          height: 48,
          borderRadius: '14px',
          bgcolor: 'rgba(255,255,255,0.18)',
          display: 'grid',
          placeItems: 'center',
          flexShrink: 0,
          color: '#FFFFFF'
        }}
      >
        {icon}
      </Box>
    </Box>
  );
}

// ==============================|| OVERVIEW PAGE - RINGKASAN & INPUT ||============================== //

export default function OverviewPage() {
  const {
    currentUser,
    users,
    activeTransactionTypes,
    getTypeInfo,
    getCategoriesForType,
    categories,
    availableTags,
    presets,
    activeWallets,
    walletBalances,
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
    wallet,
    selectWallet,
    transactions,
    feedTransactions,
    feedTotal,
    feedHasMore,
    loadingMore,
    budgetLimit,
    prevMonthSummary,
    loading,
    exporting,
    metrics,
    fetchDashboard,
    loadMoreFeed,
    selectPeriodPreset,
    changeRangeStart,
    changeRangeEnd,
    saveBudgetLimit,
    exportExcel,
    notify
  } = useTracker();

  // Form tambah transaksi (User otomatis terkunci ke akun sendiri; Admin punya privilege pilih "Dicatat Sebagai")
  const [formType, setFormType] = useState<TxType>('expense');
  const [formActor, setFormActor] = useState<string>('');
  const [amountInput, setAmountInput] = useState('');
  const [category, setCategory] = useState('');
  const [subCategory, setSubCategory] = useState('');
  const [toWallet, setToWallet] = useState('');
  const [date, setDate] = useState<string>(() => getTodayDate());
  const [note, setNote] = useState('');
  const [tag, setTag] = useState('');
  const [saving, setSaving] = useState(false);

  // Riwayat transaksi & filter
  const [historyScope, setHistoryScope] = useState<'all' | 'period'>('all');
  const [filterType, setFilterType] = useState<'all' | TxType>('all');
  const [filterRole, setFilterRole] = useState<string>('all');
  const [filterWallet, setFilterWallet] = useState<string>('all');
  const [filterCategory, setFilterCategory] = useState<string>('all');
  const [filterSubCategory, setFilterSubCategory] = useState<string>('all');
  const [filterTag, setFilterTag] = useState<string>('all');
  const [filterSearch, setFilterSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');

  // Server-side search
  const [serverFeed, setServerFeed] = useState<Transaction[]>([]);
  const [serverTotal, setServerTotal] = useState<number>(0);
  const [serverHasMore, setServerHasMore] = useState<boolean>(false);
  const [searchingServer, setSearchingServer] = useState<boolean>(false);
  const [loadingMoreServer, setLoadingMoreServer] = useState<boolean>(false);
  const [serverRefreshTick, setServerRefreshTick] = useState<number>(0);

  // Modals
  const [editingTx, setEditingTx] = useState<Transaction | null>(null);
  const [deletingTx, setDeletingTx] = useState<Transaction | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [showBudgetModal, setShowBudgetModal] = useState(false);
  const [quickMode, setQuickMode] = useState<QuickMasterMode | null>(null);
  const [quickCallback, setQuickCallback] = useState<((created: { key: string; name: string; type?: string }) => void) | null>(null);
  const isAdmin = Boolean(currentUser?.isAdmin);

  function openQuickMaster(
    mode: QuickMasterMode,
    onCreated?: (created: { key: string; name: string; type?: string }) => void
  ) {
    setQuickMode(mode);
    setQuickCallback(() => onCreated || null);
  }

  const feedScrollRef = useRef<HTMLDivElement | null>(null);
  const loadMoreRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (currentUser && !formActor) {
      setFormActor(buildActorValue(currentUser.id, currentUser.role, currentUser, users));
    }
  }, [currentUser, users, formActor]);

  useEffect(() => {
    if (formType === 'transfer') return;
    const list = getCategoriesForType(formType);
    if (list.length > 0 && !list.some((c) => c.name === category)) {
      setCategory(list[0].name);
      setSubCategory('');
    }
  }, [formType, getCategoriesForType, category]);

  useEffect(() => {
    if (activeWallets.length < 2) return;
    if (!toWallet || toWallet === wallet || !activeWallets.some((w) => w.name === toWallet)) {
      const other = activeWallets.find((w) => w.name !== wallet);
      if (other) setToWallet(other.name);
    }
  }, [activeWallets, wallet, toWallet]);

  useEffect(() => {
    const today = getTodayDate();
    if (today >= cycleRange.startDate && today <= cycleRange.endDate) {
      setDate(today);
    } else {
      setDate(cycleRange.startDate);
    }
  }, [cycleRange.startDate, cycleRange.endDate]);

  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(filterSearch.trim()), 300);
    return () => clearTimeout(t);
  }, [filterSearch]);

  const hasActiveFilter = Boolean(
    debouncedSearch ||
      filterType !== 'all' ||
      filterRole !== 'all' ||
      filterWallet !== 'all' ||
      filterCategory !== 'all' ||
      filterSubCategory !== 'all' ||
      filterTag !== 'all'
  );

  const isServerQueryMode = historyScope === 'all' && hasActiveFilter;

  const buildFilterQueryParams = useCallback(
    (skip = 0) => {
      const params = new URLSearchParams({ scope: 'all', skip: String(skip), limit: '80' });
      if (debouncedSearch) params.set('search', debouncedSearch);
      if (filterType !== 'all') params.set('type', filterType);
      if (filterRole !== 'all') params.set('role', filterRole);
      if (filterWallet !== 'all') params.set('wallet', filterWallet);
      if (filterCategory !== 'all') params.set('category', filterCategory);
      if (filterSubCategory !== 'all') params.set('subCategory', filterSubCategory);
      if (filterTag !== 'all') params.set('tag', filterTag);
      return params;
    },
    [debouncedSearch, filterType, filterRole, filterWallet, filterCategory, filterSubCategory, filterTag]
  );

  useEffect(() => {
    if (!isServerQueryMode) return;
    const controller = new AbortController();
    setSearchingServer(true);
    fetch(`/api/transactions?${buildFilterQueryParams(0).toString()}`, {
      cache: 'no-store',
      signal: controller.signal
    })
      .then((res) => res.json().then((data) => ({ ok: res.ok, data })))
      .then(({ ok, data }) => {
        if (!ok) throw new Error(data.error || 'Gagal mencari transaksi.');
        setServerFeed(Array.isArray(data.transactions) ? data.transactions : []);
        setServerTotal(Number(data.total || 0));
        setServerHasMore(Boolean(data.hasMore));
      })
      .catch((err: any) => {
        if (err?.name !== 'AbortError') {
          notify(err?.message || 'Gagal mencari transaksi.', 'error');
        }
      })
      .finally(() => setSearchingServer(false));

    return () => controller.abort();
  }, [isServerQueryMode, buildFilterQueryParams, serverRefreshTick, notify]);

  const loadMoreServerFeed = useCallback(async () => {
    if (loadingMoreServer || !serverHasMore) return;
    setLoadingMoreServer(true);
    try {
      const res = await fetch(`/api/transactions?${buildFilterQueryParams(serverFeed.length).toString()}`, {
        cache: 'no-store'
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal memuat hasil lainnya.');
      const nextItems: Transaction[] = Array.isArray(data.transactions) ? data.transactions : [];
      setServerFeed((prev) => {
        const seen = new Set(prev.map((x) => x.id));
        const merged = [...prev];
        nextItems.forEach((item) => {
          if (!seen.has(item.id)) merged.push(item);
        });
        return merged;
      });
      setServerTotal(Number(data.total || 0));
      setServerHasMore(Boolean(data.hasMore));
    } catch (err: any) {
      notify(err?.message || 'Gagal memuat hasil lainnya.', 'error');
    } finally {
      setLoadingMoreServer(false);
    }
  }, [loadingMoreServer, serverHasMore, buildFilterQueryParams, serverFeed.length, notify]);

  const activeHasMore = isServerQueryMode ? serverHasMore : historyScope === 'all' ? feedHasMore : false;
  const activeLoadingMore = isServerQueryMode ? loadingMoreServer : loadingMore;
  const triggerLoadMore = isServerQueryMode ? loadMoreServerFeed : loadMoreFeed;

  useEffect(() => {
    const sentinel = loadMoreRef.current;
    if (!sentinel || historyScope !== 'all' || !activeHasMore) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) triggerLoadMore();
      },
      { root: feedScrollRef.current, rootMargin: '120px' }
    );
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [historyScope, activeHasMore, triggerLoadMore]);

  const currentFormCategories = useMemo(
    () => (formType === 'transfer' ? [] : getCategoriesForType(formType)),
    [formType, getCategoriesForType]
  );

  const currentFormSubs = useMemo(() => {
    if (formType === 'transfer') return [];
    return getSubCategoriesFor(formType, category);
  }, [formType, category, getSubCategoriesFor]);

  const allFilterCategoryNames = useMemo(() => {
    const names = new Set<string>();
    categories.forEach((c) => {
      if (filterType === 'all' || filterType === c.type) names.add(c.name);
    });
    if (filterType === 'all' || filterType === 'transfer') {
      names.add(TRANSFER_CATEGORY);
    }
    return Array.from(names);
  }, [categories, filterType]);

  const filterSubOptions = useMemo(() => {
    if (filterCategory === 'all' || filterCategory === TRANSFER_CATEGORY) return [];
    const matched = categories.filter((c) => c.name === filterCategory);
    const set = new Set<string>();
    matched.forEach((c) => c.subCategories.forEach((s) => set.add(s)));
    return Array.from(set);
  }, [categories, filterCategory]);

  function handleSelectType(nextType: TxType) {
    setFormType(nextType);
    if (nextType === 'transfer') {
      setSubCategory('');
      if (!toWallet || toWallet === wallet) {
        const other = activeWallets.find((w) => w.name !== wallet);
        if (other) setToWallet(other.name);
      }
      return;
    }
    const list = getCategoriesForType(nextType);
    if (!list.some((c) => c.name === category)) {
      setCategory(list[0]?.name || 'Lainnya');
    }
    setSubCategory('');
  }

  function handleQuickAmount(addVal: number) {
    const current = parseNumericInput(amountInput);
    setAmountInput(formatNumericInput(current + addVal));
  }

  async function handleAddTransaction(e: React.FormEvent) {
    e.preventDefault();
    if (saving) return;

    const amount = parseNumericInput(amountInput);
    if (amount <= 0) {
      notify('Masukkan nominal lebih dari Rp 0.', 'error', 'Nominal Kosong');
      return;
    }
    if (!date) {
      notify('Pilih tanggal transaksi terlebih dahulu.', 'error', 'Tanggal Kosong');
      return;
    }
    if (formType === 'transfer') {
      if (!toWallet) {
        notify('Pilih dompet tujuan untuk transfer.', 'error', 'Dompet Tujuan Kosong');
        return;
      }
      if (toWallet === wallet) {
        notify('Dompet asal dan dompet tujuan tidak boleh sama.', 'error', 'Dompet Sama');
        return;
      }
    }

    setSaving(true);
    try {
      const res = await fetch('/api/transactions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: formType,
          amount,
          category: formType === 'transfer' ? TRANSFER_CATEGORY : category,
          subCategory: formType === 'transfer' ? '' : subCategory,
          date,
          note: note.trim(),
          tag: tag.trim().replace(/^#+/, ''),
          wallet,
          toWallet: formType === 'transfer' ? toWallet : '',
          ...(isAdmin && formActor ? parseActorValue(formActor) : {})
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal menyimpan transaksi.');

      setAmountInput('');
      setNote('');
      setSubCategory('');
      setTag('');
      await fetchDashboard({}, true);
      if (isServerQueryMode) setServerRefreshTick((n) => n + 1);
      notify(
        formType === 'transfer'
          ? `Transfer ${formatRupiah(amount)} (${wallet} → ${toWallet}) berhasil dicatat.`
          : `Transaksi ${formatRupiah(amount)} berhasil dicatat.`,
        'success',
        'Tersimpan'
      );
    } catch (err: any) {
      notify(err?.message || 'Gagal menyimpan transaksi.', 'error');
    } finally {
      setSaving(false);
    }
  }

  async function handleSaveEdit(id: string, payload: EditTransactionPayload) {
    const res = await fetch(`/api/transactions/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Gagal memperbarui transaksi.');
    setEditingTx(null);
    await fetchDashboard({}, true);
    if (isServerQueryMode) setServerRefreshTick((n) => n + 1);
    notify('Perubahan transaksi berhasil disimpan.', 'success', 'Diperbarui');
  }

  async function confirmDeleteTx() {
    if (!deletingTx || deleting) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/transactions/${deletingTx.id}`, { method: 'DELETE' });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Gagal menghapus transaksi.');
      setDeletingTx(null);
      await fetchDashboard({}, true);
      if (isServerQueryMode) setServerRefreshTick((n) => n + 1);
      notify('Transaksi berhasil dihapus dari database.', 'success', 'Dihapus');
    } catch (err: any) {
      notify(err?.message || 'Gagal menghapus transaksi.', 'error');
    } finally {
      setDeleting(false);
    }
  }

  function resetAllFilters() {
    setFilterSearch('');
    setDebouncedSearch('');
    setFilterType('all');
    setFilterRole('all');
    setFilterWallet('all');
    setFilterCategory('all');
    setFilterSubCategory('all');
    setFilterTag('all');
  }

  const filteredTransactions = useMemo(() => {
    if (isServerQueryMode) return serverFeed;

    const source = historyScope === 'all' ? feedTransactions : transactions;
    const kw = filterSearch.trim().toLowerCase();
    return source.filter((tx) => {
      if (filterType !== 'all' && tx.type !== filterType) return false;
      if (filterRole !== 'all' && tx.role.toLowerCase() !== filterRole.toLowerCase()) return false;
      if (filterWallet !== 'all' && tx.wallet !== filterWallet && tx.toWallet !== filterWallet) return false;
      if (filterCategory !== 'all' && tx.category !== filterCategory) return false;
      if (filterSubCategory !== 'all' && tx.subCategory !== filterSubCategory) return false;
      if (filterTag !== 'all' && tx.tag.toLowerCase() !== filterTag.toLowerCase()) return false;
      if (kw) {
        const hay = `${tx.category} ${tx.subCategory || ''} ${tx.tag || ''} ${tx.note || ''} ${tx.date} ${tx.role} ${tx.wallet} ${tx.toWallet || ''} ${getMonthFullLabel(tx.month)}`.toLowerCase();
        if (!hay.includes(kw)) return false;
      }
      return true;
    });
  }, [
    isServerQueryMode,
    serverFeed,
    historyScope,
    feedTransactions,
    transactions,
    filterType,
    filterRole,
    filterWallet,
    filterCategory,
    filterSubCategory,
    filterTag,
    filterSearch
  ]);

  const groupedHistory = useMemo(() => {
    const groups: { month: string; label: string; items: Transaction[]; income: number; expense: number }[] = [];
    const byMonth = new Map<string, { month: string; label: string; items: Transaction[]; income: number; expense: number }>();
    filteredTransactions.forEach((tx) => {
      const mKey = tx.month || (tx.date ? tx.date.slice(0, 7) : 'Lainnya');
      if (!byMonth.has(mKey)) {
        const g = { month: mKey, label: getMonthFullLabel(mKey), items: [], income: 0, expense: 0 };
        byMonth.set(mKey, g);
        groups.push(g);
      }
      const g = byMonth.get(mKey)!;
      g.items.push(tx);
      const tInfo = getTypeInfo(tx.type);
      if (tInfo.direction === 'in') g.income += tx.amount;
      else if (!tInfo.isTransfer && !tInfo.isSaving) g.expense += tx.amount;
    });
    return groups;
  }, [filteredTransactions, getTypeInfo]);

  const budgetPct = budgetLimit > 0 ? Math.round((metrics.monthExpense / budgetLimit) * 100) : 0;
  const budgetRemaining = budgetLimit - metrics.monthExpense;
  const safeDailyBudget =
    metrics.isCurrentMonth && budgetLimit > 0 && budgetRemaining > 0
      ? Math.floor(budgetRemaining / Math.max(1, metrics.remainingDays))
      : 0;

  const activeWalletBalances = useMemo(
    () => walletBalances.filter((wb) => wb.active),
    [walletBalances]
  );

  const savingRateStatus =
    metrics.income === 0
      ? { label: 'Belum ada pemasukan', type: 'neutral' as const }
      : metrics.savingRate >= 20
        ? { label: `Sehat (${metrics.savingRate}%)`, type: 'success' as const }
        : metrics.savingRate >= 10
          ? { label: `Cukup (${metrics.savingRate}%)`, type: 'waiting' as const }
          : { label: metrics.savingRate < 0 ? `Defisit (${metrics.savingRate}%)` : `Perlu Hemat (${metrics.savingRate}%)`, type: 'error' as const };

  function renderDeltaBadge(current: number, previous: number, invertColor = false) {
    if (!previous || rangeMode === 'all') return null;
    const diff = current - previous;
    if (diff === 0) return null;
    const pct = Math.round((Math.abs(diff) / Math.abs(previous)) * 100);
    const isUp = diff > 0;
    const isGood = invertColor ? !isUp : isUp;
    return (
      <Box
        component="span"
        sx={{
          display: 'inline-flex',
          alignItems: 'center',
          px: '6px',
          py: '1px',
          borderRadius: '999px',
          fontSize: '0.6875rem',
          fontWeight: 600,
          bgcolor: isGood ? 'rgba(34, 187, 104, 0.25)' : 'rgba(240, 90, 68, 0.28)',
          color: '#FFFFFF'
        }}
      >
        {isUp ? '▲' : '▼'} {pct}%
      </Box>
    );
  }

  return (
    <>
      <PageHeader
        title="Ringkasan & Input"
        description={`Periode aktif: ${periodLabel}`}
        actions={
          <>
            <Button
              size="small"
              variant="outlined"
              color="inherit"
              startIcon={<IconRefresh size={15} />}
              onClick={() => fetchDashboard()}
              disabled={loading}
            >
              Refresh
            </Button>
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
          </>
        }
      />

      <FormStack>
        {/* Pengingat Cerdas (Over-budget / Tagihan Rutin / Hutang Jatuh Tempo) */}
        {metrics.overBudgetCats.length > 0 && (
          <LippoAlert
            severity="warning"
            title="Kategori Melebihi Batas Budget"
            description={`Kategori ${metrics.overBudgetCats.join(', ')} telah melewati batas anggaran siklus ini.`}
            action={
              <Button component={Link} href="/budget-kategori" size="small" variant="outlined" color="secondary">
                Cek Budget
              </Button>
            }
          />
        )}

        {(metrics.overdueDebtCount > 0 || metrics.pendingRecurringCount > 0) && (
          <LippoAlert
            severity={metrics.overdueDebtCount > 0 ? 'warning' : 'info'}
            title="Pengingat Tagihan & Hutang"
            description={[
              metrics.pendingRecurringCount > 0
                ? `${metrics.pendingRecurringCount} tagihan rutin belum dicatat bulan ini (${formatRupiah(metrics.pendingRecurringAmount)})`
                : '',
              metrics.overdueDebtCount > 0
                ? `${metrics.overdueDebtCount} hutang/piutang mendekati atau melewati jatuh tempo`
                : ''
            ]
              .filter(Boolean)
              .join(' • ')}
            action={
              <Button component={Link} href="/hutang-rutin" size="small" variant="outlined" color="secondary">
                Buka Hutang & Rutin
              </Button>
            }
          />
        )}

        {/* Filter Periode & Rentang Tanggal Ringkasan (bersih tanpa duplikasi tombol Awal Tgl) */}
        <FormSection
          title="Filter Periode Ringkasan"
          subtitle={
            cycleStartDay > 1
              ? `Siklus bulanan dimulai setiap tanggal ${cycleStartDay} • Periode ${getMonthFullLabel(month)}: ${formatDateDisplay(cycleRange.startDate)} – ${formatDateDisplay(cycleRange.endDate)}`
              : `Default bulanan kalender (Tgl 1 s/d akhir bulan). Anda juga bisa memfilter rentang tanggal bebas.`
          }
        >
          <Stack
            direction={{ xs: 'column', lg: 'row' }}
            justifyContent="space-between"
            alignItems={{ xs: 'stretch', lg: 'flex-end' }}
            spacing={2}
          >
            <Stack direction="row" flexWrap="wrap" gap={1}>
              {(
                [
                  ['month', getMonthFullLabel(month)],
                  ['7d', '7 Hari Terakhir'],
                  ['30d', '30 Hari Terakhir'],
                  ['all', 'Semua Waktu']
                ] as [PeriodPreset, string][]
              ).map(([presetKey, label]) => {
                const active = activePreset === presetKey;
                return (
                  <Chip
                    key={presetKey}
                    label={label}
                    clickable
                    onClick={() => selectPeriodPreset(presetKey)}
                    sx={{
                      height: 36,
                      px: 0.75,
                      borderRadius: '8px',
                      fontSize: '0.8125rem',
                      fontWeight: active ? 600 : 500,
                      bgcolor: active ? 'var(--lippo-solid-mahogany, var(--color-mahogany-700))' : 'var(--color-black-300)',
                      color: active ? 'var(--color-primary-white)' : 'var(--color-text-primary)',
                      '&:hover': {
                        bgcolor: active ? 'var(--lippo-solid-mahogany-hover, var(--color-mahogany-600))' : 'var(--color-mahogany-200)'
                      }
                    }}
                  />
                );
              })}
            </Stack>

            <Box
              sx={{
                display: 'grid',
                gap: 1.25,
                gridTemplateColumns: { xs: 'repeat(2, minmax(0, 1fr))', sm: '160px 160px' },
                alignItems: 'end'
              }}
            >
              <Field
                size="small"
                label="Dari Tanggal"
                inputType="date"
                value={rangeMode === 'all' ? '' : rangeStart}
                onChange={(e) => changeRangeStart(e.target.value)}
              />
              <Field
                size="small"
                label="Sampai Tanggal"
                inputType="date"
                value={rangeMode === 'all' ? '' : rangeEnd}
                onChange={(e) => changeRangeEnd(e.target.value)}
              />
            </Box>
          </Stack>
        </FormSection>

        {/* 4 Hero KPI Cards */}
        <Box
          sx={{
            display: 'grid',
            gap: '16px',
            gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, minmax(0, 1fr))', xl: 'repeat(4, minmax(0, 1fr))' }
          }}
        >
          <HeroStatCard
            label={rangeMode === 'month' ? 'Sisa Kas Siklus Ini' : rangeMode === 'all' ? 'Sisa Kas Semua Waktu' : 'Sisa Kas Periode'}
            value={formatRupiah(metrics.balance)}
            subText={`${transactions.length} transaksi`}
            deltaBadge={renderDeltaBadge(metrics.balance, prevMonthSummary.balance)}
            bg="var(--lippo-stat-ocean, var(--color-additional-ocean-solid))"
            icon={<IconWallet size={24} />}
          />
          <HeroStatCard
            label="Total Pemasukan"
            value={formatRupiah(metrics.income)}
            subText={rangeMode === 'all' ? 'Akumulasi masuk' : `Sblmnya: Rp ${formatCompactRupiah(prevMonthSummary.income)}`}
            deltaBadge={renderDeltaBadge(metrics.income, prevMonthSummary.income)}
            bg="var(--lippo-stat-forest, var(--color-additional-forest-solid))"
            icon={<IconIncome size={24} />}
          />
          <HeroStatCard
            label="Pengeluaran Operasional"
            value={formatRupiah(metrics.operationalExpense)}
            subText={
              metrics.billsTotal > 0 || metrics.savingsTotal > 0
                ? `Bills ${formatCompactRupiah(metrics.billsTotal)} • Savings ${formatCompactRupiah(metrics.savingsTotal)}`
                : rangeMode === 'all'
                  ? 'Belanja harian (exclude bills/saving)'
                  : `Sblmnya: Rp ${formatCompactRupiah(prevMonthSummary.operationalExpense ?? prevMonthSummary.expense)}`
            }
            deltaBadge={renderDeltaBadge(
              metrics.operationalExpense,
              prevMonthSummary.operationalExpense ?? prevMonthSummary.expense,
              true
            )}
            bg="var(--lippo-stat-mahogany, var(--color-mahogany-700))"
            icon={<IconExpense size={24} />}
          />
          <HeroStatCard
            label="Rata-rata Operasional / Hari"
            value={formatRupiah(metrics.avgDailyExpense)}
            subText={
              metrics.isCurrentMonth
                ? `Est. operasional bln ini: Rp ${formatCompactRupiah(metrics.projectedExpense)}`
                : `Rentang ${metrics.elapsedDays} hari (exclude bills/saving)`
            }
            bg="var(--lippo-status-additional-bg, var(--color-brass-700))"
            icon={<IconTrend size={24} />}
          />
        </Box>

        {/* Strip Ringkasan per Jenis Transaksi (Dinamis dari Master Jenis) */}
        {metrics.typeSummary.filter((ts) => ts.direction === 'out' && (ts.amount > 0 || ts.key === 'bills' || ts.key === 'savings')).length > 0 && (
          <Box
            sx={{
              display: 'grid',
              gap: 1.25,
              gridTemplateColumns: {
                xs: 'repeat(2, minmax(0, 1fr))',
                md: `repeat(${Math.min(4, metrics.typeSummary.filter((ts) => ts.direction === 'out').length)}, minmax(0, 1fr))`
              }
            }}
          >
            {metrics.typeSummary
              .filter((ts) => ts.direction === 'out')
              .map((ts) => (
                <Box
                  key={ts.key}
                  sx={{
                    p: 1.5,
                    borderRadius: '10px',
                    bgcolor: 'var(--color-background-primary)',
                    border: '1px solid var(--color-black-400)',
                    minWidth: 0
                  }}
                >
                  <Stack direction="row" spacing={0.75} alignItems="center">
                    <Box sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: ts.color, flexShrink: 0 }} />
                    <Typography noWrap sx={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--color-text-secondary)' }}>
                      {ts.name}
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
                    {formatRupiah(ts.amount)}
                  </Typography>
                  <Typography sx={{ fontSize: '0.7rem', color: 'var(--color-text-secondary)' }}>
                    {ts.count} tx • {ts.includeInDailyAvg ? 'Operasional' : ts.isSaving ? 'Savings / Goals' : 'Non-Operasional'}
                  </Typography>
                </Box>
              ))}
          </Box>
        )}

        {/* Strip Posisi Kekayaan Bersih, Saving, & Kesehatan Arus Kas (Saving Rate) */}
        <Box
          sx={{
            display: 'grid',
            gap: '16px',
            gridTemplateColumns: { xs: '1fr', md: 'repeat(3, minmax(0, 1fr))' }
          }}
        >
          <Box
            component={Link}
            href="/dompet-saldo"
            sx={{
              textDecoration: 'none',
              p: 2,
              borderRadius: '10px',
              bgcolor: 'var(--color-background-primary)',
              border: '1px solid var(--color-black-400)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 1.5,
              transition: 'border-color .15s ease',
              '&:hover': { borderColor: 'var(--color-mahogany-500)' }
            }}
          >
            <Box sx={{ minWidth: 0 }}>
              <Typography sx={{ fontSize: '0.75rem', color: 'var(--color-text-secondary)' }}>Kekayaan Bersih (Net Worth)</Typography>
              <Typography sx={{ fontSize: '1.125rem', fontWeight: 700, color: 'var(--color-text-primary)', fontVariantNumeric: 'tabular-nums' }}>
                {formatRupiah(metrics.netWorth)}
              </Typography>
              <Typography sx={{ fontSize: '0.75rem', color: 'var(--color-text-secondary)' }}>
                Dompet {formatCompactRupiah(metrics.totalWalletBalance)} • Hutang {formatCompactRupiah(metrics.totalPayableOpen)}
              </Typography>
            </Box>
            <Box sx={{ width: 40, height: 40, borderRadius: '10px', bgcolor: 'var(--color-accent-blue-background-fill)', color: 'var(--color-status-info-text)', display: 'grid', placeItems: 'center', flexShrink: 0 }}>
              <IconNetWorth size={20} />
            </Box>
          </Box>

          <Box
            component={Link}
            href="/tabungan"
            sx={{
              textDecoration: 'none',
              p: 2,
              borderRadius: '10px',
              bgcolor: 'var(--color-background-primary)',
              border: '1px solid var(--color-black-400)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 1.5,
              transition: 'border-color .15s ease',
              '&:hover': { borderColor: 'var(--color-mahogany-500)' }
            }}
          >
            <Box sx={{ minWidth: 0 }}>
              <Typography sx={{ fontSize: '0.75rem', color: 'var(--color-text-secondary)' }}>Total Saving & Tabungan</Typography>
              <Typography sx={{ fontSize: '1.125rem', fontWeight: 700, color: 'var(--color-status-success-text)', fontVariantNumeric: 'tabular-nums' }}>
                {formatRupiah(metrics.totalSavingBalance)}
              </Typography>
              <Typography sx={{ fontSize: '0.75rem', color: 'var(--color-text-secondary)' }}>
                {metrics.totalSavingTarget > 0 ? `Target ${formatRupiah(metrics.totalSavingTarget)}` : 'Buka halaman Saving →'}
              </Typography>
            </Box>
            <Box sx={{ width: 40, height: 40, borderRadius: '10px', bgcolor: 'var(--color-accent-green-background-fill)', color: 'var(--color-status-success-text)', display: 'grid', placeItems: 'center', flexShrink: 0 }}>
              <IconPiggy size={20} />
            </Box>
          </Box>

          <Box
            component={Link}
            href="/analitik"
            sx={{
              textDecoration: 'none',
              p: 2,
              borderRadius: '10px',
              bgcolor: 'var(--color-background-primary)',
              border: '1px solid var(--color-black-400)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 1.5,
              transition: 'border-color .15s ease',
              '&:hover': { borderColor: 'var(--color-mahogany-500)' }
            }}
          >
            <Box sx={{ minWidth: 0 }}>
              <Typography sx={{ fontSize: '0.75rem', color: 'var(--color-text-secondary)' }}>Rasio Menabung (Saving Rate)</Typography>
              <Box sx={{ my: 0.5 }}>
                <StatusPill label={savingRateStatus.label} type={savingRateStatus.type} />
              </Box>
              <Typography sx={{ fontSize: '0.75rem', color: 'var(--color-text-secondary)' }}>
                Target ideal minimal 20% dari pemasukan
              </Typography>
            </Box>
            <Box sx={{ width: 40, height: 40, borderRadius: '10px', bgcolor: 'var(--color-mahogany-200)', color: 'var(--color-mahogany-700)', display: 'grid', placeItems: 'center', flexShrink: 0 }}>
              <IconTrend size={20} />
            </Box>
          </Box>
        </Box>

        {/* Target Pengeluaran Bulanan */}
        <FormSection
          title={`Target Pengeluaran Bulanan (${getMonthFullLabel(month)})`}
          subtitle={
            budgetLimit > 0
              ? `Terpakai ${formatRupiah(metrics.monthExpense)} dari target ${formatRupiah(budgetLimit)} (siklus ${getMonthFullLabel(month)})`
              : 'Belum ada target pengeluaran bulanan. Atur batas agar pengeluaran keluarga lebih terkendali.'
          }
          actions={
            <Stack
              direction="row"
              spacing={1}
              alignItems="center"
              justifyContent={{ xs: 'space-between', sm: 'flex-end' }}
              flexWrap="wrap"
            >
              {budgetLimit > 0 && (
                <StatusPill
                  label={budgetPct >= 100 ? `Over (${budgetPct}%)` : budgetPct >= 75 ? `Waspada (${budgetPct}%)` : `Aman (${budgetPct}%)`}
                  type={budgetPct >= 100 ? 'error' : budgetPct >= 75 ? 'waiting' : 'success'}
                />
              )}
              <Button size="small" variant="outlined" color="secondary" onClick={() => setShowBudgetModal(true)}>
                {budgetLimit > 0 ? 'Ubah Target' : 'Atur Target'}
              </Button>
            </Stack>
          }
        >
          {budgetLimit > 0 && (
            <Stack spacing={1.25}>
              <LippoLinearProgress
                label="Realisasi Budget Siklus"
                value={Math.min(100, budgetPct)}
                error={budgetPct >= 100 ? `Pengeluaran melebihi target sebesar ${formatRupiah(Math.abs(budgetRemaining))}` : undefined}
              />
              <Stack direction="row" justifyContent="space-between" flexWrap="wrap" gap={1}>
                <Typography sx={{ fontSize: '0.8125rem', color: 'var(--color-text-secondary)' }}>
                  {budgetRemaining >= 0 ? (
                    <>
                      Sisa budget: <strong style={{ color: 'var(--color-status-success-text)' }}>{formatRupiah(budgetRemaining)}</strong>
                    </>
                  ) : (
                    <>
                      Melebihi target: <strong style={{ color: 'var(--color-status-error-text)' }}>{formatRupiah(Math.abs(budgetRemaining))}</strong>
                    </>
                  )}
                </Typography>
                {safeDailyBudget > 0 && (
                  <Typography sx={{ fontSize: '0.8125rem', color: 'var(--color-text-secondary)' }}>
                    Batas aman harian ({metrics.remainingDays} hari tersisa):{' '}
                    <strong style={{ color: 'var(--color-text-primary)' }}>{formatRupiah(safeDailyBudget)}/hari</strong>
                  </Typography>
                )}
              </Stack>
            </Stack>
          )}
        </FormSection>

        {/* Workspace 2 Kolom: Form Input + Saldo Dompet + Per Anggota (Kiri) & Riwayat Transaksi (Kanan) */}
        <Box
          sx={{
            display: 'grid',
            gap: '20px',
            alignItems: 'start',
            gridTemplateColumns: { xs: '1fr', lg: '410px minmax(0, 1fr)' }
          }}
        >
          {/* KOLOM KIRI */}
          <Stack spacing="20px">
            <FormSection
              title="Tambah Transaksi"
              subtitle={
                isAdmin
                  ? `Privilege Admin aktif — bebas pilih dicatat atas nama siapa (default: ${currentUser?.name || 'Anda'})`
                  : `Otomatis dicatat oleh ${currentUser?.name || 'Anda'} (${currentUser?.role || ''})`
              }
            >
              <Box component="form" onSubmit={handleAddTransaction}>
                <Stack spacing={2}>
                  {isAdmin && (
                    <ActorSelectorField
                      label="Dicatat Sebagai (Privilege Admin)"
                      size="small"
                      value={formActor}
                      onChange={setFormActor}
                    />
                  )}
                  {/* Pemilih Jenis Transaksi (Dinamis dari Master Jenis + Transfer + Quick Customize) */}
                  <Box>
                    {isAdmin && (
                      <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 0.6 }}>
                        <Typography sx={{ fontSize: '0.75rem', fontWeight: 500, color: 'var(--color-text-secondary)' }}>
                          Jenis Transaksi
                        </Typography>
                        <InlineCustomizeButton
                          label="Jenis Baru"
                          onClick={() => openQuickMaster('type', ({ key }) => handleSelectType(key))}
                        />
                      </Stack>
                    )}
                    <Stack direction="row" flexWrap="wrap" gap={0.75}>
                      {[
                        ...activeTransactionTypes.map((t) => ({ key: t.key, label: t.name, color: t.color })),
                        { key: 'transfer', label: 'Transfer', color: '#2563EB' }
                      ].map((opt) => {
                        const active = formType === opt.key;
                        return (
                          <Box
                            key={opt.key}
                            component="button"
                            type="button"
                            onClick={() => handleSelectType(opt.key)}
                            sx={{
                              minHeight: 36,
                              px: 1.35,
                              py: 0.5,
                              borderRadius: '8px',
                              cursor: 'pointer',
                              fontSize: '0.78rem',
                              fontWeight: active ? 700 : 500,
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: 0.75,
                              border: `1px solid ${active ? opt.color : 'var(--color-black-400)'}`,
                              bgcolor: active ? opt.color : 'var(--color-black-200)',
                              color: active ? '#FFFFFF' : 'var(--color-text-primary)',
                              transition: 'all .15s ease'
                            }}
                          >
                            <Box
                              sx={{
                                width: 7,
                                height: 7,
                                borderRadius: '50%',
                                bgcolor: active ? '#FFFFFF' : opt.color,
                                flexShrink: 0
                              }}
                            />
                            {opt.label}
                          </Box>
                        );
                      })}
                    </Stack>
                  </Box>

                  {/* Nominal + Quick Amount Chips (Dinamis dari Master Preset) */}
                  <Box>
                    <Field
                      label="Nominal"
                      required
                      prefix="Rp"
                      value={amountInput}
                      onChange={(e) => setAmountInput(formatNumericInput(e.target.value))}
                      inputProps={{ inputMode: 'numeric' }}
                      placeholder="50.000"
                    />
                    <Stack direction="row" flexWrap="wrap" gap={0.75} sx={{ mt: 1 }}>
                      {presets.quickAmounts.map((val) => (
                        <Chip
                          key={val}
                          size="small"
                          label={`+${formatCompactRupiah(val)}`}
                          clickable
                          onClick={() => handleQuickAmount(val)}
                          sx={{
                            bgcolor: 'var(--color-black-300)',
                            color: 'var(--color-text-primary)',
                            fontSize: '0.75rem',
                            fontWeight: 500,
                            '&:hover': { bgcolor: 'var(--color-mahogany-200)', color: 'var(--color-mahogany-700)' },
                            '&:focus, &.Mui-focusVisible': { bgcolor: 'var(--color-black-300)' }
                          }}
                        />
                      ))}
                    </Stack>
                  </Box>

                  {/* Field Kategori / Sub-Kategori vs Transfer Dompet */}
                  {formType === 'transfer' ? (
                    <Box>
                      {isAdmin && (
                        <Stack direction="row" justifyContent="flex-end" sx={{ mb: 0.25 }}>
                          <InlineCustomizeButton
                            label="Dompet Baru"
                            onClick={() => openQuickMaster('wallet', ({ name }) => setToWallet(name))}
                          />
                        </Stack>
                      )}
                      <FormRow cols={2}>
                        <Field
                          type="select"
                          label="Dari Dompet"
                          value={wallet}
                          onChange={(e) => selectWallet(e.target.value)}
                          options={activeWallets.map((w) => ({ value: w.name, label: w.name }))}
                        />
                        <Field
                          type="select"
                          label="Ke Dompet"
                          value={toWallet}
                          onChange={(e) => setToWallet(e.target.value)}
                          options={activeWallets.map((w) => ({ value: w.name, label: w.name }))}
                        />
                      </FormRow>
                    </Box>
                  ) : (
                    <>
                      <Box>
                        {isAdmin && (
                          <Stack direction="row" justifyContent="space-between" sx={{ mb: 0.25 }}>
                            <InlineCustomizeButton
                              label="Kategori Baru"
                              onClick={() =>
                                openQuickMaster('category', ({ name, type }) => {
                                  if (type) setFormType(type);
                                  setCategory(name);
                                  setSubCategory('');
                                })
                              }
                            />
                            <InlineCustomizeButton
                              label="Dompet Baru"
                              onClick={() => openQuickMaster('wallet', ({ name }) => selectWallet(name))}
                            />
                          </Stack>
                        )}
                        <FormRow cols={2}>
                          <Field
                            type="select"
                            label="Kategori"
                            value={category}
                            onChange={(e) => {
                              setCategory(e.target.value);
                              setSubCategory('');
                            }}
                            options={currentFormCategories.map((c) => ({ value: c.name, label: c.name }))}
                          />
                          <Field
                            type="select"
                            label="Dompet"
                            value={wallet}
                            onChange={(e) => selectWallet(e.target.value)}
                            options={activeWallets.map((w) => ({ value: w.name, label: w.name }))}
                          />
                        </FormRow>
                      </Box>

                      {(currentFormSubs.length > 0 || isAdmin) && (
                        <Box>
                          {isAdmin && (
                            <Stack direction="row" justifyContent="flex-end" sx={{ mb: 0.25 }}>
                              <InlineCustomizeButton
                                label="Sub-Kategori Baru"
                                onClick={() => openQuickMaster('subCategory', ({ name }) => setSubCategory(name))}
                              />
                            </Stack>
                          )}
                          {currentFormSubs.length > 0 && (
                            <Field
                              type="select"
                              label="Sub-Kategori (opsional)"
                              value={subCategory}
                              onChange={(e) => setSubCategory(e.target.value)}
                              options={[
                                { value: '', label: '— Tanpa Sub-Kategori —' },
                                ...currentFormSubs.map((s) => ({ value: s, label: s }))
                              ]}
                            />
                          )}
                        </Box>
                      )}
                    </>
                  )}

                  <Box>
                    {isAdmin && (
                      <Stack direction="row" justifyContent="flex-end" sx={{ mb: 0.25 }}>
                        <InlineCustomizeButton
                          label="Tag Baru"
                          onClick={() => openQuickMaster('tag', ({ name }) => setTag(name))}
                        />
                      </Stack>
                    )}
                    <FormRow cols={2}>
                      <Field
                        label="Tanggal"
                        required
                        inputType="date"
                        value={date}
                        onChange={(e) => setDate(e.target.value)}
                      />
                      <Field
                        label="Tag / Event (opsional)"
                        prefix="#"
                        value={tag}
                        onChange={(e) => setTag(e.target.value.replace(/^#+/, ''))}
                        placeholder="Liburan, Proyek..."
                        inputProps={{ maxLength: 40 }}
                      />
                    </FormRow>
                    {availableTags.length > 0 && (
                      <Stack direction="row" flexWrap="wrap" gap={0.5} sx={{ mt: 0.75 }}>
                        {availableTags.slice(0, 8).map((t) => {
                          const active = tag.trim().toLowerCase() === t.toLowerCase();
                          return (
                            <Chip
                              key={t}
                              size="small"
                              clickable
                              label={`#${t}`}
                              onClick={() => setTag(active ? '' : t)}
                              sx={{
                                height: 22,
                                fontSize: '0.7rem',
                                bgcolor: active ? 'var(--color-mahogany-700)' : 'var(--color-black-200)',
                                color: active ? '#FFFFFF' : 'var(--color-text-secondary)',
                                border: `1px solid ${active ? 'var(--color-mahogany-700)' : 'var(--color-black-400)'}`,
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

                  <Field
                    label="Catatan (opsional)"
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder={formType === 'transfer' ? 'Tarik tunai, top-up...' : 'Makan siang, listrik...'}
                    inputProps={{ maxLength: 140 }}
                  />

                  <Button
                    type="submit"
                    variant="contained"
                    color="secondary"
                    fullWidth
                    disabled={saving}
                    startIcon={
                      saving ? (
                        <CircularProgress size={16} color="inherit" />
                      ) : formType === 'transfer' ? (
                        <IconTransfer size={16} />
                      ) : (
                        <IconPlus size={16} />
                      )
                    }
                  >
                    {saving
                      ? 'Menyimpan...'
                      : formType === 'transfer'
                        ? 'Simpan Transfer'
                        : `Simpan ${getTypeInfo(formType).name}`}
                  </Button>
                </Stack>
              </Box>
            </FormSection>

            {/* Saldo Aktual Dompet */}
            {activeWalletBalances.length > 0 && (
              <FormSection
                title="Saldo Aktual Dompet"
                subtitle={`Total gabungan: ${formatRupiah(metrics.totalWalletBalance)}`}
                actions={
                  <Button component={Link} href="/dompet-saldo" size="small" variant="outlined" color="secondary">
                    Detail & Sesuaikan
                  </Button>
                }
              >
                <Stack spacing={1}>
                  {activeWalletBalances.map((wb) => (
                    <Box
                      key={wb.wallet}
                      sx={{
                        px: 1.5,
                        py: 1.25,
                        borderRadius: '8px',
                        border: '1px solid var(--color-black-400)',
                        bgcolor: 'var(--color-black-200)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 1.5
                      }}
                    >
                      <Stack direction="row" spacing={1} alignItems="center" sx={{ minWidth: 0 }}>
                        <Box sx={{ width: 10, height: 10, borderRadius: '50%', bgcolor: wb.color, flexShrink: 0 }} />
                        <Typography noWrap sx={{ fontSize: '0.8125rem', fontWeight: 600, color: 'var(--color-text-primary)' }}>
                          {wb.wallet}
                        </Typography>
                      </Stack>
                      <Typography
                        sx={{
                          fontSize: '0.875rem',
                          fontWeight: 700,
                          fontVariantNumeric: 'tabular-nums',
                          color: wb.balance < 0 ? 'var(--color-status-error-text)' : 'var(--color-text-primary)',
                          whiteSpace: 'nowrap'
                        }}
                      >
                        {formatRupiah(wb.balance)}
                      </Typography>
                    </Box>
                  ))}
                </Stack>
              </FormSection>
            )}

            {/* Ringkasan per Anggota (hanya dari user aktif & transaksi nyata) */}
            {metrics.roleSummary.length > 0 && (
              <FormSection title="Ringkasan per Anggota" subtitle={`Berdasarkan periode: ${periodLabel}`}>
                <Stack spacing={1.25}>
                  {metrics.roleSummary.map((r) => (
                    <Box
                      key={r.id}
                      sx={{
                        p: 1.5,
                        borderRadius: '8px',
                        border: '1px solid var(--color-black-400)',
                        bgcolor: 'var(--color-black-200)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 1.5
                      }}
                    >
                      <Stack spacing={0.25}>
                        <Stack direction="row" alignItems="center" spacing={1}>
                          <StatusPill label={r.label} type={r.statusType} size="small" />
                          <Typography sx={{ fontSize: '0.75rem', color: 'var(--color-text-secondary)' }}>
                            {r.count} transaksi
                          </Typography>
                        </Stack>
                        <Typography sx={{ fontSize: '0.75rem', color: 'var(--color-status-success-text)' }}>
                          Masuk: {formatRupiah(r.income)}
                        </Typography>
                      </Stack>
                      <Box sx={{ textAlign: 'right' }}>
                        <Typography sx={{ fontSize: '0.75rem', color: 'var(--color-text-secondary)' }}>Keluar</Typography>
                        <Typography
                          sx={{
                            fontSize: '0.9375rem',
                            fontWeight: 700,
                            color: 'var(--color-status-error-text)',
                            fontVariantNumeric: 'tabular-nums'
                          }}
                        >
                          {formatRupiah(r.expense)}
                        </Typography>
                      </Box>
                    </Box>
                  ))}
                </Stack>
              </FormSection>
            )}
          </Stack>

          {/* KOLOM KANAN: Riwayat Transaksi */}
          <FormSection
            title="Riwayat Transaksi"
            subtitle={
              isServerQueryMode
                ? searchingServer
                  ? 'Mencari di seluruh database...'
                  : `Hasil pencarian seluruh histori • ${filteredTransactions.length} dari ${serverTotal} cocok`
                : historyScope === 'all'
                  ? `Scroll lintas bulan • Menampilkan ${filteredTransactions.length} dari ${feedTotal} total transaksi`
                  : `Sesuai periode filter • ${filteredTransactions.length} transaksi`
            }
            actions={
              <Box
                role="group"
                aria-label="Mode tampilan riwayat transaksi"
                sx={{
                  display: 'flex',
                  width: { xs: '100%', sm: 'auto' },
                  p: '3px',
                  borderRadius: '8px',
                  bgcolor: 'var(--color-black-300)',
                  gap: '2px'
                }}
              >
                {(
                  [
                    ['all', 'Semua Bulan'],
                    ['period', 'Sesuai Periode']
                  ] as const
                ).map(([key, label]) => {
                  const active = historyScope === key;
                  return (
                    <Box
                      key={key}
                      component="button"
                      type="button"
                      onClick={() => setHistoryScope(key)}
                      sx={{
                        flex: { xs: 1, sm: 'none' },
                        height: 30,
                        px: 1.25,
                        border: 0,
                        borderRadius: '6px',
                        cursor: 'pointer',
                        fontSize: '0.75rem',
                        fontWeight: active ? 600 : 500,
                        bgcolor: active ? 'var(--color-background-primary)' : 'transparent',
                        color: active ? 'var(--color-mahogany-700)' : 'var(--color-text-secondary)',
                        boxShadow: active ? 'var(--shadow-elevation-1)' : 'none'
                      }}
                    >
                      {label}
                    </Box>
                  );
                })}
              </Box>
            }
          >
            {/* Toolbar Pencarian & Filter */}
            <Stack spacing={1.25}>
              <Box
                sx={{
                  display: 'grid',
                  gap: '10px',
                  gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr', xl: 'minmax(170px, 1.4fr) repeat(3, minmax(110px, 1fr))' }
                }}
              >
                <Field
                  size="small"
                  placeholder="Cari catatan, kategori, tag, dompet..."
                  value={filterSearch}
                  onChange={(e) => setFilterSearch(e.target.value)}
                  startIcon={<IconSearch size={15} color="var(--color-text-secondary)" />}
                />
                <Field
                  type="select"
                  size="small"
                  value={filterRole}
                  onChange={(e) => setFilterRole(e.target.value)}
                  options={[{ value: 'all', label: 'Semua Role' }, ...roleOptions.map((r) => ({ value: r.id, label: r.label }))]}
                />
                <Field
                  type="select"
                  size="small"
                  value={filterType}
                  onChange={(e) => {
                    setFilterType(e.target.value as 'all' | TxType);
                    setFilterCategory('all');
                    setFilterSubCategory('all');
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
                  value={filterWallet}
                  onChange={(e) => setFilterWallet(e.target.value)}
                  options={[
                    { value: 'all', label: 'Semua Dompet' },
                    ...activeWallets.map((w) => ({ value: w.name, label: w.name }))
                  ]}
                />
              </Box>

              <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.25} alignItems={{ sm: 'center' }}>
                <Box sx={{ flex: 1 }}>
                  <Field
                    type="select"
                    size="small"
                    value={filterCategory}
                    onChange={(e) => {
                      setFilterCategory(e.target.value);
                      setFilterSubCategory('all');
                    }}
                    options={[
                      { value: 'all', label: 'Semua Kategori' },
                      ...allFilterCategoryNames.map((c) => ({ value: c, label: c }))
                    ]}
                  />
                </Box>
                {filterSubOptions.length > 0 && (
                  <Box sx={{ flex: 1 }}>
                    <Field
                      type="select"
                      size="small"
                      value={filterSubCategory}
                      onChange={(e) => setFilterSubCategory(e.target.value)}
                      options={[
                        { value: 'all', label: 'Semua Sub-Kategori' },
                        ...filterSubOptions.map((s) => ({ value: s, label: s }))
                      ]}
                    />
                  </Box>
                )}
                {availableTags.length > 0 && (
                  <Box sx={{ flex: 1 }}>
                    <Field
                      type="select"
                      size="small"
                      value={filterTag}
                      onChange={(e) => setFilterTag(e.target.value)}
                      options={[
                        { value: 'all', label: 'Semua Tag / Event' },
                        ...availableTags.map((t) => ({ value: t, label: `#${t}` }))
                      ]}
                    />
                  </Box>
                )}
                {hasActiveFilter && (
                  <Button
                    size="small"
                    variant="outlined"
                    color="inherit"
                    startIcon={<IconClose size={14} />}
                    onClick={resetAllFilters}
                    sx={{ minHeight: 36, whiteSpace: 'nowrap', flexShrink: 0 }}
                  >
                    Reset
                  </Button>
                )}
              </Stack>
            </Stack>

            {/* Daftar Transaksi */}
            {searchingServer ? (
              <Box sx={{ py: 6, textAlign: 'center' }}>
                <CircularProgress size={26} color="secondary" />
                <Typography sx={{ mt: 1.5, fontSize: '0.8125rem', color: 'var(--color-text-secondary)' }}>
                  Mencari transaksi di seluruh database...
                </Typography>
              </Box>
            ) : groupedHistory.length === 0 ? (
              <EmptyState
                headingLevel="h3"
                illustration={
                  <Box
                    sx={{
                      width: 64,
                      height: 64,
                      borderRadius: '50%',
                      bgcolor: 'var(--color-black-300)',
                      color: 'var(--color-text-secondary)',
                      display: 'grid',
                      placeItems: 'center'
                    }}
                  >
                    <IconCalendar size={30} />
                  </Box>
                }
                title="Belum ada transaksi"
                description="Tambahkan transaksi baru di formulir sebelah kiri atau ubah filter pencarian Anda."
              />
            ) : (
              <Box
                ref={feedScrollRef}
                className="lippo-scroll"
                sx={{
                  maxHeight: { xs: 'none', lg: 740 },
                  overflowY: { xs: 'visible', lg: 'auto' },
                  borderRadius: '8px',
                  border: '1px solid var(--color-black-400)',
                  bgcolor: 'var(--color-background-primary)'
                }}
              >
                {groupedHistory.map((group) => (
                  <Box key={group.month}>
                    <Box
                      sx={{
                        position: { xs: 'static', lg: 'sticky' },
                        top: 0,
                        zIndex: 2,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        flexWrap: 'wrap',
                        gap: 0.75,
                        px: { xs: 1.5, sm: 2 },
                        py: 1,
                        bgcolor: 'var(--color-black-300)',
                        borderBottom: '1px solid var(--color-black-400)'
                      }}
                    >
                      <Typography sx={{ fontSize: '0.8125rem', fontWeight: 600, color: 'var(--color-text-primary)' }}>
                        {group.label}
                      </Typography>
                      <Stack direction="row" spacing={1.25} alignItems="center">
                        {group.income > 0 && (
                          <Typography sx={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--color-status-success-text)' }}>
                            +{formatCompactRupiah(group.income)}
                          </Typography>
                        )}
                        {group.expense > 0 && (
                          <Typography sx={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--color-status-error-text)' }}>
                            -{formatCompactRupiah(group.expense)}
                          </Typography>
                        )}
                        <Typography sx={{ fontSize: '0.75rem', color: 'var(--color-text-secondary)' }}>
                          ({group.items.length})
                        </Typography>
                      </Stack>
                    </Box>

                    {group.items.map((tx) => {
                      const dp = parseDateParts(tx.date);
                      const roleMeta = getRoleMeta(tx.role, users);
                      const tInfo = getTypeInfo(tx.type);
                      const isIncome = tInfo.direction === 'in';
                      const isTransfer = tInfo.isTransfer;
                      const isSavingTx = tInfo.isSaving;
                      const isNonOpBill = !isTransfer && tInfo.direction === 'out' && !tInfo.includeInDailyAvg && !tInfo.isSaving;
                      const canModify = canUserModifyTransaction(currentUser, tx);

                      return (
                        <Box
                          key={tx.id}
                          sx={{
                            display: 'flex',
                            alignItems: 'flex-start',
                            gap: { xs: 1.25, sm: 2 },
                            px: { xs: 1.25, sm: 2 },
                            py: { xs: 1.25, sm: 1.5 },
                            borderBottom: '1px solid var(--color-black-400)',
                            transition: 'background-color .15s ease',
                            '&:last-of-type': { borderBottom: 0 },
                            '&:hover': { bgcolor: 'var(--lippo-table-hover, var(--color-black-200))' }
                          }}
                        >
                          {/* Kolom Tanggal Ringkas */}
                          <Box
                            sx={{
                              width: { xs: 38, sm: 46 },
                              flexShrink: 0,
                              textAlign: 'center',
                              lineHeight: 1.15,
                              pr: { xs: 0.75, sm: 1 },
                              borderRight: '1px solid var(--color-black-400)'
                            }}
                          >
                            <Typography sx={{ fontSize: { xs: '1rem', sm: '1.125rem' }, fontWeight: 700, color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums' }}>
                              {dp.day}
                            </Typography>
                            <Typography sx={{ fontSize: '0.6875rem', fontWeight: 600, color: 'var(--color-text-secondary)' }}>
                              {dp.monthShort}
                            </Typography>
                            <Typography sx={{ fontSize: '0.625rem', color: 'var(--color-black-700)' }}>
                              {dp.year}
                            </Typography>
                          </Box>

                          {/* Konten Transaksi Responsif (2 baris bersih di HP, sejajar lega di desktop) */}
                          <Box sx={{ flexGrow: 1, minWidth: 0 }}>
                            {/* Baris 1: Judul + Nominal */}
                            <Stack direction="row" justifyContent="space-between" alignItems="flex-start" gap={1}>
                              <Typography
                                sx={{
                                  fontSize: '0.875rem',
                                  fontWeight: 600,
                                  color: 'var(--color-text-primary)',
                                  overflow: 'hidden',
                                  textOverflow: 'ellipsis',
                                  whiteSpace: 'nowrap',
                                  minWidth: 0,
                                  flex: 1
                                }}
                              >
                                {tx.note || (isTransfer ? `${tx.wallet} → ${tx.toWallet}` : tx.category)}
                              </Typography>
                              <Typography
                                sx={{
                                  fontSize: { xs: '0.875rem', sm: '0.9375rem' },
                                  fontWeight: 700,
                                  fontVariantNumeric: 'tabular-nums',
                                  color:
                                    isTransfer || isSavingTx
                                      ? 'var(--color-status-info-text)'
                                      : isIncome
                                        ? 'var(--color-status-success-text)'
                                        : isNonOpBill
                                          ? 'var(--color-status-warning-text)'
                                          : 'var(--color-status-error-text)',
                                  whiteSpace: 'nowrap',
                                  flexShrink: 0
                                }}
                              >
                                {isTransfer ? '⇄' : isIncome ? '+' : '-'} {formatRupiah(tx.amount)}
                              </Typography>
                            </Stack>

                            {/* Baris 2: Kategori/Dompet + Pill + Aksi Edit/Hapus */}
                            <Stack
                              direction="row"
                              justifyContent="space-between"
                              alignItems="center"
                              gap={1}
                              sx={{ mt: 0.5 }}
                            >
                              <Box sx={{ minWidth: 0, flex: 1 }}>
                                {isTransfer ? (
                                  <Stack direction="row" alignItems="center" flexWrap="wrap" gap={0.5}>
                                    <Typography sx={{ fontSize: '0.75rem', color: 'var(--color-text-secondary)' }}>
                                      {tx.wallet}
                                    </Typography>
                                    <IconArrowRight size={12} color="var(--color-status-info-text)" />
                                    <Typography sx={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--color-status-info-text)' }}>
                                      {tx.toWallet}
                                    </Typography>
                                  </Stack>
                                ) : (
                                  <Stack direction="row" alignItems="center" flexWrap="wrap" gap={0.625}>
                                    {tx.type !== 'expense' && tx.type !== 'income' && (
                                      <Chip
                                        size="small"
                                        label={tInfo.name}
                                        sx={{
                                          height: 18,
                                          fontSize: '0.66rem',
                                          fontWeight: 700,
                                          bgcolor: 'var(--color-black-300)',
                                          color: tInfo.color,
                                          border: `1px solid ${tInfo.color}`
                                        }}
                                      />
                                    )}
                                    <Typography
                                      sx={{
                                        fontSize: '0.75rem',
                                        color: 'var(--color-text-secondary)',
                                        wordBreak: 'break-word'
                                      }}
                                    >
                                      {tx.category}
                                      {tx.subCategory ? ` › ${tx.subCategory}` : ''} • {tx.wallet}
                                    </Typography>
                                  </Stack>
                                )}
                                <Stack direction="row" alignItems="center" flexWrap="wrap" gap={0.5} sx={{ mt: 0.5 }}>
                                  <StatusPill label={roleMeta.label} type={roleMeta.statusType} size="small" />
                                  {isTransfer && <StatusPill label="Transfer" type="info" size="small" />}
                                  {tx.tag && (
                                    <Chip
                                      size="small"
                                      label={`#${tx.tag}`}
                                      onClick={() => setFilterTag(tx.tag)}
                                      sx={{
                                        height: 20,
                                        fontSize: '0.6875rem',
                                        bgcolor: 'var(--color-black-300)',
                                        color: 'var(--color-text-secondary)',
                                        fontWeight: 600
                                      }}
                                    />
                                  )}
                                </Stack>
                              </Box>

                              {canModify && (
                                <Stack direction="row" spacing={0.25} sx={{ flexShrink: 0 }}>
                                  <Tooltip title="Edit transaksi">
                                    <IconButton
                                      size="small"
                                      aria-label={`Edit ${tx.note || tx.category}`}
                                      onClick={() => setEditingTx(tx)}
                                      sx={{
                                        width: 28,
                                        height: 28,
                                        borderRadius: '6px',
                                        color: 'var(--color-text-secondary)',
                                        '&:hover': { bgcolor: 'var(--color-mahogany-200)', color: 'var(--color-mahogany-700)' }
                                      }}
                                    >
                                      <IconPencil size={15} />
                                    </IconButton>
                                  </Tooltip>
                                  <Tooltip title="Hapus transaksi">
                                    <IconButton
                                      size="small"
                                      aria-label={`Hapus ${tx.note || tx.category}`}
                                      onClick={() => setDeletingTx(tx)}
                                      sx={{
                                        width: 28,
                                        height: 28,
                                        borderRadius: '6px',
                                        color: 'var(--color-accent-coral-solid)',
                                        '&:hover': { bgcolor: 'var(--color-accent-coral-background-fill)' }
                                      }}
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
                    })}
                  </Box>
                ))}

                {historyScope === 'all' && activeHasMore && (
                  <Box ref={loadMoreRef} sx={{ p: 2, textAlign: 'center' }}>
                    <Button size="small" variant="outlined" color="secondary" onClick={triggerLoadMore} disabled={activeLoadingMore}>
                      {activeLoadingMore ? 'Memuat transaksi lainnya...' : 'Muat Transaksi Lebih Lama'}
                    </Button>
                  </Box>
                )}
              </Box>
            )}
          </FormSection>
        </Box>
      </FormStack>

      <EditTransactionModal
        transaction={editingTx}
        onSave={handleSaveEdit}
        onClose={() => setEditingTx(null)}
      />

      <BudgetTargetModal
        open={showBudgetModal}
        month={month}
        currentLimit={budgetLimit}
        currentExpense={metrics.monthExpense}
        onSave={saveBudgetLimit}
        onClose={() => setShowBudgetModal(false)}
      />

      <LippoAlertDialog
        open={Boolean(deletingTx)}
        severity="error"
        destructive
        loading={deleting}
        title="Hapus Transaksi?"
        description={
          deletingTx
            ? `Transaksi "${deletingTx.category}${deletingTx.subCategory ? ` › ${deletingTx.subCategory}` : ''}${deletingTx.note ? ` — ${deletingTx.note}` : ''}" sebesar ${formatRupiah(deletingTx.amount)} (${deletingTx.role}, ${formatDateDisplay(deletingTx.date)}) akan dihapus permanen dari database.`
            : ''
        }
        cancelLabel="Batal"
        confirmLabel={deleting ? 'Menghapus...' : 'Ya, Hapus'}
        onClose={() => !deleting && setDeletingTx(null)}
        onCancel={() => !deleting && setDeletingTx(null)}
        onConfirm={confirmDeleteTx}
      />

      <QuickMasterModal
        mode={quickMode}
        defaultType={formType}
        defaultCategoryName={category}
        onClose={() => setQuickMode(null)}
        onCreated={(created) => quickCallback?.(created)}
      />
    </>
  );
}
