'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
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
  ArrowUpRight as IconExpense,
  CalendarBlank as IconCalendar,
  DownloadSimple as IconDownload,
  Gear as IconGear,
  MagnifyingGlass as IconSearch,
  PencilSimple as IconPencil,
  Plus as IconPlus,
  Trash as IconTrash,
  TrendUp as IconTrend,
  Wallet as IconWallet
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
import EditTransactionModal from 'components/paradisa/EditTransactionModal';
import BudgetTargetModal from 'components/paradisa/BudgetTargetModal';
import {
  CATEGORIES,
  PeriodPreset,
  QUICK_AMOUNTS,
  ROLES,
  RoleId,
  Transaction,
  TxType,
  WALLETS,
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

// ==============================|| KPI HERO CARD (gaya ModuleTotal Sample Dashboard) ||============================== //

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
        gap: 1.5,
        minHeight: 118,
        p: 2.5,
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
    setShowSettingsModal,
    fetchDashboard,
    loadMoreFeed,
    selectPeriodPreset,
    changeRangeStart,
    changeRangeEnd,
    saveBudgetLimit,
    exportExcel,
    notify
  } = useTracker();

  // Form tambah transaksi
  const [formType, setFormType] = useState<TxType>('expense');
  const [formRole, setFormRole] = useState<RoleId>(activeRole);
  const [amountInput, setAmountInput] = useState('');
  const [category, setCategory] = useState(CATEGORIES.expense[0]);
  const [date, setDate] = useState<string>(() => getTodayDate());
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);

  // Riwayat transaksi & filter
  const [historyScope, setHistoryScope] = useState<'all' | 'period'>('all');
  const [filterType, setFilterType] = useState<'all' | TxType>('all');
  const [filterRole, setFilterRole] = useState<'all' | RoleId>('all');
  const [filterWallet, setFilterWallet] = useState<string>('all');
  const [filterSearch, setFilterSearch] = useState('');

  // Modals
  const [editingTx, setEditingTx] = useState<Transaction | null>(null);
  const [deletingTx, setDeletingTx] = useState<Transaction | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [showBudgetModal, setShowBudgetModal] = useState(false);

  const feedScrollRef = useRef<HTMLDivElement | null>(null);
  const loadMoreRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setFormRole(activeRole);
  }, [activeRole]);

  useEffect(() => {
    const today = getTodayDate();
    if (today >= cycleRange.startDate && today <= cycleRange.endDate) {
      setDate(today);
    } else {
      setDate(cycleRange.startDate);
    }
  }, [cycleRange.startDate, cycleRange.endDate]);

  // Infinite scroll untuk daftar lintas bulan
  useEffect(() => {
    const sentinel = loadMoreRef.current;
    if (!sentinel || historyScope !== 'all' || !feedHasMore) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) loadMoreFeed();
      },
      { root: feedScrollRef.current, rootMargin: '120px' }
    );
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [historyScope, feedHasMore, loadMoreFeed]);

  function handleSelectType(nextType: TxType) {
    setFormType(nextType);
    const list = CATEGORIES[nextType];
    if (!list.includes(category)) setCategory(list[0]);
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

    setSaving(true);
    try {
      const res = await fetch('/api/transactions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: formType,
          amount,
          category,
          date,
          note: note.trim(),
          role: formRole,
          createdBy: formRole,
          wallet
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal menyimpan transaksi.');

      setAmountInput('');
      setNote('');
      await fetchDashboard({}, true);
      notify(`Transaksi ${formatRupiah(amount)} (${formRole}) berhasil dicatat.`, 'success', 'Tersimpan');
    } catch (err: any) {
      notify(err?.message || 'Gagal menyimpan transaksi.', 'error');
    } finally {
      setSaving(false);
    }
  }

  async function handleSaveEdit(
    id: string,
    payload: {
      type: TxType;
      amount: number;
      category: string;
      date: string;
      note: string;
      role: RoleId;
      wallet: string;
      createdBy: string;
    }
  ) {
    const res = await fetch(`/api/transactions/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Gagal memperbarui transaksi.');
    setEditingTx(null);
    await fetchDashboard({}, true);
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
      notify('Transaksi berhasil dihapus dari database.', 'success', 'Dihapus');
    } catch (err: any) {
      notify(err?.message || 'Gagal menghapus transaksi.', 'error');
    } finally {
      setDeleting(false);
    }
  }

  const historySource = historyScope === 'all' ? feedTransactions : transactions;

  const filteredTransactions = useMemo(() => {
    const kw = filterSearch.trim().toLowerCase();
    return historySource.filter((tx) => {
      if (filterType !== 'all' && tx.type !== filterType) return false;
      if (filterRole !== 'all' && tx.role !== filterRole) return false;
      if (filterWallet !== 'all' && tx.wallet !== filterWallet) return false;
      if (kw) {
        const hay = `${tx.category} ${tx.note || ''} ${tx.date} ${tx.role} ${tx.wallet} ${getMonthFullLabel(tx.month)}`.toLowerCase();
        if (!hay.includes(kw)) return false;
      }
      return true;
    });
  }, [historySource, filterType, filterRole, filterWallet, filterSearch]);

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
      if (tx.type === 'income') g.income += tx.amount;
      else g.expense += tx.amount;
    });
    return groups;
  }, [filteredTransactions]);

  const budgetPct = budgetLimit > 0 ? Math.round((metrics.expense / budgetLimit) * 100) : 0;
  const budgetRemaining = budgetLimit - metrics.expense;
  const safeDailyBudget =
    metrics.isCurrentMonth && budgetLimit > 0 && budgetRemaining > 0
      ? Math.floor(budgetRemaining / Math.max(1, metrics.remainingDays))
      : 0;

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
        {/* Peringatan kategori melebihi budget */}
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

        {/* Filter Periode & Rentang Tanggal Ringkasan */}
        <FormSection
          title="Filter Periode Ringkasan"
          subtitle={
            cycleStartDay > 1
              ? `Siklus bulanan dimulai setiap tanggal ${cycleStartDay} • Periode ${getMonthFullLabel(month)}: ${formatDateDisplay(cycleRange.startDate)} – ${formatDateDisplay(cycleRange.endDate)}`
              : `Default bulanan kalender (Tgl 1 s/d akhir bulan). Anda juga bisa memfilter rentang tanggal bebas.`
          }
          actions={
            <Button
              size="small"
              variant="outlined"
              color="secondary"
              startIcon={<IconGear size={14} />}
              onClick={() => setShowSettingsModal(true)}
              sx={{ whiteSpace: 'nowrap', flexShrink: 0 }}
            >
              Awal Tgl {cycleStartDay}
            </Button>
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

            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.25} alignItems={{ sm: 'flex-end' }}>
              <Box sx={{ width: { xs: '100%', sm: 160 } }}>
                <Field
                  size="small"
                  label="Dari Tanggal"
                  inputType="date"
                  value={rangeMode === 'all' ? '' : rangeStart}
                  onChange={(e) => changeRangeStart(e.target.value)}
                />
              </Box>
              <Box sx={{ width: { xs: '100%', sm: 160 } }}>
                <Field
                  size="small"
                  label="Sampai Tanggal"
                  inputType="date"
                  value={rangeMode === 'all' ? '' : rangeEnd}
                  onChange={(e) => changeRangeEnd(e.target.value)}
                />
              </Box>
            </Stack>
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
            label={rangeMode === 'month' ? 'Saldo Siklus Ini' : rangeMode === 'all' ? 'Saldo Semua Waktu' : 'Saldo Periode'}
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
            label="Total Pengeluaran"
            value={formatRupiah(metrics.expense)}
            subText={rangeMode === 'all' ? 'Akumulasi keluar' : `Sblmnya: Rp ${formatCompactRupiah(prevMonthSummary.expense)}`}
            deltaBadge={renderDeltaBadge(metrics.expense, prevMonthSummary.expense, true)}
            bg="var(--lippo-stat-mahogany, var(--color-mahogany-700))"
            icon={<IconExpense size={24} />}
          />
          <HeroStatCard
            label="Rata-rata / Hari"
            value={formatRupiah(metrics.avgDailyExpense)}
            subText={
              metrics.isCurrentMonth
                ? `Est. akhir bln: Rp ${formatCompactRupiah(metrics.projectedExpense)}`
                : `Rentang ${metrics.elapsedDays} hari`
            }
            bg="var(--lippo-status-additional-bg, var(--color-brass-700))"
            icon={<IconTrend size={24} />}
          />
        </Box>

        {/* Target Pengeluaran Bulanan */}
        <FormSection
          title={`Target Pengeluaran Bulanan (${getMonthFullLabel(month)})`}
          subtitle={
            budgetLimit > 0
              ? `Terpakai ${formatRupiah(metrics.expense)} dari target ${formatRupiah(budgetLimit)}`
              : 'Belum ada target pengeluaran bulanan. Atur batas agar pengeluaran keluarga lebih terkendali.'
          }
          actions={
            <Stack direction="row" spacing={1} alignItems="center">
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

        {/* Workspace 2 Kolom: Form Input + Per Anggota (Kiri) & Riwayat Transaksi Lintas Bulan (Kanan) */}
        <Box
          sx={{
            display: 'grid',
            gap: '20px',
            alignItems: 'start',
            gridTemplateColumns: { xs: '1fr', lg: '410px minmax(0, 1fr)' }
          }}
        >
          {/* KOLOM KIRI: Input Transaksi + Ringkasan Anggota */}
          <Stack spacing="20px">
            <FormSection title="Tambah Transaksi" subtitle="Catat pemasukan atau pengeluaran keluarga ke MongoDB">
              <Box component="form" onSubmit={handleAddTransaction}>
                <Stack spacing={2}>
                  {/* Toggle Pengeluaran / Pemasukan */}
                  <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 1 }}>
                    {(
                      [
                        ['expense', 'Pengeluaran', 'var(--color-accent-coral-background-fill)', 'var(--color-status-error-text)'],
                        ['income', 'Pemasukan', 'var(--color-accent-green-background-fill)', 'var(--color-status-success-text)']
                      ] as const
                    ).map(([key, label, activeBg, activeFg]) => {
                      const active = formType === key;
                      return (
                        <Box
                          key={key}
                          component="button"
                          type="button"
                          onClick={() => handleSelectType(key)}
                          sx={{
                            height: 40,
                            borderRadius: '8px',
                            cursor: 'pointer',
                            fontSize: '0.875rem',
                            fontWeight: 600,
                            border: `1px solid ${active ? activeFg : 'var(--color-black-400)'}`,
                            bgcolor: active ? activeBg : 'transparent',
                            color: active ? activeFg : 'var(--color-text-secondary)',
                            transition: 'all .15s ease'
                          }}
                        >
                          {label}
                        </Box>
                      );
                    })}
                  </Box>

                  {/* Role Pengisi */}
                  <Box>
                    <Typography sx={{ fontSize: '0.875rem', color: 'var(--color-text-primary)', mb: 0.5 }}>
                      Diisi Oleh
                    </Typography>
                    <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 1 }}>
                      {ROLES.map((r) => {
                        const active = formRole === r.id;
                        return (
                          <Box
                            key={r.id}
                            component="button"
                            type="button"
                            onClick={() => setFormRole(r.id)}
                            sx={{
                              height: 36,
                              borderRadius: '8px',
                              cursor: 'pointer',
                              fontSize: '0.8125rem',
                              fontWeight: active ? 600 : 500,
                              border: `1px solid ${active ? r.border : 'var(--color-black-400)'}`,
                              bgcolor: active ? r.soft : 'transparent',
                              color: active ? r.color : 'var(--color-text-secondary)',
                              transition: 'all .15s ease'
                            }}
                          >
                            {r.label}
                          </Box>
                        );
                      })}
                    </Box>
                  </Box>

                  {/* Nominal + Quick Amount Chips */}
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
                      {QUICK_AMOUNTS.map((val) => (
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
                            '&:hover': { bgcolor: 'var(--color-mahogany-200)', color: 'var(--color-mahogany-700)' }
                          }}
                        />
                      ))}
                    </Stack>
                  </Box>

                  <FormRow cols={2}>
                    <Field
                      type="select"
                      label="Kategori"
                      value={category}
                      onChange={(e) => setCategory(e.target.value)}
                      options={CATEGORIES[formType].map((c) => ({ value: c, label: c }))}
                    />
                    <Field
                      type="select"
                      label="Dompet"
                      value={wallet}
                      onChange={(e) => selectWallet(e.target.value)}
                      options={WALLETS.map((w) => ({ value: w, label: w }))}
                    />
                  </FormRow>

                  <FormRow cols={2}>
                    <Field
                      label="Tanggal"
                      required
                      inputType="date"
                      value={date}
                      onChange={(e) => setDate(e.target.value)}
                    />
                    <Field
                      label="Catatan (opsional)"
                      value={note}
                      onChange={(e) => setNote(e.target.value)}
                      placeholder="Makan siang, listrik..."
                      inputProps={{ maxLength: 140 }}
                    />
                  </FormRow>

                  <Button
                    type="submit"
                    variant="contained"
                    color="secondary"
                    fullWidth
                    disabled={saving}
                    startIcon={saving ? <CircularProgress size={16} color="inherit" /> : <IconPlus size={16} />}
                  >
                    {saving ? 'Menyimpan...' : `Simpan ${formType === 'income' ? 'Pemasukan' : 'Pengeluaran'} (${formRole})`}
                  </Button>
                </Stack>
              </Box>
            </FormSection>

            {/* Ringkasan per Anggota */}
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
          </Stack>

          {/* KOLOM KANAN: Riwayat Transaksi Scroll Fleksibel Lintas Bulan */}
          <FormSection
            title="Riwayat Transaksi"
            subtitle={
              historyScope === 'all'
                ? `Scroll lintas bulan • Menampilkan ${filteredTransactions.length} dari ${feedTotal} total transaksi`
                : `Sesuai periode filter • ${filteredTransactions.length} transaksi`
            }
            actions={
              <Box
                role="group"
                aria-label="Mode tampilan riwayat transaksi"
                sx={{
                  display: 'inline-flex',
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
            <Box
              sx={{
                display: 'grid',
                gap: '10px',
                gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr', xl: 'minmax(170px, 1.4fr) repeat(3, minmax(115px, 1fr))' }
              }}
            >
              <Field
                size="small"
                placeholder="Cari catatan, kategori, bulan..."
                value={filterSearch}
                onChange={(e) => setFilterSearch(e.target.value)}
                startIcon={<IconSearch size={15} color="var(--color-text-secondary)" />}
              />
              <Field
                type="select"
                size="small"
                value={filterRole}
                onChange={(e) => setFilterRole(e.target.value as 'all' | RoleId)}
                options={[{ value: 'all', label: 'Semua Role' }, ...ROLES.map((r) => ({ value: r.id, label: r.label }))]}
              />
              <Field
                type="select"
                size="small"
                value={filterType}
                onChange={(e) => setFilterType(e.target.value as 'all' | TxType)}
                options={[
                  { value: 'all', label: 'Semua Tipe' },
                  { value: 'expense', label: 'Pengeluaran' },
                  { value: 'income', label: 'Pemasukan' }
                ]}
              />
              <Field
                type="select"
                size="small"
                value={filterWallet}
                onChange={(e) => setFilterWallet(e.target.value)}
                options={[{ value: 'all', label: 'Semua Dompet' }, ...WALLETS.map((w) => ({ value: w, label: w }))]}
              />
            </Box>

            {/* Daftar Transaksi Bergaya Mobile-Banking dengan Sticky Month Header */}
            {groupedHistory.length === 0 ? (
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
                  maxHeight: 680,
                  overflowY: 'auto',
                  borderRadius: '8px',
                  border: '1px solid var(--color-black-400)',
                  bgcolor: 'var(--color-background-primary)'
                }}
              >
                {groupedHistory.map((group) => (
                  <Box key={group.month}>
                    {/* Sticky Month Divider Header */}
                    <Box
                      sx={{
                        position: 'sticky',
                        top: 0,
                        zIndex: 2,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        flexWrap: 'wrap',
                        gap: 1,
                        px: 2,
                        py: 1,
                        bgcolor: 'var(--color-black-300)',
                        borderBottom: '1px solid var(--color-black-400)'
                      }}
                    >
                      <Typography sx={{ fontSize: '0.8125rem', fontWeight: 600, color: 'var(--color-text-primary)' }}>
                        {group.label}
                      </Typography>
                      <Stack direction="row" spacing={1.5} alignItems="center">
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

                    {/* Transaction Rows */}
                    {group.items.map((tx) => {
                      const dp = parseDateParts(tx.date);
                      const roleMeta = getRoleMeta(tx.role);
                      const isIncome = tx.type === 'income';
                      return (
                        <Box
                          key={tx.id}
                          sx={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: { xs: 1.5, sm: 2 },
                            px: { xs: 1.5, sm: 2 },
                            py: 1.5,
                            borderBottom: '1px solid var(--color-black-400)',
                            transition: 'background-color .15s ease',
                            '&:last-of-type': { borderBottom: 0 },
                            '&:hover': { bgcolor: 'var(--lippo-table-hover, var(--color-black-200))' }
                          }}
                        >
                          {/* Stacked Date Column (Mobile-Banking Style) */}
                          <Box
                            sx={{
                              width: 46,
                              flexShrink: 0,
                              textAlign: 'center',
                              lineHeight: 1.15,
                              pr: 1,
                              borderRight: '1px solid var(--color-black-400)'
                            }}
                          >
                            <Typography
                              sx={{
                                fontSize: '1.125rem',
                                fontWeight: 700,
                                color: 'var(--color-text-secondary)',
                                fontVariantNumeric: 'tabular-nums'
                              }}
                            >
                              {dp.day}
                            </Typography>
                            <Typography sx={{ fontSize: '0.6875rem', fontWeight: 600, color: 'var(--color-text-secondary)' }}>
                              {dp.monthShort}
                            </Typography>
                            <Typography sx={{ fontSize: '0.625rem', color: 'var(--color-black-700)' }}>
                              {dp.year}
                            </Typography>
                          </Box>

                          {/* Detail Transaksi */}
                          <Box sx={{ flexGrow: 1, minWidth: 0 }}>
                            <Stack direction="row" alignItems="center" flexWrap="wrap" gap={0.75} sx={{ mb: 0.35 }}>
                              <Typography
                                sx={{
                                  fontSize: '0.875rem',
                                  fontWeight: 600,
                                  color: 'var(--color-text-primary)',
                                  overflow: 'hidden',
                                  textOverflow: 'ellipsis',
                                  whiteSpace: 'nowrap',
                                  maxWidth: '100%'
                                }}
                              >
                                {tx.note || tx.category}
                              </Typography>
                              <StatusPill label={roleMeta.label} type={roleMeta.statusType} size="small" />
                            </Stack>
                            <Typography sx={{ fontSize: '0.75rem', color: 'var(--color-text-secondary)' }}>
                              {tx.category} • {tx.wallet}
                            </Typography>
                          </Box>

                          {/* Nominal & Aksi Edit / Hapus */}
                          <Stack alignItems="flex-end" spacing={0.5} sx={{ flexShrink: 0 }}>
                            <Typography
                              sx={{
                                fontSize: '0.9375rem',
                                fontWeight: 700,
                                fontVariantNumeric: 'tabular-nums',
                                color: isIncome ? 'var(--color-status-success-text)' : 'var(--color-status-error-text)',
                                whiteSpace: 'nowrap'
                              }}
                            >
                              {isIncome ? '+' : '-'} {formatRupiah(tx.amount)}
                            </Typography>
                            <Stack direction="row" spacing={0.5}>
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
                          </Stack>
                        </Box>
                      );
                    })}
                  </Box>
                ))}

                {/* Infinite scroll sentinel & Load More */}
                {historyScope === 'all' && feedHasMore && (
                  <Box ref={loadMoreRef} sx={{ p: 2, textAlign: 'center' }}>
                    <Button size="small" variant="outlined" color="secondary" onClick={loadMoreFeed} disabled={loadingMore}>
                      {loadingMore ? 'Memuat transaksi lainnya...' : 'Muat Transaksi Lebih Lama'}
                    </Button>
                  </Box>
                )}
              </Box>
            )}
          </FormSection>
        </Box>
      </FormStack>

      {/* Modals Baku LippoLand Design System */}
      <EditTransactionModal
        transaction={editingTx}
        onSave={handleSaveEdit}
        onClose={() => setEditingTx(null)}
      />

      <BudgetTargetModal
        open={showBudgetModal}
        month={month}
        currentLimit={budgetLimit}
        currentExpense={metrics.expense}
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
            ? `Transaksi "${deletingTx.category}${deletingTx.note ? ` — ${deletingTx.note}` : ''}" sebesar ${formatRupiah(deletingTx.amount)} (${deletingTx.role}, ${formatDateDisplay(deletingTx.date)}) akan dihapus permanen dari database.`
            : ''
        }
        cancelLabel="Batal"
        confirmLabel={deleting ? 'Menghapus...' : 'Ya, Hapus'}
        onCancel={() => !deleting && setDeletingTx(null)}
        onConfirm={confirmDeleteTx}
      />
    </>
  );
}
