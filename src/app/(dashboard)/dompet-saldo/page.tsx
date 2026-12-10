'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import CircularProgress from '@mui/material/CircularProgress';
import IconButton from '@mui/material/IconButton';
import Stack from '@mui/material/Stack';
import Tooltip from '@mui/material/Tooltip';
import Typography from '@mui/material/Typography';
import {
  ArrowRight as IconArrowRight,
  ArrowsLeftRight as IconTransfer,
  Bank as IconBank,
  Handshake as IconDebt,
  PencilSimple as IconPencil,
  PiggyBank as IconPiggy,
  Plus as IconPlus,
  Scales as IconNetWorth,
  SlidersHorizontal as IconAdjust,
  Trash as IconTrash,
  Wallet as IconWallet
} from '@phosphor-icons/react';

import PageHeader from 'ui-component/extended/PageHeader';
import { FormRow, FormSection, FormStack } from 'ui-component/extended/FormLayout';
import Field from 'ui-component/extended/Field';
import StatusPill from 'ui-component/extended/StatusPill';
import LippoDialog from 'ui-component/extended/LippoDialog';
import LippoAlertDialog from 'ui-component/extended/LippoAlertDialog';
import LippoAlert from 'ui-component/extended/LippoAlert';
import EmptyState from 'ui-component/extended/EmptyState';
import EditTransactionModal, { EditTransactionPayload } from 'components/paradisa/EditTransactionModal';
import ColorPickerField from 'components/paradisa/ColorPickerField';
import QuickMasterModal, { QuickMasterMode } from 'components/paradisa/QuickMasterModal';

import { useTracker } from 'contexts/TrackerContext';
import {
  ADJUSTMENT_CATEGORY,
  CAT_COLORS,
  TRANSFER_CATEGORY,
  Transaction,
  WalletBalance,
  WalletItem,
  canUserModifyTransaction,
  formatDateDisplay,
  formatNumericInput,
  formatRupiah,
  getTodayDate,
  parseNumericInput
} from 'lib/constants';

