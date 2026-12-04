'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import CircularProgress from '@mui/material/CircularProgress';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import {
  ArrowRight as IconArrowRight,
  ArrowsLeftRight as IconTransfer,
  Bank as IconBank,
  Handshake as IconDebt,
  PiggyBank as IconPiggy,
  Scales as IconNetWorth,
  SlidersHorizontal as IconAdjust,
  Wallet as IconWallet
} from '@phosphor-icons/react';

import PageHeader from 'ui-component/extended/PageHeader';
import { FormRow, FormSection, FormStack } from 'ui-component/extended/FormLayout';
import Field from 'ui-component/extended/Field';
import StatusPill from 'ui-component/extended/StatusPill';
import LippoDialog from 'ui-component/extended/LippoDialog';
import LippoAlert from 'ui-component/extended/LippoAlert';
import EmptyState from 'ui-component/extended/EmptyState';

import { useTracker } from 'contexts/TrackerContext';
import {
  TRANSFER_CATEGORY,
  WALLET_TYPES,
  WalletBalance,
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
  const { currentUser, activeWallets, walletBalances, feedTransactions, getTypeInfo, metrics, fetchDashboard, notify } = useTracker();

  const [selectedWalletName, setSelectedWalletName] = useState<string>('');

  // Modal Penyesuaian Saldo (Balance Reconciliation)
  const [adjustWallet, setAdjustWallet] = useState<WalletBalance | null>(null);
  const [adjustTargetInput, setAdjustTargetInput] = useState('');
  const [adjustIsNegative, setAdjustIsNegative] = useState(false);
  const [adjustNote, setAdjustNote] = useState('');
  const [adjusting, setAdjusting] = useState(false);
  const [adjustError, setAdjustError] = useState('');

  // Modal Transfer Cepat
  const [transferOpen, setTransferOpen] = useState(false);
  const [tfFrom, setTfFrom] = useState('');
  const [tfTo, setTfTo] = useState('');
  const [tfAmount, setTfAmount] = useState('');
  const [tfDate, setTfDate] = useState(() => getTodayDate());
  const [tfNote, setTfNote] = useState('');
  const [transferring, setTransferring] = useState(false);
  const [tfError, setTfError] = useState('');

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
      .slice(0, 25);
  }, [feedTransactions, effectiveSelectedWallet]);

  function openAdjustModal(wb: WalletBalance) {
    setAdjustWallet(wb);
    setAdjustIsNegative(wb.balance < 0);
    setAdjustTargetInput(formatNumericInput(Math.abs(wb.balance)));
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
    setTfNote('');
    setTfError('');
    setTransferOpen(true);
  }

  const parsedAdjustTarget = (adjustIsNegative ? -1 : 1) * parseNumericInput(adjustTargetInput);
  const adjustDiff = adjustWallet ? parsedAdjustTarget - adjustWallet.balance : 0;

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

  return (
    <>
      <PageHeader
        title="Saldo & Dompet"
        description="Pantau kekayaan bersih (Net Worth), saldo aktual tiap dompet, penyesuaian saldo, dan transfer antar dompet"
        actions={
          <>
            {currentUser?.isAdmin && (
              <Button component={Link} href="/master-data" size="small" variant="outlined" color="secondary">
                Kelola Dompet
              </Button>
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
          </>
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
          subtitle="Klik kartu dompet untuk melihat riwayat mutasinya, atau gunakan 'Sesuaikan Saldo' agar saldo 100% cocok dengan rekening/uang fisik Anda."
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
              description="Admin dapat menambahkan dompet melalui menu Master Data."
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
                const typeLabel = WALLET_TYPES.find((t) => t.value === wb.type)?.label || 'Lainnya';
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
                      <Stack direction="row" spacing={1.25} alignItems="center">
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
                        <Box>
                          <Typography sx={{ fontSize: '0.9375rem', fontWeight: 700, color: 'var(--color-text-primary)' }}>
                            {wb.wallet}
                          </Typography>
                          <Typography sx={{ fontSize: '0.75rem', color: 'var(--color-text-secondary)' }}>
                            {typeLabel} • Saldo Awal: {formatRupiah(wb.initialBalance)}
                          </Typography>
                        </Box>
                      </Stack>
                      <StatusPill
                        label={wb.balance < 0 ? 'Minus' : 'Aktif'}
                        type={wb.balance < 0 ? 'error' : 'success'}
                        size="small"
                      />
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

        {/* Riwayat Mutasi Terakhir Dompet Terpilih */}
        {effectiveSelectedWallet && (
          <FormSection
            title={`Mutasi Terakhir: ${effectiveSelectedWallet}`}
            subtitle="Menampilkan hingga 25 mutasi terbaru (pemasukan, pengeluaran, penyesuaian, dan transfer) pada dompet ini"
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
                      <Box sx={{ minWidth: 0 }}>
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
                          {formatDateDisplay(tx.date)} • {tx.category}
                          {tx.subCategory ? ` › ${tx.subCategory}` : ''} • {tx.createdBy || tx.role}
                        </Typography>
                      </Box>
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
                    </Box>
                  );
                })}
              </Box>
            )}
          </FormSection>
        )}
      </FormStack>

      {/* Dialog Penyesuaian Saldo */}
      <LippoDialog
        open={Boolean(adjustWallet)}
        onClose={() => !adjusting && setAdjustWallet(null)}
        title={adjustWallet ? `Sesuaikan Saldo: ${adjustWallet.wallet}` : 'Sesuaikan Saldo'}
        description="Masukkan saldo riil di rekening/dompet saat ini. Sistem akan otomatis membuat transaksi Penyesuaian Saldo untuk selisihnya."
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
          <Field
            label="Catatan (opsional)"
            value={tfNote}
            onChange={(e) => setTfNote(e.target.value)}
            placeholder="Contoh: Tarik tunai ATM, Top-up GoPay"
            inputProps={{ maxLength: 140 }}
          />
          {tfError && <LippoAlert severity="error" title="Validasi" description={tfError} />}
        </Stack>
      </LippoDialog>
    </>
  );
}
