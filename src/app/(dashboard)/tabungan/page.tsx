'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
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
  Check as IconCheck,
  ClockCounterClockwise as IconHistory,
  PencilSimple as IconPencil,
  PiggyBank as IconPiggy,
  Plus as IconPlus,
  Sliders as IconSliders,
  Trash as IconTrash,
  X as IconClose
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
import ColorPickerField from 'components/paradisa/ColorPickerField';
import ActorSelectorField, { buildActorValue, parseActorValue } from 'components/paradisa/ActorSelectorField';
import QuickMasterModal, { InlineCustomizeButton, QuickMasterMode } from 'components/paradisa/QuickMasterModal';

import { useTracker } from 'contexts/TrackerContext';
import {
  GoalHistoryItem,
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

function getMonthlyNeeded(goal: SavingsGoal): { monthly: number; monthsLeft: number } | null {
  const remain = Math.max(0, goal.targetAmount - goal.currentAmount);
  if (remain <= 0 || !goal.deadline) return null;
  const daysLeft = diffDaysFromToday(goal.deadline);
  if (daysLeft === null || daysLeft <= 0) return null;
  const monthsLeft = Math.max(1, Math.ceil(daysLeft / 30));
  return { monthly: Math.ceil(remain / monthsLeft), monthsLeft };
}

export default function TabunganPage() {
  const {
    currentUser,
    users,
    activeTransactionTypes,
    getCategoriesForType,
    getSubCategoriesFor,
    activeWallets,
    savingCategories,
    presets,
    goals,
    wallet: defaultWallet,
    metrics,
    fetchDashboard,
    notify
  } = useTracker();

  const isAdmin = Boolean(currentUser?.isAdmin);

  // Quick Master Modal
  const [quickMode, setQuickMode] = useState<QuickMasterMode | null>(null);
  const [quickCallback, setQuickCallback] = useState<((created: { key: string; name: string }) => void) | null>(null);

  // Modal Buat / Edit Kantong Saving
  const [goalModalOpen, setGoalModalOpen] = useState(false);
  const [editingGoal, setEditingGoal] = useState<SavingsGoal | null>(null);
  const [gTitle, setGTitle] = useState('');
  const [gCategory, setGCategory] = useState('');
  const [gActor, setGActor] = useState('');
  const [gColor, setGColor] = useState('#2E7D5B');
  const [gTarget, setGTarget] = useState('');
  const [gCurrent, setGCurrent] = useState('');
  const [gDeadline, setGDeadline] = useState('');
  const [gNote, setGNote] = useState('');
  const [savingGoal, setSavingGoal] = useState(false);
  const [goalError, setGoalError] = useState('');

  // Modal Setor / Tarik Saving (dengan kustom Jenis/Kategori/Sub-Kategori/Tag)
  const [txGoal, setTxGoal] = useState<SavingsGoal | null>(null);
  const [txAction, setTxAction] = useState<'deposit' | 'withdraw'>('deposit');
  const [txAmount, setTxAmount] = useState('');
  const [txWallet, setTxWallet] = useState('');
  const [txDate, setTxDate] = useState(() => getTodayDate());
  const [txNote, setTxNote] = useState('');
  const [recordTransaction, setRecordTransaction] = useState(true);
  const [syncTxType, setSyncTxType] = useState('savings');
  const [syncTxCategory, setSyncTxCategory] = useState('');
  const [syncTxSubCategory, setSyncTxSubCategory] = useState('');
  const [syncTxTag, setSyncTxTag] = useState('Saving');
  const [txActor, setTxActor] = useState('');
  const [submittingTx, setSubmittingTx] = useState(false);
  const [txError, setTxError] = useState('');

  // Modal Riwayat Mutasi Saving (Editable & Deletable)
  const [historyGoalId, setHistoryGoalId] = useState<string>('');
  const [editingHistId, setEditingHistId] = useState<string>('');
  const [editHistAction, setEditHistAction] = useState<'deposit' | 'withdraw'>('deposit');
  const [editHistAmount, setEditHistAmount] = useState('');
  const [editHistDate, setEditHistDate] = useState('');
  const [editHistWallet, setEditHistWallet] = useState('');
  const [editHistNote, setEditHistNote] = useState('');
  const [savingHistEdit, setSavingHistEdit] = useState(false);
  const [deleteHistTarget, setDeleteHistTarget] = useState<{ goal: SavingsGoal; item: GoalHistoryItem } | null>(null);

  // Konfirmasi Hapus Kantong
  const [deleteTarget, setDeleteTarget] = useState<SavingsGoal | null>(null);
  const [deleting, setDeleting] = useState(false);

  const historyGoal = useMemo(
    () => (historyGoalId ? goals.find((g) => g.id === historyGoalId) || null : null),
    [goals, historyGoalId]
  );

  const allSavingCategoryNames = useMemo(() => {
    const names = savingCategories.map((c) => c.name);
    goals.forEach((g) => {
      if (g.category && !names.some((n) => n.toLowerCase() === g.category.toLowerCase())) {
        names.push(g.category);
      }
    });
    return names.length > 0 ? names : SAVING_CATEGORIES;
  }, [savingCategories, goals]);

  const syncTxTypeOptions = useMemo(() => {
    const neededDir = txAction === 'deposit' ? 'out' : 'in';
    const matching = activeTransactionTypes.filter((t) => t.direction === neededDir);
    return matching.length > 0 ? matching : activeTransactionTypes;
  }, [txAction, activeTransactionTypes]);

  const syncTxCategories = useMemo(
    () => getCategoriesForType(syncTxType),
    [syncTxType, getCategoriesForType]
  );

  const syncTxSubs = useMemo(
    () => getSubCategoriesFor(syncTxType, syncTxCategory),
    [syncTxType, syncTxCategory, getSubCategoriesFor]
  );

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
    setGCategory(allSavingCategoryNames[0] || SAVING_CATEGORIES[0]);
    setGActor(buildActorValue(currentUser?.id, currentUser?.role, currentUser, users));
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
    setGCategory(goal.category || allSavingCategoryNames[0] || SAVING_CATEGORIES[0]);
    setGActor(buildActorValue(goal.userId, goal.ownerRole, currentUser, users));
    setGColor(goal.color || '#2E7D5B');
    setGTarget(formatNumericInput(goal.targetAmount));
    setGCurrent(formatNumericInput(goal.currentAmount));
    setGDeadline(goal.deadline || '');
    setGNote(goal.note || '');
    setGoalError('');
    setGoalModalOpen(true);
  }

  function openTxModal(goal: SavingsGoal, action: 'deposit' | 'withdraw') {
    const preferredType =
      action === 'deposit'
        ? activeTransactionTypes.find((t) => t.direction === 'out' && t.isSaving) ||
          activeTransactionTypes.find((t) => t.key === 'savings') ||
          activeTransactionTypes.find((t) => t.direction === 'out')
        : activeTransactionTypes.find((t) => t.direction === 'in');
    const chosenTypeKey = preferredType?.key || (action === 'deposit' ? 'savings' : 'income');
    const cats = getCategoriesForType(chosenTypeKey);
    const tokens = [goal.title, goal.category].map((s) => String(s || '').toLowerCase()).filter(Boolean);
    const subMatchCat = cats.find((c) => c.subCategories.some((s) => tokens.includes(s.toLowerCase())));
    let chosenCat = cats[0]?.name || (action === 'deposit' ? goal.category : 'Lainnya');
    let chosenSub = '';
    if (subMatchCat) {
      chosenCat = subMatchCat.name;
      chosenSub = subMatchCat.subCategories.find((s) => tokens.includes(s.toLowerCase())) || '';
    } else {
      const catMatch = cats.find((c) => tokens.includes(c.name.toLowerCase()));
      if (catMatch) chosenCat = catMatch.name;
    }

    setTxGoal(goal);
    setTxAction(action);
    setTxAmount('');
    setTxWallet(defaultWallet || activeWallets[0]?.name || '');
    setTxDate(getTodayDate());
    setTxNote('');
    setRecordTransaction(true);
    setSyncTxType(chosenTypeKey);
    setSyncTxCategory(chosenCat);
    setSyncTxSubCategory(chosenSub);
    setSyncTxTag('Saving');
    setTxActor(buildActorValue(goal.userId, goal.ownerRole, currentUser, users));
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
      const payload = {
        title: gTitle.trim(),
        category: gCategory.trim() || allSavingCategoryNames[0] || SAVING_CATEGORIES[0],
        color: gColor,
        targetAmount,
        currentAmount,
        deadline: gDeadline,
        note: gNote.trim(),
        ...(isAdmin && gActor ? parseActorValue(gActor) : {})
      };
      if (editingGoal) {
        const res = await fetch(`/api/goals/${editingGoal.id}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Gagal memperbarui kantong tabungan.');
        notify(`Kantong "${gTitle.trim()}" diperbarui.`, 'success', 'Saving Diperbarui');
      } else {
        const res = await fetch('/api/goals', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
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
      const common = {
        wallet: txWallet,
        date: txDate,
        note: txNote.trim(),
        recordTransaction,
        txType: syncTxType,
        txCategory: syncTxCategory,
        txSubCategory: syncTxSubCategory,
        txTag: syncTxTag.trim().replace(/^#+/, ''),
        ...(isAdmin && txActor ? parseActorValue(txActor) : {})
      };
      const payload =
        txAction === 'deposit' ? { addAmount: amount, ...common } : { withdrawAmount: amount, ...common };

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

  function startEditHistory(h: GoalHistoryItem) {
    setEditingHistId(h.id);
    setEditHistAction(h.action);
    setEditHistAmount(formatNumericInput(h.amount));
    setEditHistDate(h.date || getTodayDate());
    setEditHistWallet(h.wallet || activeWallets[0]?.name || '');
    setEditHistNote(h.note || '');
  }

  async function handleSaveHistoryEdit(goalId: string, historyId: string) {
    if (savingHistEdit) return;
    const amt = parseNumericInput(editHistAmount);
    if (amt <= 0) {
      notify('Nominal mutasi harus lebih dari Rp 0.', 'error');
      return;
    }
    setSavingHistEdit(true);
    try {
      const res = await fetch(`/api/goals/${goalId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          editHistoryId: historyId,
          action: editHistAction,
          amount: amt,
          date: editHistDate,
          wallet: editHistWallet,
          note: editHistNote.trim()
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal memperbarui riwayat saving.');
      setEditingHistId('');
      await fetchDashboard({}, true);
      notify('Riwayat saving diperbarui dan saldo kantong disesuaikan.', 'success');
    } catch (err: any) {
      notify(err?.message || 'Gagal memperbarui riwayat saving.', 'error');
    } finally {
      setSavingHistEdit(false);
    }
  }

  async function confirmDeleteHistory() {
    if (!deleteHistTarget || deleting) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/goals/${deleteHistTarget.goal.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ deleteHistoryId: deleteHistTarget.item.id })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal menghapus riwayat saving.');
      setDeleteHistTarget(null);
      await fetchDashboard({}, true);
      notify('Riwayat mutasi dihapus dan saldo kantong disesuaikan.', 'success');
    } catch (err: any) {
      notify(err?.message || 'Gagal menghapus riwayat saving.', 'error');
    } finally {
      setDeleting(false);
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
        description="Kelola kantong tabungan keluarga dengan kategori kustom, setor & tarik yang tersinkron ke Jenis/Kategori pilihan Anda, serta edit riwayat mutasi"
        actions={
          <Stack direction="row" spacing={1} flexWrap="wrap">
            {isAdmin && (
              <Button
                component={Link}
                href="/master-data?tab=saving-debt"
                size="small"
                variant="outlined"
                color="secondary"
                startIcon={<IconSliders size={14} />}
              >
                Kelola Kategori
              </Button>
            )}
            <Button
              size="small"
              variant="contained"
              color="secondary"
              startIcon={<IconPlus size={15} />}
              onClick={openCreateModal}
            >
              Buat Kantong Saving
            </Button>
          </Stack>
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
          subtitle="Setiap kantong memiliki kategori kustom, riwayat setor & tarik yang dapat diedit, serta kalkulasi kebutuhan menabung per bulan."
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
              description="Mulai dengan membuat kantong Dana Darurat, Tabungan Nikah, Pendidikan, atau Liburan Keluarga."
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
                          <IconButton size="small" onClick={() => setHistoryGoalId(goal.id)} sx={{ color: 'var(--color-text-secondary)' }}>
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
        description="Pisahkan tabungan ke dalam kantong tujuan dengan kategori & warna custom."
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
          {isAdmin && (
            <ActorSelectorField
              label="Pemilik Kantong Saving (Privilege Admin)"
              size="small"
              value={gActor}
              onChange={setGActor}
            />
          )}
          <FormRow cols={2}>
            <Field
              label="Nama Kantong"
              required
              placeholder="Dana Darurat, Tabungan Nikah..."
              value={gTitle}
              onChange={(e) => setGTitle(e.target.value)}
            />
            <Box>
              {isAdmin && (
                <Stack direction="row" justifyContent="flex-end" sx={{ mb: -0.25 }}>
                  <InlineCustomizeButton
                    label="Simpan ke Master"
                    onClick={() => {
                      setQuickCallback(() => ({ name }: { key: string; name: string }) => setGCategory(name));
                      setQuickMode('saving_category');
                    }}
                  />
                </Stack>
              )}
              <Field
                label="Kategori Saving (pilih / ketik custom)"
                placeholder="Contoh: Tabungan Nikah, Dana Darurat..."
                value={gCategory}
                onChange={(e) => setGCategory(e.target.value)}
                inputProps={{ maxLength: 50 }}
              />
            </Box>
          </FormRow>
          <Stack direction="row" flexWrap="wrap" gap={0.625}>
            {allSavingCategoryNames.map((cat) => {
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
          <ColorPickerField label="Warna Kantong" value={gColor} onChange={setGColor} />
          {goalError && <LippoAlert severity="error" title="Validasi" description={goalError} />}
        </Stack>
      </LippoDialog>

      {/* Dialog Setor / Tarik Tabungan (Kustom Jenis, Kategori, Sub-Kategori, Tag) */}
      <LippoDialog
        open={Boolean(txGoal)}
        onClose={() => !submittingTx && setTxGoal(null)}
        title={txAction === 'deposit' ? `Setor ke ${txGoal?.title || ''}` : `Tarik dari ${txGoal?.title || ''}`}
        description={
          txAction === 'deposit'
            ? 'Tambahkan saldo ke kantong saving dan pilih langsung Jenis/Kategori pencatatan di Riwayat Transaksi.'
            : 'Tarik dana dari kantong saving ke dompet Anda.'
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
                {presets.savingPresets.map((val) => (
                  <Chip
                    key={val}
                    size="small"
                    label={`+${formatCompactRupiah(val)}`}
                    clickable
                    onClick={() => setTxAmount(formatNumericInput(parseNumericInput(txAmount) + val))}
                    sx={{
                      bgcolor: 'var(--color-black-300)',
                      color: 'var(--color-text-primary)',
                      fontWeight: 500,
                      '&:focus, &.Mui-focusVisible': { bgcolor: 'var(--color-black-300)' }
                    }}
                  />
                ))}
                {txAction === 'withdraw' && txGoal.currentAmount > 0 && (
                  <Chip
                    size="small"
                    label="Tarik Semua"
                    clickable
                    onClick={() => setTxAmount(formatNumericInput(txGoal.currentAmount))}
                    sx={{
                      bgcolor: 'var(--color-mahogany-200)',
                      color: 'var(--color-mahogany-700)',
                      fontWeight: 600,
                      '&:focus, &.Mui-focusVisible': { bgcolor: 'var(--color-mahogany-200)' }
                    }}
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

            {recordTransaction && (
              <Box sx={{ p: 1.5, borderRadius: '8px', bgcolor: 'var(--color-black-200)', border: '1px solid var(--color-black-400)' }}>
                <Typography sx={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--color-text-secondary)', mb: 1.25 }}>
                  Kustomisasi Transaksi yang Dicatat
                </Typography>
                <Stack spacing={1.5}>
                  {isAdmin && (
                    <ActorSelectorField
                      label="Dicatat Sebagai (Privilege Admin)"
                      size="small"
                      value={txActor}
                      onChange={setTxActor}
                    />
                  )}
                  <FormRow cols={2}>
                    <Field
                      type="select"
                      size="small"
                      label="Jenis Transaksi"
                      value={syncTxType}
                      onChange={(e) => {
                        const next = e.target.value;
                        setSyncTxType(next);
                        const cats = getCategoriesForType(next);
                        setSyncTxCategory(cats[0]?.name || 'Lainnya');
                        setSyncTxSubCategory('');
                      }}
                      options={syncTxTypeOptions.map((t) => ({ value: t.key, label: t.name }))}
                    />
                    <Field
                      type="select"
                      size="small"
                      label="Kategori"
                      value={syncTxCategory}
                      onChange={(e) => {
                        setSyncTxCategory(e.target.value);
                        setSyncTxSubCategory('');
                      }}
                      options={syncTxCategories.map((c) => ({ value: c.name, label: c.name }))}
                    />
                  </FormRow>
                  <FormRow cols={2}>
                    {syncTxSubs.length > 0 ? (
                      <Field
                        type="select"
                        size="small"
                        label="Sub-Kategori (opsional)"
                        value={syncTxSubCategory}
                        onChange={(e) => setSyncTxSubCategory(e.target.value)}
                        options={[
                          { value: '', label: '— Tanpa Sub-Kategori —' },
                          ...syncTxSubs.map((s) => ({ value: s, label: s }))
                        ]}
                      />
                    ) : (
                      <Field
                        size="small"
                        label="Sub-Kategori (opsional)"
                        placeholder="Opsional..."
                        value={syncTxSubCategory}
                        onChange={(e) => setSyncTxSubCategory(e.target.value)}
                      />
                    )}
                    <Field
                      size="small"
                      label="Tag / Event"
                      prefix="#"
                      value={syncTxTag}
                      onChange={(e) => setSyncTxTag(e.target.value.replace(/^#+/, ''))}
                    />
                  </FormRow>
                </Stack>
              </Box>
            )}

            {txError && <LippoAlert severity="error" title="Validasi" description={txError} />}
          </Stack>
        )}
      </LippoDialog>

      {/* Dialog Riwayat Mutasi Saving (Editable & Deletable) */}
      <LippoDialog
        open={Boolean(historyGoal)}
        onClose={() => {
          setHistoryGoalId('');
          setEditingHistId('');
        }}
        title={historyGoal ? `Riwayat Saving: ${historyGoal.title}` : 'Riwayat Saving'}
        description="Klik ikon pensil atau hapus untuk mengoreksi riwayat setoran/penarikan; saldo kantong akan disesuaikan otomatis."
        actions={
          <Button
            variant="contained"
            color="secondary"
            onClick={() => {
              setHistoryGoalId('');
              setEditingHistId('');
            }}
          >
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
            {(historyGoal?.history || []).map((h) => {
              const isEditingThis = editingHistId === h.id;
              return (
                <Box
                  key={h.id}
                  sx={{
                    p: 1.5,
                    borderRadius: '8px',
                    border: '1px solid var(--color-black-400)',
                    bgcolor: 'var(--color-black-200)'
                  }}
                >
                  {isEditingThis && historyGoal ? (
                    <Stack spacing={1.25}>
                      <FormRow cols={2}>
                        <Field
                          type="select"
                          size="small"
                          label="Aksi"
                          value={editHistAction}
                          onChange={(e) => setEditHistAction(e.target.value as 'deposit' | 'withdraw')}
                          options={[
                            { value: 'deposit', label: 'Setor (+)' },
                            { value: 'withdraw', label: 'Tarik (−)' }
                          ]}
                        />
                        <Field
                          size="small"
                          label="Nominal"
                          prefix="Rp"
                          value={editHistAmount}
                          onChange={(e) => setEditHistAmount(formatNumericInput(e.target.value))}
                          inputProps={{ inputMode: 'numeric' }}
                        />
                      </FormRow>
                      <FormRow cols={2}>
                        <Field
                          size="small"
                          label="Tanggal"
                          inputType="date"
                          value={editHistDate}
                          onChange={(e) => setEditHistDate(e.target.value)}
                        />
                        <Field
                          type="select"
                          size="small"
                          label="Dompet"
                          value={editHistWallet}
                          onChange={(e) => setEditHistWallet(e.target.value)}
                          options={activeWallets.map((w) => ({ value: w.name, label: w.name }))}
                        />
                      </FormRow>
                      <Field
                        size="small"
                        label="Catatan"
                        value={editHistNote}
                        onChange={(e) => setEditHistNote(e.target.value)}
                      />
                      <Stack direction="row" justifyContent="flex-end" spacing={0.75}>
                        <Button size="small" variant="outlined" onClick={() => setEditingHistId('')} disabled={savingHistEdit} startIcon={<IconClose size={13} />}>
                          Batal
                        </Button>
                        <Button
                          size="small"
                          variant="contained"
                          color="secondary"
                          onClick={() => handleSaveHistoryEdit(historyGoal.id, h.id)}
                          disabled={savingHistEdit}
                          startIcon={savingHistEdit ? <CircularProgress size={12} color="inherit" /> : <IconCheck size={13} />}
                        >
                          Simpan
                        </Button>
                      </Stack>
                    </Stack>
                  ) : (
                    <Stack direction="row" justifyContent="space-between" alignItems="center" gap={1}>
                      <Box sx={{ minWidth: 0 }}>
                        <Typography sx={{ fontSize: '0.8125rem', fontWeight: 600, color: 'var(--color-text-primary)' }}>
                          {h.action === 'deposit' ? 'Setor Tabungan' : 'Tarik Tabungan'} {h.note ? `— ${h.note}` : ''}
                        </Typography>
                        <Typography sx={{ fontSize: '0.75rem', color: 'var(--color-text-secondary)' }}>
                          {formatDateDisplay(h.date)} • {h.wallet || '-'} • {h.recordedBy || '-'}
                        </Typography>
                      </Box>
                      <Stack direction="row" spacing={0.5} alignItems="center" sx={{ flexShrink: 0 }}>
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
                        <Tooltip title="Edit riwayat">
                          <IconButton size="small" onClick={() => startEditHistory(h)}>
                            <IconPencil size={14} />
                          </IconButton>
                        </Tooltip>
                        {historyGoal && (
                          <Tooltip title="Hapus riwayat">
                            <IconButton
                              size="small"
                              sx={{ color: 'var(--color-accent-coral-solid)' }}
                              onClick={() => setDeleteHistTarget({ goal: historyGoal, item: h })}
                            >
                              <IconTrash size={14} />
                            </IconButton>
                          </Tooltip>
                        )}
                      </Stack>
                    </Stack>
                  )}
                </Box>
              );
            })}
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
        onClose={() => !deleting && setDeleteTarget(null)}
        onCancel={() => !deleting && setDeleteTarget(null)}
        onConfirm={confirmDeleteGoal}
      />

      {/* Konfirmasi Hapus Riwayat Saving */}
      <LippoAlertDialog
        open={Boolean(deleteHistTarget)}
        severity="error"
        destructive
        loading={deleting}
        title="Hapus Riwayat Mutasi Saving?"
        description={
          deleteHistTarget
            ? `Catatan ${deleteHistTarget.item.action === 'deposit' ? 'setoran' : 'penarikan'} sebesar ${formatRupiah(deleteHistTarget.item.amount)} akan dihapus dan saldo kantong akan disesuaikan otomatis.`
            : ''
        }
        cancelLabel="Batal"
        confirmLabel={deleting ? 'Menghapus...' : 'Ya, Hapus'}
        onClose={() => !deleting && setDeleteHistTarget(null)}
        onCancel={() => !deleting && setDeleteHistTarget(null)}
        onConfirm={confirmDeleteHistory}
      />

      {/* Quick Master Modal Inline */}
      <QuickMasterModal
        mode={quickMode}
        onClose={() => setQuickMode(null)}
        onCreated={(created) => quickCallback?.(created)}
      />
    </>
  );
}
