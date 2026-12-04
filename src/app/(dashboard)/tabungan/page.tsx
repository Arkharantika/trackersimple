'use client';

import React, { useMemo, useState } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Checkbox from '@mui/material/Checkbox';
import Chip from '@mui/material/Chip';
import CircularProgress from '@mui/material/CircularProgress';
import FormControlLabel from '@mui/material/FormControlLabel';
import IconButton from '@mui/material/IconButton';
import Stack from '@mui/material/Stack';
import Tooltip from '@mui/material/Tooltip';
import Typography from '@mui/material/Typography';
import {
  ArrowDownLeft as IconDeposit,
  ArrowUpRight as IconWithdraw,
  ClockCounterClockwise as IconHistory,
  PencilSimple as IconPencil,
  PiggyBank as IconPiggy,
  Plus as IconPlus,
  Trash as IconTrash
} from '@phosphor-icons/react';

import PageHeader from 'ui-component/extended/PageHeader';
import { FormRow, FormSection, FormStack } from 'ui-component/extended/FormLayout';
import Field from 'ui-component/extended/Field';
import StatusPill from 'ui-component/extended/StatusPill';
import EmptyState from 'ui-component/extended/EmptyState';
import LippoDialog from 'ui-component/extended/LippoDialog';
import LippoAlertDialog from 'ui-component/extended/LippoAlertDialog';
import LippoAlert from 'ui-component/extended/LippoAlert';
import { LippoLinearProgress } from 'ui-component/extended/LippoProgress';

import { useTracker } from 'contexts/TrackerContext';
import {
  CAT_COLORS,
  SAVING_CATEGORIES,
  SavingsGoal,
  diffDaysFromToday,
  formatCompactRupiah,
  formatDateDisplay,
  formatNumericInput,
  formatRupiah,
  getTodayDate,
  parseNumericInput
} from 'lib/constants';

const SAVING_PRESETS = [50000, 100000, 250000, 500000, 1000000];

function getMonthlyNeeded(goal: SavingsGoal): { monthly: number; monthsLeft: number } | null {
  const remain = Math.max(0, goal.targetAmount - goal.currentAmount);
  if (remain <= 0 || !goal.deadline) return null;
  const daysLeft = diffDaysFromToday(goal.deadline);
  if (daysLeft === null || daysLeft <= 0) return null;
  const monthsLeft = Math.max(1, Math.ceil(daysLeft / 30));
  return { monthly: Math.ceil(remain / monthsLeft), monthsLeft };
}