function NetWorthHeroCard({
  label,
  value,
  subText,
  bg,
  icon
}: {
  label: string;
  value: string;
  subText: string;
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
        minHeight: 112,
        p: 2.25,
        borderRadius: '10px',
        bgcolor: bg
      }}
    >
      <Box
        aria-hidden
        sx={{
          position: 'absolute',
          right: -40,
          top: -56,
          width: 140,
          height: 140,
          borderRadius: '50%',
          bgcolor: 'rgba(255,255,255,0.08)',
          pointerEvents: 'none'
        }}
      />
      <Stack spacing={0.5} sx={{ position: 'relative', minWidth: 0 }}>
        <Typography sx={{ fontSize: '0.8125rem', color: 'rgba(255,255,255,0.82)', fontWeight: 500 }}>
          {label}
        </Typography>
        <Typography
          sx={{
            fontSize: { xs: '1.2rem', xl: '1.4rem' },
            fontWeight: 700,
            color: '#FFFFFF',
            fontVariantNumeric: 'tabular-nums',
            wordBreak: 'break-word'
          }}
        >
          {value}
        </Typography>
        <Typography sx={{ fontSize: '0.75rem', color: 'rgba(255,255,255,0.78)' }}>{subText}</Typography>
      </Stack>
      <Box
        sx={{
          position: 'relative',
          width: 44,
          height: 44,
          borderRadius: '12px',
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

export default function DompetSaldoPage() {
  const {
    currentUser,
    activeTransactionTypes,
    getCategoriesForType,
    wallets,
    activeWallets,
    walletTypes,
    getWalletTypeLabel,
    walletBalances,
    feedTransactions,
    getTypeInfo,
    metrics,
    fetchDashboard,
    notify
  } = useTracker();

  const isAdmin = Boolean(currentUser?.isAdmin);
  const [selectedWalletName, setSelectedWalletName] = useState<string>('');
  const [quickMode, setQuickMode] = useState<QuickMasterMode | null>(null);

  // Modal Edit Dompet langsung dari Saldo & Dompet (Admin)
  const [editingWallet, setEditingWallet] = useState<WalletItem | null>(null);
  const [ewName, setEwName] = useState('');
  const [ewType, setEwType] = useState('bank');
  const [ewInitBal, setEwInitBal] = useState('');
  const [ewColor, setEwColor] = useState(CAT_COLORS[1]);
  const [savingWallet, setSavingWallet] = useState(false);
  const [ewError, setEwError] = useState('');

  // Modal Penyesuaian Saldo (dengan kustom Jenis/Kategori/Tag)
  const [adjustWallet, setAdjustWallet] = useState<WalletBalance | null>(null);
  const [adjustTargetInput, setAdjustTargetInput] = useState('');
  const [adjustIsNegative, setAdjustIsNegative] = useState(false);
  const [adjustDate, setAdjustDate] = useState(() => getTodayDate());
  const [adjustTxType, setAdjustTxType] = useState('');
  const [adjustCategory, setAdjustCategory] = useState(ADJUSTMENT_CATEGORY);
  const [adjustTag, setAdjustTag] = useState('Penyesuaian');
  const [adjustNote, setAdjustNote] = useState('');
  const [adjusting, setAdjusting] = useState(false);
  const [adjustError, setAdjustError] = useState('');

  // Modal Transfer Cepat
  const [transferOpen, setTransferOpen] = useState(false);
  const [tfFrom, setTfFrom] = useState('');
  const [tfTo, setTfTo] = useState('');
  const [tfAmount, setTfAmount] = useState('');
  const [tfDate, setTfDate] = useState(() => getTodayDate());
  const [tfTag, setTfTag] = useState('');
  const [tfNote, setTfNote] = useState('');
  const [transferring, setTransferring] = useState(false);
  const [tfError, setTfError] = useState('');

  // Edit / Delete mutasi transaksi langsung dari daftar mutasi dompet
  const [editingTx, setEditingTx] = useState<Transaction | null>(null);
  const [deletingTx, setDeletingTx] = useState<Transaction | null>(null);
  const [deleting, setDeleting] = useState(false);

  const activeBalances = useMemo(() => walletBalances.filter((wb) => wb.active), [walletBalances]);

  const effectiveSelectedWallet = useMemo(() => {
    if (selectedWalletName && activeBalances.some((w) => w.wallet === selectedWalletName)) {
      return selectedWalletName;
    }
    return activeBalances[0]?.wallet || '';
  }, [selectedWalletName, activeBalances]);

  const selectedWalletHistory = useMemo(() => {
    if (!effectiveSelectedWallet) return [];
    return feedTransactions
      .filter((tx) => tx.wallet === effectiveSelectedWallet || tx.toWallet === effectiveSelectedWallet)
      .slice(0, 30);
  }, [feedTransactions, effectiveSelectedWallet]);

  const parsedAdjustTarget = (adjustIsNegative ? -1 : 1) * parseNumericInput(adjustTargetInput);
  const adjustDiff = adjustWallet ? parsedAdjustTarget - adjustWallet.balance : 0;

  const adjustAllowedTypes = useMemo(() => {
    const dir = adjustDiff >= 0 ? 'in' : 'out';
    return activeTransactionTypes.filter((t) => t.direction === dir);
  }, [adjustDiff, activeTransactionTypes]);

  const effectiveAdjustType = useMemo(() => {
    if (adjustTxType && adjustAllowedTypes.some((t) => t.key === adjustTxType)) return adjustTxType;
    if (adjustDiff >= 0) {
      return adjustAllowedTypes.find((t) => t.key === 'income')?.key || adjustAllowedTypes[0]?.key || 'income';
    }
    return (
      adjustAllowedTypes.find((t) => !t.includeInDailyAvg && !t.isSaving)?.key ||
      adjustAllowedTypes.find((t) => t.key === 'expense')?.key ||
      adjustAllowedTypes[0]?.key ||
      'expense'
    );
  }, [adjustTxType, adjustAllowedTypes, adjustDiff]);

  const adjustCategorySuggestions = useMemo(() => {
    const cats = getCategoriesForType(effectiveAdjustType).map((c) => c.name);
    return Array.from(new Set([ADJUSTMENT_CATEGORY, ...cats]));
  }, [effectiveAdjustType, getCategoriesForType]);

  function openEditWalletModal(walletName: string) {
    const w = wallets.find((item) => item.name === walletName);
    if (!w) return;
    setEditingWallet(w);
    setEwName(w.name);
    setEwType(w.type || walletTypes[0]?.key || 'other');
    setEwInitBal(w.initialBalance ? formatNumericInput(w.initialBalance) : '');
    setEwColor(w.color || CAT_COLORS[1]);
    setEwError('');
  }

  async function handleSaveEditWallet() {
    if (!editingWallet || savingWallet) return;
    const cleanName = ewName.trim();
    if (!cleanName) {
      setEwError('Nama dompet wajib diisi.');
      return;
    }
    setSavingWallet(true);
    setEwError('');
    try {
      const res = await fetch(`/api/master/wallets/${editingWallet.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: cleanName,
          type: ewType,
          initialBalance: parseNumericInput(ewInitBal),
          color: ewColor
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal memperbarui dompet.');
      setEditingWallet(null);
      setSelectedWalletName(cleanName);
      await fetchDashboard({}, true);
      notify(`Dompet "${cleanName}" diperbarui.`, 'success');
    } catch (err: any) {
      setEwError(err?.message || 'Gagal memperbarui dompet.');
    } finally {
      setSavingWallet(false);
    }
  }

  function openAdjustModal(wb: WalletBalance) {
    setAdjustWallet(wb);
    setAdjustIsNegative(wb.balance < 0);
    setAdjustTargetInput(formatNumericInput(Math.abs(wb.balance)));
    setAdjustDate(getTodayDate());
    setAdjustTxType('');
    setAdjustCategory(ADJUSTMENT_CATEGORY);
    setAdjustTag('Penyesuaian');
    setAdjustNote('');
    setAdjustError('');
  }

  function openTransferModal(sourceWallet?: string) {
    const src = sourceWallet || activeWallets[0]?.name || '';
    const dst = activeWallets.find((w) => w.name !== src)?.name || '';
    setTfFrom(src);
    setTfTo(dst);
    setTfAmount('');
    setTfDate(getTodayDate());
    setTfTag('');
    setTfNote('');
    setTfError('');
    setTransferOpen(true);
  }

  async function handleSaveAdjust() {
    if (!adjustWallet || adjusting) return;
    setAdjusting(true);
    setAdjustError('');
    try {
      const res = await fetch('/api/wallets/adjust', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          wallet: adjustWallet.wallet,
          targetBalance: parsedAdjustTarget,
          date: adjustDate,
          txType: effectiveAdjustType,
          category: adjustCategory.trim() || ADJUSTMENT_CATEGORY,
          tag: adjustTag.trim().replace(/^#+/, ''),
          note: adjustNote.trim()
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal menyesuaikan saldo.');
      setAdjustWallet(null);
      await fetchDashboard({}, true);
      if (data.adjusted) {
        notify(
          `Saldo "${adjustWallet.wallet}" disesuaikan ke ${formatRupiah(parsedAdjustTarget)} (${data.diff > 0 ? '+' : ''}${formatRupiah(data.diff)}).`,
          'success',
          'Saldo Disesuaikan'
        );
      } else {
        notify(data.message || 'Saldo sudah sesuai.', 'info');
      }
    } catch (err: any) {
      setAdjustError(err?.message || 'Gagal menyesuaikan saldo.');
    } finally {
      setAdjusting(false);
    }
  }

  async function handleSaveTransfer() {
    if (transferring) return;
    const amount = parseNumericInput(tfAmount);
    if (amount <= 0) {
      setTfError('Nominal transfer harus lebih dari Rp 0.');
      return;
    }
    if (!tfFrom || !tfTo || tfFrom === tfTo) {
      setTfError('Pilih dompet asal dan tujuan yang berbeda.');
      return;
    }

    setTransferring(true);
    setTfError('');
    try {
      const res = await fetch('/api/transactions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: 'transfer',
          amount,
          category: TRANSFER_CATEGORY,
          wallet: tfFrom,
          toWallet: tfTo,
          date: tfDate || getTodayDate(),
          tag: tfTag.trim().replace(/^#+/, ''),
          note: tfNote.trim() || `Transfer ${tfFrom} → ${tfTo}`
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal mencatat transfer.');
      setTransferOpen(false);
      await fetchDashboard({}, true);
      notify(`Transfer ${formatRupiah(amount)} (${tfFrom} → ${tfTo}) berhasil dicatat.`, 'success', 'Transfer Tercatat');
    } catch (err: any) {
      setTfError(err?.message || 'Gagal mencatat transfer.');
    } finally {
      setTransferring(false);
    }
  }

  async function handleSaveEditTx(id: string, payload: EditTransactionPayload) {
    const res = await fetch(`/api/transactions/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Gagal memperbarui transaksi.');
    setEditingTx(null);
    await fetchDashboard({}, true);
    notify('Transaksi berhasil diperbarui.', 'success');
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
      notify('Transaksi dihapus dan saldo dompet diperbarui.', 'success');
    } catch (err: any) {
      notify(err?.message || 'Gagal menghapus transaksi.', 'error');
    } finally {
      setDeleting(false);
    }
  }

  return (
    <>
      <PageHeader
        title="Saldo & Dompet"
        description="Pantau kekayaan bersih (Net Worth), saldo aktual tiap dompet, tambah/edit dompet, penyesuaian saldo, transfer, dan edit mutasi"
        actions={
          <Stack direction="row" spacing={1} flexWrap="wrap">
            {isAdmin && (
              <>
                <Button
                  size="small"
                  variant="outlined"
                  color="secondary"
                  startIcon={<IconPlus size={14} />}
                  onClick={() => setQuickMode('wallet')}
                >
                  Tambah Dompet
                </Button>
                <Button component={Link} href="/master-data?tab=wallets" size="small" variant="outlined" color="inherit">
                  Kelola Tipe & Master
                </Button>
              </>
            )}
            <Button
              size="small"
              variant="contained"
              color="secondary"
              startIcon={<IconTransfer size={15} />}
              onClick={() => openTransferModal()}
              disabled={activeWallets.length < 2}
            >
              Transfer Dompet
            </Button>
          </Stack>
        }
      />

      <FormStack>
        {/* 4 Hero Cards: Net Worth & Breakdown Aset/Kewajiban */}
        <Box
          sx={{
            display: 'grid',
            gap: '16px',
            gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, minmax(0, 1fr))', xl: 'repeat(4, minmax(0, 1fr))' }
          }}
        >
          <NetWorthHeroCard
            label="Estimasi Kekayaan Bersih"
            value={formatRupiah(metrics.netWorth)}
            subText="Dompet + Saving + Piutang − Hutang"
            bg="var(--lippo-stat-ocean, var(--color-additional-ocean-solid))"
            icon={<IconNetWorth size={22} />}
          />
          <NetWorthHeroCard
            label="Total Saldo Dompet"
            value={formatRupiah(metrics.totalWalletBalance)}
            subText={`${activeBalances.length} dompet / rekening aktif`}
            bg="var(--lippo-stat-mahogany, var(--color-mahogany-700))"
            icon={<IconBank size={22} />}
          />
          <NetWorthHeroCard
            label="Total Dana Saving"
            value={formatRupiah(metrics.totalSavingBalance)}
            subText={metrics.totalSavingTarget > 0 ? `Dari target ${formatRupiah(metrics.totalSavingTarget)}` : 'Belum ada kantong saving'}
            bg="var(--lippo-stat-forest, var(--color-additional-forest-solid))"
            icon={<IconPiggy size={22} />}
          />
          <NetWorthHeroCard
            label="Hutang vs Piutang Aktif"
            value={formatRupiah(metrics.totalReceivableOpen - metrics.totalPayableOpen)}
            subText={`Piutang ${formatRupiah(metrics.totalReceivableOpen)} • Hutang ${formatRupiah(metrics.totalPayableOpen)}`}
            bg="var(--lippo-status-additional-bg, var(--color-brass-700))"
            icon={<IconDebt size={22} />}
          />
        </Box>

        {/* Daftar Kartu Dompet */}
        <FormSection
          title="Saldo Aktual Per Dompet"
          subtitle="Klik kartu dompet untuk melihat dan mengedit riwayat mutasinya, atau gunakan 'Sesuaikan' agar saldo 100% cocok dengan rekening/uang fisik."
        >
          {activeBalances.length === 0 ? (
            <EmptyState
              headingLevel="h3"
              illustration={
                <Box sx={{ width: 56, height: 56, borderRadius: '50%', bgcolor: 'var(--color-black-300)', color: 'var(--color-text-secondary)', display: 'grid', placeItems: 'center' }}>
                  <IconWallet size={28} />
                </Box>
              }
              title="Belum ada dompet aktif"
              description="Admin dapat menambahkan dompet langsung dari tombol Tambah Dompet atau menu Master Data."
            />
          ) : (
            <Box
              sx={{
                display: 'grid',
                gap: 2,
                gridTemplateColumns: { xs: '1fr', md: 'repeat(2, minmax(0, 1fr))' }
              }}
            >
              {activeBalances.map((wb) => {
                const isSelected = effectiveSelectedWallet === wb.wallet;
                const typeLabel = getWalletTypeLabel(wb.type);
                return (
                  <Box
                    key={wb.wallet}
                    onClick={() => setSelectedWalletName(wb.wallet)}
                    sx={{
                      p: 2.25,
                      borderRadius: '10px',
                      cursor: 'pointer',
                      border: `1.5px solid ${isSelected ? 'var(--color-mahogany-700)' : 'var(--color-black-400)'}`,
                      bgcolor: isSelected ? 'var(--color-black-200)' : 'var(--color-background-primary)',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 1.5,
                      transition: 'all .15s ease',
                      '&:hover': { borderColor: 'var(--color-mahogany-500)' }
                    }}
                  >
                    <Stack direction="row" justifyContent="space-between" alignItems="flex-start" gap={1}>
                      <Stack direction="row" spacing={1.25} alignItems="center" sx={{ minWidth: 0 }}>
                        <Box
                          sx={{
                            width: 38,
                            height: 38,
                            borderRadius: '10px',
                            bgcolor: wb.color || '#2370AA',
                            color: '#FFFFFF',
                            display: 'grid',
                            placeItems: 'center',
                            flexShrink: 0
                          }}
                        >
                          <IconWallet size={20} />
                        </Box>
                        <Box sx={{ minWidth: 0 }}>
                          <Typography noWrap sx={{ fontSize: '0.9375rem', fontWeight: 700, color: 'var(--color-text-primary)' }}>
                            {wb.wallet}
                          </Typography>
                          <Typography sx={{ fontSize: '0.75rem', color: 'var(--color-text-secondary)' }}>
                            {typeLabel} • Saldo Awal: {formatRupiah(wb.initialBalance)}
                          </Typography>
                        </Box>
                      </Stack>
                      <Stack direction="row" spacing={0.5} alignItems="center" onClick={(e) => e.stopPropagation()}>
                        {isAdmin && (
                          <Tooltip title="Edit dompet">
                            <IconButton size="small" onClick={() => openEditWalletModal(wb.wallet)}>
                              <IconPencil size={15} />
                            </IconButton>
                          </Tooltip>
                        )}
                        <StatusPill
                          label={wb.balance < 0 ? 'Minus' : 'Aktif'}
                          type={wb.balance < 0 ? 'error' : 'success'}
                          size="small"
                        />
                      </Stack>
                    </Stack>

                    <Box>
                      <Typography sx={{ fontSize: '0.75rem', color: 'var(--color-text-secondary)' }}>
                        Saldo Aktual
                      </Typography>
                      <Typography
                        sx={{
                          fontSize: '1.375rem',
                          fontWeight: 700,
                          fontVariantNumeric: 'tabular-nums',
                          color: wb.balance < 0 ? 'var(--color-status-error-text)' : 'var(--color-text-primary)'
                        }}
                      >
                        {formatRupiah(wb.balance)}
                      </Typography>
                    </Box>

                    <Box
                      sx={{
                        display: 'grid',
                        gridTemplateColumns: 'repeat(2, 1fr)',
                        gap: 1,
                        p: 1.25,
                        borderRadius: '8px',
                        bgcolor: 'var(--color-background-primary)',
                        border: '1px solid var(--color-black-400)'
                      }}
                    >
                      <Box>
                        <Typography sx={{ fontSize: '0.6875rem', color: 'var(--color-text-secondary)' }}>Total Masuk</Typography>
                        <Typography sx={{ fontSize: '0.8125rem', fontWeight: 600, color: 'var(--color-status-success-text)' }}>
                          +{formatRupiah(wb.totalIncome + wb.transferIn)}
                        </Typography>
                      </Box>
                      <Box>
                        <Typography sx={{ fontSize: '0.6875rem', color: 'var(--color-text-secondary)' }}>Total Keluar</Typography>
                        <Typography sx={{ fontSize: '0.8125rem', fontWeight: 600, color: 'var(--color-status-error-text)' }}>
                          -{formatRupiah(wb.totalExpense + wb.transferOut)}
                        </Typography>
                      </Box>
                    </Box>

                    <Stack direction="row" spacing={1} onClick={(e) => e.stopPropagation()} flexWrap="wrap">
                      <Button
                        size="small"
                        variant="outlined"
                        color="secondary"
                        startIcon={<IconAdjust size={14} />}
                        onClick={() => openAdjustModal(wb)}
                        sx={{ flex: '1 1 130px', whiteSpace: 'nowrap' }}
                      >
                        Sesuaikan
                      </Button>
                      <Button
                        size="small"
                        variant="outlined"
                        color="inherit"
                        startIcon={<IconTransfer size={14} />}
                        onClick={() => openTransferModal(wb.wallet)}
                        disabled={activeWallets.length < 2}
                        sx={{ flex: '1 1 100px', whiteSpace: 'nowrap' }}
                      >
                        Transfer
                      </Button>
                    </Stack>
                  </Box>
                );
              })}
            </Box>
          )}
        </FormSection>

        {/* Riwayat Mutasi Terakhir Dompet Terpilih (Editable & Deletable) */}
        {effectiveSelectedWallet && (
          <FormSection
            title={`Mutasi Terakhir: ${effectiveSelectedWallet}`}
            subtitle="Menampilkan hingga 30 mutasi terbaru pada dompet ini. Anda dapat langsung mengedit atau menghapus transaksi sesuai hak akses."
          >
            {selectedWalletHistory.length === 0 ? (
              <EmptyState
                headingLevel="h3"
                illustration={
                  <Box sx={{ width: 52, height: 52, borderRadius: '50%', bgcolor: 'var(--color-black-300)', color: 'var(--color-text-secondary)', display: 'grid', placeItems: 'center' }}>
                    <IconWallet size={24} />
                  </Box>
                }
                title="Belum ada mutasi"
                description={`Belum ada transaksi yang melibatkan dompet ${effectiveSelectedWallet}.`}
              />
            ) : (
              <Box sx={{ borderRadius: '8px', border: '1px solid var(--color-black-400)', overflow: 'hidden' }}>
                {selectedWalletHistory.map((tx) => {
                  const tInfo = getTypeInfo(tx.type);
                  const isTransfer = tInfo.isTransfer;
                  const isIncomingToThis =
                    tInfo.direction === 'in' || (isTransfer && tx.toWallet === effectiveSelectedWallet);
                  const canModify = canUserModifyTransaction(currentUser, tx);
                  return (
                    <Box
                      key={tx.id}
                      sx={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'flex-start',
                        gap: 1.25,
                        px: { xs: 1.5, sm: 2 },
                        py: 1.25,
                        borderBottom: '1px solid var(--color-black-400)',
                        '&:last-of-type': { borderBottom: 0 }
                      }}
                    >
                      <Box sx={{ minWidth: 0, flex: 1 }}>
                        <Stack direction="row" spacing={0.75} alignItems="center" flexWrap="wrap">
                          <Typography sx={{ fontSize: '0.875rem', fontWeight: 600, color: 'var(--color-text-primary)' }}>
                            {tx.note || tx.category}
                          </Typography>
                          {isTransfer && (
                            <Stack direction="row" spacing={0.5} alignItems="center">
                              <Typography sx={{ fontSize: '0.75rem', color: 'var(--color-status-info-text)' }}>
                                {tx.wallet}
                              </Typography>
                              <IconArrowRight size={11} color="var(--color-status-info-text)" />
                              <Typography sx={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--color-status-info-text)' }}>
                                {tx.toWallet}
                              </Typography>
                            </Stack>
                          )}
                        </Stack>
                        <Typography sx={{ fontSize: '0.75rem', color: 'var(--color-text-secondary)' }}>
                          {formatDateDisplay(tx.date)} • {tInfo.name} • {tx.category}
                          {tx.subCategory ? ` › ${tx.subCategory}` : ''} • {tx.createdBy || tx.role}
                        </Typography>
                      </Box>
                      <Stack alignItems="flex-end" spacing={0.5} sx={{ flexShrink: 0 }}>
                        <Typography
                          sx={{
                            fontSize: '0.9375rem',
                            fontWeight: 700,
                            fontVariantNumeric: 'tabular-nums',
                            whiteSpace: 'nowrap',
                            color: isIncomingToThis ? 'var(--color-status-success-text)' : 'var(--color-status-error-text)'
                          }}
                        >
                          {isIncomingToThis ? '+' : '-'} {formatRupiah(tx.amount)}
                        </Typography>
                        {canModify && (
                          <Stack direction="row" spacing={0.25}>
                            <Tooltip title="Edit transaksi">
                              <IconButton size="small" onClick={() => setEditingTx(tx)}>
                                <IconPencil size={14} />
                              </IconButton>
                            </Tooltip>
                            <Tooltip title="Hapus transaksi">
                              <IconButton
                                size="small"
                                sx={{ color: 'var(--color-accent-coral-solid)' }}
                                onClick={() => setDeletingTx(tx)}
                              >
                                <IconTrash size={14} />
                              </IconButton>
                            </Tooltip>
                          </Stack>
                        )}
                      </Stack>
                    </Box>
                  );
                })}
              </Box>
            )}
          </FormSection>
        )}
      </FormStack>

      {/* Dialog Edit Dompet (Admin) */}
      <LippoDialog
        open={Boolean(editingWallet)}
        onClose={() => !savingWallet && setEditingWallet(null)}
        title={editingWallet ? `Edit Dompet: ${editingWallet.name}` : 'Edit Dompet'}
        description="Perubahan nama dompet akan otomatis diselaraskan ke semua transaksi, rutin, saving, dan cicilan."
        loading={savingWallet}
        actions={
          <>
            <Button variant="outlined" color="secondary" onClick={() => setEditingWallet(null)} disabled={savingWallet}>
              Batal
            </Button>
            <Button
              variant="contained"
              color="secondary"
              onClick={handleSaveEditWallet}
              disabled={savingWallet}
              startIcon={savingWallet ? <CircularProgress size={14} color="inherit" /> : undefined}
            >
              {savingWallet ? 'Menyimpan...' : 'Simpan Dompet'}
            </Button>
          </>
        }
      >
        <Stack spacing={2}>
          {ewError && <LippoAlert severity="error" title="Validasi" description={ewError} />}
          <Field label="Nama Dompet / Rekening" required value={ewName} onChange={(e) => setEwName(e.target.value)} />
          <FormRow cols={2}>
            <Field
              type="select"
              label="Tipe Dompet"
              value={ewType}
              onChange={(e) => setEwType(e.target.value)}
              options={walletTypes.map((wt) => ({ value: wt.key, label: wt.name }))}
            />
            <Field
              label="Saldo Awal"
              prefix="Rp"
              value={ewInitBal}
              onChange={(e) => setEwInitBal(formatNumericInput(e.target.value))}
              inputProps={{ inputMode: 'numeric' }}
            />
          </FormRow>
          <ColorPickerField label="Warna Dompet" value={ewColor} onChange={setEwColor} />
        </Stack>
      </LippoDialog>

      {/* Dialog Penyesuaian Saldo (dengan Kustom Jenis, Kategori, Tag) */}
      <LippoDialog
        open={Boolean(adjustWallet)}
        onClose={() => !adjusting && setAdjustWallet(null)}
        title={adjustWallet ? `Sesuaikan Saldo: ${adjustWallet.wallet}` : 'Sesuaikan Saldo'}
        description="Masukkan saldo riil saat ini. Anda bebas memilih Jenis, Kategori, dan Tag untuk transaksi selisihnya."
        loading={adjusting}
        actions={
          <>
            <Button variant="outlined" color="secondary" onClick={() => setAdjustWallet(null)} disabled={adjusting}>
              Batal
            </Button>
            <Button
              variant="contained"
              color="secondary"
              onClick={handleSaveAdjust}
              disabled={adjusting || adjustDiff === 0}
              startIcon={adjusting ? <CircularProgress size={14} color="inherit" /> : undefined}
            >
              {adjusting ? 'Menyimpan...' : 'Simpan Penyesuaian'}
            </Button>
          </>
        }
      >
        {adjustWallet && (
          <Stack spacing={2}>
            <Box sx={{ p: 1.5, borderRadius: '8px', bgcolor: 'var(--color-black-200)', border: '1px solid var(--color-black-400)' }}>
              <Stack direction="row" justifyContent="space-between" sx={{ mb: 0.5 }}>
                <Typography sx={{ fontSize: '0.75rem', color: 'var(--color-text-secondary)' }}>Saldo Tercatat Saat Ini</Typography>
                <Typography sx={{ fontSize: '0.875rem', fontWeight: 600 }}>{formatRupiah(adjustWallet.balance)}</Typography>
              </Stack>
              <Stack direction="row" justifyContent="space-between">
                <Typography sx={{ fontSize: '0.75rem', color: 'var(--color-text-secondary)' }}>Selisih Penyesuaian</Typography>
                <Typography
                  sx={{
                    fontSize: '0.875rem',
                    fontWeight: 700,
                    color: adjustDiff === 0 ? 'var(--color-text-secondary)' : adjustDiff > 0 ? 'var(--color-status-success-text)' : 'var(--color-status-error-text)'
                  }}
                >
                  {adjustDiff > 0 ? `+${formatRupiah(adjustDiff)}` : formatRupiah(adjustDiff)}
                </Typography>
              </Stack>
            </Box>

            <Stack direction="row" spacing={1} alignItems="flex-end">
              <Button
                variant={adjustIsNegative ? 'contained' : 'outlined'}
                color={adjustIsNegative ? 'error' : 'inherit'}
                onClick={() => setAdjustIsNegative((n) => !n)}
                sx={{ height: 44, minWidth: 52, flexShrink: 0 }}
              >
                {adjustIsNegative ? '−' : '+'}
              </Button>
              <Field
                label="Saldo Sebenarnya Saat Ini"
                required
                prefix="Rp"
                value={adjustTargetInput}
                onChange={(e) => setAdjustTargetInput(formatNumericInput(e.target.value))}
                inputProps={{ inputMode: 'numeric' }}
                placeholder="1.500.000"
              />
            </Stack>

            {adjustDiff !== 0 && (
              <Box sx={{ p: 1.5, borderRadius: '8px', bgcolor: 'var(--color-black-200)', border: '1px solid var(--color-black-400)' }}>
                <Typography sx={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--color-text-secondary)', mb: 1.25 }}>
                  Pengaturan Pencatatan Selisih
                </Typography>
                <Stack spacing={1.25}>
                  <FormRow cols={2}>
                    <Field
                      type="select"
                      size="small"
                      label="Jenis Transaksi"
                      value={effectiveAdjustType}
                      onChange={(e) => setAdjustTxType(e.target.value)}
                      options={adjustAllowedTypes.map((t) => ({ value: t.key, label: t.name }))}
                    />
                    <Field
                      type="select"
                      size="small"
                      label="Kategori"
                      value={adjustCategory}
                      onChange={(e) => setAdjustCategory(e.target.value)}
                      options={adjustCategorySuggestions.map((c) => ({ value: c, label: c }))}
                    />
                  </FormRow>
                  <FormRow cols={2}>
                    <Field
                      size="small"
                      label="Tanggal"
                      inputType="date"
                      value={adjustDate}
                      onChange={(e) => setAdjustDate(e.target.value)}
                    />
                    <Field
                      size="small"
                      label="Tag"
                      prefix="#"
                      value={adjustTag}
                      onChange={(e) => setAdjustTag(e.target.value.replace(/^#+/, ''))}
                    />
                  </FormRow>
                </Stack>
              </Box>
            )}

            <Field
              label="Catatan (opsional)"
              value={adjustNote}
              onChange={(e) => setAdjustNote(e.target.value)}
              placeholder="Contoh: Selisih biaya admin / uang receh"
              inputProps={{ maxLength: 120 }}
            />

            {adjustError && <LippoAlert severity="error" title="Gagal" description={adjustError} />}
          </Stack>
        )}
      </LippoDialog>

      {/* Dialog Transfer Cepat */}
      <LippoDialog
        open={transferOpen}
        onClose={() => !transferring && setTransferOpen(false)}
        title="Transfer Antar Dompet"
        description="Pindahkan dana antar rekening/e-wallet/tunai tanpa memengaruhi total pemasukan atau pengeluaran."
        loading={transferring}
        actions={
          <>
            <Button variant="outlined" color="secondary" onClick={() => setTransferOpen(false)} disabled={transferring}>
              Batal
            </Button>
            <Button
              variant="contained"
              color="secondary"
              onClick={handleSaveTransfer}
              disabled={transferring}
              startIcon={transferring ? <CircularProgress size={14} color="inherit" /> : <IconTransfer size={15} />}
            >
              {transferring ? 'Menyimpan...' : 'Simpan Transfer'}
            </Button>
          </>
        }
      >
        <Stack spacing={2}>
          <FormRow cols={2}>
            <Field
              type="select"
              label="Dari Dompet"
              value={tfFrom}
              onChange={(e) => setTfFrom(e.target.value)}
              options={activeWallets.map((w) => ({ value: w.name, label: w.name }))}
            />
            <Field
              type="select"
              label="Ke Dompet"
              value={tfTo}
              onChange={(e) => setTfTo(e.target.value)}
              options={activeWallets.map((w) => ({ value: w.name, label: w.name }))}
            />
          </FormRow>
          <FormRow cols={2}>
            <Field
              label="Nominal Transfer"
              required
              prefix="Rp"
              value={tfAmount}
              onChange={(e) => setTfAmount(formatNumericInput(e.target.value))}
              inputProps={{ inputMode: 'numeric' }}
              placeholder="500.000"
            />
            <Field
              label="Tanggal"
              required
              inputType="date"
              value={tfDate}
              onChange={(e) => setTfDate(e.target.value)}
            />
          </FormRow>
          <FormRow cols={2}>
            <Field
              label="Tag / Event (opsional)"
              prefix="#"
              value={tfTag}
              onChange={(e) => setTfTag(e.target.value.replace(/^#+/, ''))}
              placeholder="Tabungan, TopUp..."
            />
            <Field
              label="Catatan (opsional)"
              value={tfNote}
              onChange={(e) => setTfNote(e.target.value)}
              placeholder="Tarik tunai ATM, Top-up GoPay"
              inputProps={{ maxLength: 140 }}
            />
          </FormRow>
          {tfError && <LippoAlert severity="error" title="Validasi" description={tfError} />}
        </Stack>
      </LippoDialog>

      <EditTransactionModal
        transaction={editingTx}
        onSave={handleSaveEditTx}
        onClose={() => setEditingTx(null)}
      />

      <LippoAlertDialog
        open={Boolean(deletingTx)}
        severity="error"
        destructive
        loading={deleting}
        title="Hapus Transaksi?"
        description={
          deletingTx
            ? `Transaksi "${deletingTx.note || deletingTx.category}" sebesar ${formatRupiah(deletingTx.amount)} akan dihapus permanen dan saldo dompet akan dihitung ulang.`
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
        onClose={() => setQuickMode(null)}
        onCreated={({ name }) => setSelectedWalletName(name)}
      />
    </>
  );
}