export default function TabunganPage() {
  const { activeWallets, goals, wallet: defaultWallet, metrics, fetchDashboard, notify } = useTracker();

  // Modal Buat / Edit Kantong Saving
  const [goalModalOpen, setGoalModalOpen] = useState(false);
  const [editingGoal, setEditingGoal] = useState<SavingsGoal | null>(null);
  const [gTitle, setGTitle] = useState('');
  const [gCategory, setGCategory] = useState(SAVING_CATEGORIES[0]);
  const [gColor, setGColor] = useState('#2E7D5B');
  const [gTarget, setGTarget] = useState('');
  const [gCurrent, setGCurrent] = useState('');
  const [gDeadline, setGDeadline] = useState('');
  const [gNote, setGNote] = useState('');
  const [savingGoal, setSavingGoal] = useState(false);
  const [goalError, setGoalError] = useState('');

  // Modal Setor / Tarik Saving
  const [txGoal, setTxGoal] = useState<SavingsGoal | null>(null);
  const [txAction, setTxAction] = useState<'deposit' | 'withdraw'>('deposit');
  const [txAmount, setTxAmount] = useState('');
  const [txWallet, setTxWallet] = useState('');
  const [txDate, setTxDate] = useState(() => getTodayDate());
  const [txNote, setTxNote] = useState('');
  const [recordTransaction, setRecordTransaction] = useState(true);
  const [submittingTx, setSubmittingTx] = useState(false);
  const [txError, setTxError] = useState('');

  // Modal Riwayat Mutasi Saving
  const [historyGoal, setHistoryGoal] = useState<SavingsGoal | null>(null);

  // Konfirmasi Hapus
  const [deleteTarget, setDeleteTarget] = useState<SavingsGoal | null>(null);
  const [deleting, setDeleting] = useState(false);

  const overallPct = useMemo(() => {
    if (metrics.totalSavingTarget <= 0) return 0;
    return Math.min(100, Math.round((metrics.totalSavingBalance / metrics.totalSavingTarget) * 100));
  }, [metrics.totalSavingBalance, metrics.totalSavingTarget]);

  const totalMonthlyRecommendation = useMemo(() => {
    return goals.reduce((acc, g) => {
      const calc = getMonthlyNeeded(g);
      return acc + (calc ? calc.monthly : 0);
    }, 0);
  }, [goals]);

  function openCreateModal() {
    setEditingGoal(null);
    setGTitle('');
    setGCategory(SAVING_CATEGORIES[0]);
    setGColor('#2E7D5B');
    setGTarget('');
    setGCurrent('');
    setGDeadline('');
    setGNote('');
    setGoalError('');
    setGoalModalOpen(true);
  }

  function openEditModal(goal: SavingsGoal) {
    setEditingGoal(goal);
    setGTitle(goal.title);
    setGCategory(goal.category || SAVING_CATEGORIES[0]);
    setGColor(goal.color || '#2E7D5B');
    setGTarget(formatNumericInput(goal.targetAmount));
    setGCurrent(formatNumericInput(goal.currentAmount));
    setGDeadline(goal.deadline || '');
    setGNote(goal.note || '');
    setGoalError('');
    setGoalModalOpen(true);
  }

  function openTxModal(goal: SavingsGoal, action: 'deposit' | 'withdraw') {
    setTxGoal(goal);
    setTxAction(action);
    setTxAmount('');
    setTxWallet(defaultWallet || activeWallets[0]?.name || '');
    setTxDate(getTodayDate());
    setTxNote('');
    setRecordTransaction(true);
    setTxError('');
  }

  async function handleSaveGoal() {
    if (savingGoal) return;
    const targetAmount = parseNumericInput(gTarget);
    const currentAmount = parseNumericInput(gCurrent);
    if (!gTitle.trim()) {
      setGoalError('Nama kantong tabungan wajib diisi.');
      return;
    }
    if (targetAmount <= 0) {
      setGoalError('Target nominal harus lebih dari Rp 0.');
      return;
    }

    setSavingGoal(true);
    setGoalError('');
    try {
      if (editingGoal) {
        const res = await fetch(`/api/goals/${editingGoal.id}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            title: gTitle.trim(),
            category: gCategory,
            color: gColor,
            targetAmount,
            currentAmount,
            deadline: gDeadline,
            note: gNote.trim()
          })
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Gagal memperbarui kantong tabungan.');
        notify(`Kantong "${gTitle.trim()}" diperbarui.`, 'success', 'Saving Diperbarui');
      } else {
        const res = await fetch('/api/goals', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            title: gTitle.trim(),
            category: gCategory,
            color: gColor,
            targetAmount,
            currentAmount,
            deadline: gDeadline,
            note: gNote.trim()
          })
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Gagal membuat kantong tabungan.');
        notify(`Kantong saving "${gTitle.trim()}" ditambahkan.`, 'success', 'Kantong Baru');
      }
      setGoalModalOpen(false);
      await fetchDashboard({}, true);
    } catch (err: any) {
      setGoalError(err?.message || 'Gagal menyimpan kantong tabungan.');
    } finally {
      setSavingGoal(false);
    }
  }

  async function handleSubmitTx() {
    if (!txGoal || submittingTx) return;
    const amount = parseNumericInput(txAmount);
    if (amount <= 0) {
      setTxError('Nominal harus lebih dari Rp 0.');
      return;
    }
    if (txAction === 'withdraw' && amount > txGoal.currentAmount) {
      setTxError(`Nominal tarik melebihi saldo kantong (${formatRupiah(txGoal.currentAmount)}).`);
      return;
    }

    setSubmittingTx(true);
    setTxError('');
    try {
      const payload =
        txAction === 'deposit'
          ? { addAmount: amount, wallet: txWallet, date: txDate, note: txNote.trim(), recordTransaction }
          : { withdrawAmount: amount, wallet: txWallet, date: txDate, note: txNote.trim(), recordTransaction };

      const res = await fetch(`/api/goals/${txGoal.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal memproses transaksi saving.');

      const label = txGoal.title;
      setTxGoal(null);
      await fetchDashboard({}, true);
      notify(
        txAction === 'deposit'
          ? `Setoran ${formatRupiah(amount)} berhasil masuk ke "${label}".`
          : `Penarikan ${formatRupiah(amount)} dari "${label}" berhasil dicatat.`,
        'success',
        txAction === 'deposit' ? 'Setor Saving Berhasil' : 'Tarik Saving Berhasil'
      );
    } catch (err: any) {
      setTxError(err?.message || 'Gagal memproses mutasi tabungan.');
    } finally {
      setSubmittingTx(false);
    }
  }

  async function confirmDeleteGoal() {
    if (!deleteTarget || deleting) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/goals/${deleteTarget.id}`, { method: 'DELETE' });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Gagal menghapus kantong tabungan.');
      setDeleteTarget(null);
      await fetchDashboard({}, true);
      notify('Kantong tabungan berhasil dihapus.', 'success', 'Dihapus');
    } catch (err: any) {
      notify(err?.message || 'Gagal menghapus kantong tabungan.', 'error');
    } finally {
      setDeleting(false);
    }
  }

  return (
    <>
      <PageHeader
        title="Saving & Tabungan"
        description="Kelola kantong tabungan keluarga (Dana Darurat, Liburan, Pendidikan), setor & tarik dana, serta kalkulasi nabung per bulan"
        actions={
          <Button
            size="small"
            variant="contained"
            color="secondary"
            startIcon={<IconPlus size={15} />}
            onClick={openCreateModal}
          >
            Buat Kantong Saving
          </Button>
        }
      />

      <FormStack>
        {/* KPI Ringkasan Saving */}
        <Box
          sx={{
            display: 'grid',
            gap: '16px',
            gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, minmax(0, 1fr))', xl: 'repeat(4, minmax(0, 1fr))' }
          }}
        >
          <Box sx={{ p: 2.25, borderRadius: '10px', bgcolor: 'var(--lippo-stat-forest, var(--color-additional-forest-solid))', color: '#FFFFFF' }}>
            <Typography sx={{ fontSize: '0.8125rem', color: 'rgba(255,255,255,0.82)' }}>Total Dana Saving</Typography>
            <Typography sx={{ fontSize: '1.375rem', fontWeight: 700, fontVariantNumeric: 'tabular-nums', mt: 0.5 }}>
              {formatRupiah(metrics.totalSavingBalance)}
            </Typography>
            <Typography sx={{ fontSize: '0.75rem', color: 'rgba(255,255,255,0.78)', mt: 0.25 }}>
              {goals.length} kantong tabungan aktif
            </Typography>
          </Box>

          <Box sx={{ p: 2.25, borderRadius: '10px', bgcolor: 'var(--lippo-stat-ocean, var(--color-additional-ocean-solid))', color: '#FFFFFF' }}>
            <Typography sx={{ fontSize: '0.8125rem', color: 'rgba(255,255,255,0.82)' }}>Total Target Saving</Typography>
            <Typography sx={{ fontSize: '1.375rem', fontWeight: 700, fontVariantNumeric: 'tabular-nums', mt: 0.5 }}>
              {formatRupiah(metrics.totalSavingTarget)}
            </Typography>
            <Typography sx={{ fontSize: '0.75rem', color: 'rgba(255,255,255,0.78)', mt: 0.25 }}>
              Kurang {formatRupiah(Math.max(0, metrics.totalSavingTarget - metrics.totalSavingBalance))}
            </Typography>
          </Box>

          <Box sx={{ p: 2.25, borderRadius: '10px', bgcolor: 'var(--lippo-stat-mahogany, var(--color-mahogany-700))', color: '#FFFFFF' }}>
            <Typography sx={{ fontSize: '0.8125rem', color: 'rgba(255,255,255,0.82)' }}>Progres Keseluruhan</Typography>
            <Typography sx={{ fontSize: '1.375rem', fontWeight: 700, fontVariantNumeric: 'tabular-nums', mt: 0.5 }}>
              {overallPct}%
            </Typography>
            <Typography sx={{ fontSize: '0.75rem', color: 'rgba(255,255,255,0.78)', mt: 0.25 }}>
              {goals.filter((g) => g.targetAmount > 0 && g.currentAmount >= g.targetAmount).length} kantong sudah tercapai
            </Typography>
          </Box>

          <Box sx={{ p: 2.25, borderRadius: '10px', bgcolor: 'var(--lippo-status-additional-bg, var(--color-brass-700))', color: '#FFFFFF' }}>
            <Typography sx={{ fontSize: '0.8125rem', color: 'rgba(255,255,255,0.82)' }}>Rekomendasi Nabung / Bln</Typography>
            <Typography sx={{ fontSize: '1.375rem', fontWeight: 700, fontVariantNumeric: 'tabular-nums', mt: 0.5 }}>
              {totalMonthlyRecommendation > 0 ? formatRupiah(totalMonthlyRecommendation) : 'Fleksibel'}
            </Typography>
            <Typography sx={{ fontSize: '0.75rem', color: 'rgba(255,255,255,0.78)', mt: 0.25 }}>
              Untuk target yang memiliki tenggat
            </Typography>
          </Box>
        </Box>

        {/* Daftar Kantong Saving */}
        <FormSection
          title="Kantong Tabungan Keluarga"
          subtitle="Setiap kantong memiliki riwayat setor & tarik sendiri serta otomatis menghitung kebutuhan menabung per bulan."
        >
          {goals.length === 0 ? (
            <EmptyState
              headingLevel="h3"
              illustration={
                <Box sx={{ width: 60, height: 60, borderRadius: '50%', bgcolor: 'var(--color-black-300)', color: 'var(--color-text-secondary)', display: 'grid', placeItems: 'center' }}>
                  <IconPiggy size={30} />
                </Box>
              }
              title="Belum ada kantong saving"
              description="Mulai dengan membuat kantong Dana Darurat, Pendidikan, atau Liburan Keluarga."
              action={
                <Button variant="contained" color="secondary" startIcon={<IconPlus size={15} />} onClick={openCreateModal}>
                  Buat Kantong Pertama
                </Button>
              }
            />
          ) : (
            <Box
              sx={{
                display: 'grid',
                gap: 2,
                gridTemplateColumns: { xs: '1fr', md: 'repeat(2, minmax(0, 1fr))' }
              }}
            >
              {goals.map((goal) => {
                const pct =
                  goal.targetAmount > 0 ? Math.min(100, Math.round((goal.currentAmount / goal.targetAmount) * 100)) : 0;
                const remain = Math.max(0, goal.targetAmount - goal.currentAmount);
                const monthlyCalc = getMonthlyNeeded(goal);

                return (
                  <Box
                    key={goal.id}
                    sx={{
                      p: 2.25,
                      borderRadius: '10px',
                      border: '1px solid var(--color-black-400)',
                      bgcolor: 'var(--color-background-primary)',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 1.5
                    }}
                  >
                    <Stack direction="row" justifyContent="space-between" alignItems="flex-start" gap={1}>
                      <Stack direction="row" spacing={1.25} alignItems="center" sx={{ minWidth: 0 }}>
                        <Box
                          sx={{
                            width: 38,
                            height: 38,
                            borderRadius: '10px',
                            bgcolor: goal.color || '#2E7D5B',
                            color: '#FFFFFF',
                            display: 'grid',
                            placeItems: 'center',
                            flexShrink: 0
                          }}
                        >
                          <IconPiggy size={20} />
                        </Box>
                        <Box sx={{ minWidth: 0 }}>
                          <Typography noWrap sx={{ fontSize: '0.9375rem', fontWeight: 700, color: 'var(--color-text-primary)' }}>
                            {goal.title}
                          </Typography>
                          <Typography sx={{ fontSize: '0.75rem', color: 'var(--color-text-secondary)' }}>
                            {goal.category} {goal.deadline ? `• Tenggat ${formatDateDisplay(goal.deadline)}` : '• Tanpa tenggat'}
                          </Typography>
                        </Box>
                      </Stack>
                      <StatusPill
                        label={pct >= 100 ? 'Tercapai' : `${pct}%`}
                        type={pct >= 100 ? 'success' : 'additional'}
                        size="small"
                      />
                    </Stack>

                    <Stack direction="row" justifyContent="space-between" alignItems="baseline" flexWrap="wrap" gap={1}>
                      <Typography sx={{ fontSize: '1.125rem', fontWeight: 700, fontVariantNumeric: 'tabular-nums', color: 'var(--color-text-primary)' }}>
                        {formatRupiah(goal.currentAmount)}{' '}
                        <Box component="span" sx={{ fontSize: '0.8125rem', fontWeight: 500, color: 'var(--color-text-secondary)' }}>
                          / {formatRupiah(goal.targetAmount)}
                        </Box>
                      </Typography>
                      <Typography sx={{ fontSize: '0.75rem', color: 'var(--color-text-secondary)' }}>
                        {remain > 0 ? `Kurang ${formatRupiah(remain)}` : 'Target terpenuhi!'}
                      </Typography>
                    </Stack>

                    <LippoLinearProgress label={`Progres ${goal.title}`} value={pct} minimal />

                    {monthlyCalc && (
                      <Box
                        sx={{
                          px: 1.5,
                          py: 0.75,
                          borderRadius: '6px',
                          bgcolor: 'var(--color-black-200)',
                          fontSize: '0.75rem',
                          color: 'var(--color-text-secondary)'
                        }}
                      >
                        Rekomendasi: nabung <strong style={{ color: 'var(--color-text-primary)' }}>{formatRupiah(monthlyCalc.monthly)}/bulan</strong> ({monthlyCalc.monthsLeft} bulan tersisa)
                      </Box>
                    )}

                    {goal.note && (
                      <Typography sx={{ fontSize: '0.75rem', color: 'var(--color-text-secondary)' }}>
                        Catatan: {goal.note}
                      </Typography>
                    )}

                    <Stack
                      direction="row"
                      justifyContent="space-between"
                      alignItems="center"
                      flexWrap="wrap"
                      gap={1}
                      sx={{ pt: 1, borderTop: '1px solid var(--color-black-400)' }}
                    >
                      <Stack direction="row" spacing={0.75}>
                        <Button
                          size="small"
                          variant="contained"
                          color="secondary"
                          startIcon={<IconDeposit size={14} />}
                          onClick={() => openTxModal(goal, 'deposit')}
                          sx={{ minHeight: 32 }}
                        >
                          Setor
                        </Button>
                        <Button
                          size="small"
                          variant="outlined"
                          color="inherit"
                          startIcon={<IconWithdraw size={14} />}
                          onClick={() => openTxModal(goal, 'withdraw')}
                          disabled={goal.currentAmount <= 0}
                          sx={{ minHeight: 32 }}
                        >
                          Tarik
                        </Button>
                      </Stack>

                      <Stack direction="row" spacing={0.25}>
                        <Tooltip title={`Riwayat mutasi (${goal.history.length})`}>
                          <IconButton size="small" onClick={() => setHistoryGoal(goal)} sx={{ color: 'var(--color-text-secondary)' }}>
                            <IconHistory size={16} />
                          </IconButton>
                        </Tooltip>
                        <Tooltip title="Edit kantong saving">
                          <IconButton size="small" onClick={() => openEditModal(goal)} sx={{ color: 'var(--color-text-secondary)' }}>
                            <IconPencil size={15} />
                          </IconButton>
                        </Tooltip>
                        <Tooltip title="Hapus kantong saving">
                          <IconButton size="small" onClick={() => setDeleteTarget(goal)} sx={{ color: 'var(--color-accent-coral-solid)' }}>
                            <IconTrash size={15} />
                          </IconButton>
                        </Tooltip>
                      </Stack>
                    </Stack>
                  </Box>
                );
              })}
            </Box>
          )}
        </FormSection>
      </FormStack>

      {/* Dialog Buat / Edit Kantong Saving */}
      <LippoDialog
        open={goalModalOpen}
        onClose={() => !savingGoal && setGoalModalOpen(false)}
        title={editingGoal ? `Edit Saving: ${editingGoal.title}` : 'Buat Kantong Saving Baru'}
        description="Pisahkan tabungan ke dalam kantong tujuan agar lebih terarah dan mudah dipantau bersama."
        loading={savingGoal}
        actions={
          <>
            <Button variant="outlined" color="secondary" onClick={() => setGoalModalOpen(false)} disabled={savingGoal}>
              Batal
            </Button>
            <Button
              variant="contained"
              color="secondary"
              onClick={handleSaveGoal}
              disabled={savingGoal}
              startIcon={savingGoal ? <CircularProgress size={14} color="inherit" /> : undefined}
            >
              {savingGoal ? 'Menyimpan...' : 'Simpan Kantong'}
            </Button>
          </>
        }
      >
        <Stack spacing={2}>
          <FormRow cols={2}>
            <Field
              label="Nama Kantong"
              required
              placeholder="Dana Darurat, Liburan Bali..."
              value={gTitle}
              onChange={(e) => setGTitle(e.target.value)}
            />
            <Field
              label="Kategori Saving (bisa ketik custom)"
              placeholder="Contoh: Tabungan Nikah, Dana Darurat..."
              value={gCategory}
              onChange={(e) => setGCategory(e.target.value)}
              inputProps={{ maxLength: 50 }}
            />
          </FormRow>
          <Stack direction="row" flexWrap="wrap" gap={0.625}>
            {Array.from(new Set([...SAVING_CATEGORIES, ...goals.map((g) => g.category).filter(Boolean)])).map((cat) => {
              const active = gCategory.trim().toLowerCase() === cat.toLowerCase();
              return (
                <Chip
                  key={cat}
                  size="small"
                  clickable
                  label={cat}
                  onClick={() => setGCategory(cat)}
                  sx={{
                    height: 24,
                    fontSize: '0.72rem',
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
          <FormRow cols={2}>
            <Field
              label="Target Nominal"
              required
              prefix="Rp"
              placeholder="10.000.000"
              value={gTarget}
              onChange={(e) => setGTarget(formatNumericInput(e.target.value))}
              inputProps={{ inputMode: 'numeric' }}
            />
            <Field
              label="Saldo Awal Terkumpul"
              prefix="Rp"
              placeholder="0"
              value={gCurrent}
              onChange={(e) => setGCurrent(formatNumericInput(e.target.value))}
              inputProps={{ inputMode: 'numeric' }}
            />
          </FormRow>
          <FormRow cols={2}>
            <Field
              label="Tenggat (opsional)"
              inputType="date"
              value={gDeadline}
              onChange={(e) => setGDeadline(e.target.value)}
            />
            <Field
              label="Catatan (opsional)"
              placeholder="Target 6x pengeluaran bulanan"
              value={gNote}
              onChange={(e) => setGNote(e.target.value)}
              inputProps={{ maxLength: 120 }}
            />
          </FormRow>
          <Box>
            <Typography sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'var(--color-text-primary)', mb: 0.75 }}>
              Warna Kantong
            </Typography>
            <Stack direction="row" flexWrap="wrap" gap={1}>
              {CAT_COLORS.map((hex) => {
                const selected = gColor.toLowerCase() === hex.toLowerCase();
                return (
                  <Box
                    key={hex}
                    component="button"
                    type="button"
                    onClick={() => setGColor(hex)}
                    sx={{
                      width: 28,
                      height: 28,
                      borderRadius: '50%',
                      bgcolor: hex,
                      border: selected ? '3px solid var(--color-text-primary)' : '2px solid transparent',
                      cursor: 'pointer'
                    }}
                  />
                );
              })}
            </Stack>
          </Box>
          {goalError && <LippoAlert severity="error" title="Validasi" description={goalError} />}
        </Stack>
      </LippoDialog>

      {/* Dialog Setor / Tarik Tabungan */}
      <LippoDialog
        open={Boolean(txGoal)}
        onClose={() => !submittingTx && setTxGoal(null)}
        title={txAction === 'deposit' ? `Setor ke ${txGoal?.title || ''}` : `Tarik dari ${txGoal?.title || ''}`}
        description={
          txAction === 'deposit'
            ? 'Tambahkan saldo ke kantong saving ini. Anda juga bisa otomatis mencatatnya sebagai mutasi keluar dompet.'
            : 'Tarik dana dari kantong saving ke dompet Anda (mis. saat dipakai untuk keperluan darurat/tujuan tercapai).'
        }
        loading={submittingTx}
        actions={
          <>
            <Button variant="outlined" color="secondary" onClick={() => setTxGoal(null)} disabled={submittingTx}>
              Batal
            </Button>
            <Button
              variant="contained"
              color="secondary"
              onClick={handleSubmitTx}
              disabled={submittingTx}
              startIcon={submittingTx ? <CircularProgress size={14} color="inherit" /> : undefined}
            >
              {submittingTx ? 'Memproses...' : txAction === 'deposit' ? 'Simpan Setoran' : 'Tarik Dana'}
            </Button>
          </>
        }
      >
        {txGoal && (
          <Stack spacing={2}>
            <Box sx={{ p: 1.5, borderRadius: '8px', bgcolor: 'var(--color-black-200)', border: '1px solid var(--color-black-400)' }}>
              <Stack direction="row" justifyContent="space-between" sx={{ mb: 0.5 }}>
                <Typography sx={{ fontSize: '0.75rem', color: 'var(--color-text-secondary)' }}>Saldo Kantong Saat Ini</Typography>
                <Typography sx={{ fontSize: '0.875rem', fontWeight: 700 }}>{formatRupiah(txGoal.currentAmount)}</Typography>
              </Stack>
              <Stack direction="row" justifyContent="space-between">
                <Typography sx={{ fontSize: '0.75rem', color: 'var(--color-text-secondary)' }}>Target</Typography>
                <Typography sx={{ fontSize: '0.875rem', fontWeight: 600 }}>{formatRupiah(txGoal.targetAmount)}</Typography>
              </Stack>
            </Box>

            <Box>
              <Field
                label={txAction === 'deposit' ? 'Nominal Setoran' : 'Nominal Penarikan'}
                required
                prefix="Rp"
                placeholder="250.000"
                value={txAmount}
                onChange={(e) => setTxAmount(formatNumericInput(e.target.value))}
                inputProps={{ inputMode: 'numeric' }}
              />
              <Stack direction="row" flexWrap="wrap" gap={0.75} sx={{ mt: 1 }}>
                {SAVING_PRESETS.map((val) => (
                  <Chip
                    key={val}
                    size="small"
                    label={`+${formatCompactRupiah(val)}`}
                    clickable
                    onClick={() => setTxAmount(formatNumericInput(parseNumericInput(txAmount) + val))}
                    sx={{ bgcolor: 'var(--color-black-300)', color: 'var(--color-text-primary)', fontWeight: 500 }}
                  />
                ))}
                {txAction === 'withdraw' && txGoal.currentAmount > 0 && (
                  <Chip
                    size="small"
                    label="Tarik Semua"
                    clickable
                    onClick={() => setTxAmount(formatNumericInput(txGoal.currentAmount))}
                    sx={{ bgcolor: 'var(--color-mahogany-200)', color: 'var(--color-mahogany-700)', fontWeight: 600 }}
                  />
                )}
              </Stack>
            </Box>

            <FormRow cols={2}>
              <Field
                type="select"
                size="small"
                label={txAction === 'deposit' ? 'Sumber Dompet' : 'Masuk ke Dompet'}
                value={txWallet}
                onChange={(e) => setTxWallet(e.target.value)}
                options={activeWallets.map((w) => ({ value: w.name, label: w.name }))}
              />
              <Field
                size="small"
                label="Tanggal"
                inputType="date"
                value={txDate}
                onChange={(e) => setTxDate(e.target.value)}
              />
            </FormRow>

            <Field
              size="small"
              label="Catatan (opsional)"
              placeholder={txAction === 'deposit' ? 'Sisihan gaji bulan ini' : 'Dipakai untuk bayar tiket'}
              value={txNote}
              onChange={(e) => setTxNote(e.target.value)}
              inputProps={{ maxLength: 100 }}
            />

            <FormControlLabel
              control={<Checkbox checked={recordTransaction} onChange={(e) => setRecordTransaction(e.target.checked)} />}
              label={
                txAction === 'deposit'
                  ? `Potong saldo dompet ${txWallet || ''} (catat ke Riwayat Transaksi)`
                  : `Tambahkan ke saldo dompet ${txWallet || ''} (catat ke Riwayat Transaksi)`
              }
            />

            {txError && <LippoAlert severity="error" title="Validasi" description={txError} />}
          </Stack>
        )}
      </LippoDialog>

      {/* Dialog Riwayat Mutasi Saving */}
      <LippoDialog
        open={Boolean(historyGoal)}
        onClose={() => setHistoryGoal(null)}
        title={historyGoal ? `Riwayat Saving: ${historyGoal.title}` : 'Riwayat Saving'}
        description="Catatan seluruh setoran dan penarikan pada kantong tabungan ini."
        actions={
          <Button variant="contained" color="secondary" onClick={() => setHistoryGoal(null)}>
            Tutup
          </Button>
        }
      >
        {historyGoal && historyGoal.history.length === 0 ? (
          <Typography sx={{ fontSize: '0.875rem', color: 'var(--color-text-secondary)', py: 2, textAlign: 'center' }}>
            Belum ada riwayat setoran atau penarikan pada kantong ini.
          </Typography>
        ) : (
          <Stack spacing={1}>
            {(historyGoal?.history || []).map((h) => (
              <Box
                key={h.id}
                sx={{
                  p: 1.5,
                  borderRadius: '8px',
                  border: '1px solid var(--color-black-400)',
                  bgcolor: 'var(--color-black-200)',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: 1
                }}
              >
                <Box>
                  <Typography sx={{ fontSize: '0.8125rem', fontWeight: 600, color: 'var(--color-text-primary)' }}>
                    {h.action === 'deposit' ? 'Setor Tabungan' : 'Tarik Tabungan'} {h.note ? `— ${h.note}` : ''}
                  </Typography>
                  <Typography sx={{ fontSize: '0.75rem', color: 'var(--color-text-secondary)' }}>
                    {formatDateDisplay(h.date)} • {h.wallet || '-'} • {h.recordedBy || '-'}
                  </Typography>
                </Box>
                <Typography
                  sx={{
                    fontSize: '0.875rem',
                    fontWeight: 700,
                    color: h.action === 'deposit' ? 'var(--color-status-success-text)' : 'var(--color-status-error-text)',
                    whiteSpace: 'nowrap'
                  }}
                >
                  {h.action === 'deposit' ? '+' : '-'} {formatRupiah(h.amount)}
                </Typography>
              </Box>
            ))}
          </Stack>
        )}
      </LippoDialog>

      {/* Konfirmasi Hapus Kantong */}
      <LippoAlertDialog
        open={Boolean(deleteTarget)}
        severity="error"
        destructive
        loading={deleting}
        title="Hapus Kantong Saving?"
        description={
          deleteTarget
            ? `Kantong "${deleteTarget.title}" (${formatRupiah(deleteTarget.currentAmount)} / ${formatRupiah(deleteTarget.targetAmount)}) akan dihapus dari daftar tabungan.`
            : ''
        }
        cancelLabel="Batal"
        confirmLabel={deleting ? 'Menghapus...' : 'Ya, Hapus'}
        onCancel={() => !deleting && setDeleteTarget(null)}
        onConfirm={confirmDeleteGoal}
      />
    </>
  );
}
