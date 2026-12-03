'use client';

import React, { useEffect, useMemo, useState } from 'react';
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
  CheckCircle as IconCheck,
  PencilSimple as IconPencil,
  PiggyBank as IconPiggy,
  Plus as IconPlus,
  Repeat as IconRepeat,
  Trash as IconTrash
} from '@phosphor-icons/react';

import PageHeader from 'ui-component/extended/PageHeader';
import { FormRow, FormSection } from 'ui-component/extended/FormLayout';
import Field from 'ui-component/extended/Field';
import StatusPill from 'ui-component/extended/StatusPill';
import EmptyState from 'ui-component/extended/EmptyState';
import LippoDialog from 'ui-component/extended/LippoDialog';
import LippoAlertDialog from 'ui-component/extended/LippoAlertDialog';
import { LippoLinearProgress } from 'ui-component/extended/LippoProgress';
import { useTracker } from 'contexts/TrackerContext';
import {
  CategoryType,
  RecurringItem,
  SavingsGoal,
  formatCompactRupiah,
  formatDateDisplay,
  formatNumericInput,
  formatRupiah,
  getMonthFullLabel,
  getRoleMeta,
  getTodayDate,
  parseNumericInput,
  resolveRecurringDateInCycle
} from 'lib/constants';

const DEPOSIT_PRESETS = [50000, 100000, 250000, 500000, 1000000];

export default function RutinTabunganPage() {
  const {
    currentUser,
    users,
    activeExpenseCategories,
    activeIncomeCategories,
    activeWallets,
    roleOptions,
    getSubCategoriesFor,
    month,
    cycleStartDay,
    monthTransactions,
    recurring,
    goals,
    activeRole,
    wallet: defaultWallet,
    fetchDashboard,
    notify
  } = useTracker();

  // Form Tagihan & Pemasukan Rutin
  const [recTitle, setRecTitle] = useState('');
  const [recType, setRecType] = useState<CategoryType>('expense');
  const [recAmount, setRecAmount] = useState('');
  const [recCategory, setRecCategory] = useState('Tagihan & Utilitas');
  const [recSubCategory, setRecSubCategory] = useState('');
  const [recWallet, setRecWallet] = useState('');
  const [recRole, setRecRole] = useState<string>(activeRole);
  const [recDay, setRecDay] = useState('1');
  const [savingRec, setSavingRec] = useState(false);
  const [loggingRecId, setLoggingRecId] = useState('');

  // Modal Edit Template Rutin
  const [editingRec, setEditingRec] = useState<RecurringItem | null>(null);
  const [editRecTitle, setEditRecTitle] = useState('');
  const [editRecType, setEditRecType] = useState<CategoryType>('expense');
  const [editRecAmount, setEditRecAmount] = useState('');
  const [editRecCategory, setEditRecCategory] = useState('');
  const [editRecSubCategory, setEditRecSubCategory] = useState('');
  const [editRecWallet, setEditRecWallet] = useState('');
  const [editRecRole, setEditRecRole] = useState('');
  const [editRecDay, setEditRecDay] = useState('1');
  const [updatingRec, setUpdatingRec] = useState(false);

  // Form Target Tabungan
  const [goalTitle, setGoalTitle] = useState('');
  const [goalTarget, setGoalTarget] = useState('');
  const [goalCurrent, setGoalCurrent] = useState('');
  const [goalDeadline, setGoalDeadline] = useState('');
  const [goalOwner, setGoalOwner] = useState<string>(activeRole);
  const [savingGoal, setSavingGoal] = useState(false);

  // Modal Edit Target Tabungan
  const [editingGoal, setEditingGoal] = useState<SavingsGoal | null>(null);
  const [editGoalTitle, setEditGoalTitle] = useState('');
  const [editGoalTarget, setEditGoalTarget] = useState('');
  const [editGoalCurrent, setEditGoalCurrent] = useState('');
  const [editGoalDeadline, setEditGoalDeadline] = useState('');
  const [editGoalOwner, setEditGoalOwner] = useState('');
  const [updatingGoal, setUpdatingGoal] = useState(false);

  // Modal Setor Tabungan (+ Nabung)
  const [depositGoal, setDepositGoal] = useState<SavingsGoal | null>(null);
  const [depositAmount, setDepositAmount] = useState('');
  const [depositWallet, setDepositWallet] = useState('');
  const [recordAsExpense, setRecordAsExpense] = useState(true);
  const [depositing, setDepositing] = useState(false);

  // Konfirmasi Hapus
  const [deleteRecTarget, setDeleteRecTarget] = useState<RecurringItem | null>(null);
  const [deleteGoalTarget, setDeleteGoalTarget] = useState<SavingsGoal | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    setRecRole(activeRole);
    setGoalOwner(activeRole);
  }, [activeRole]);

  useEffect(() => {
    if (activeWallets.length > 0 && !recWallet) {
      setRecWallet(activeWallets.find((w) => w.type === 'bank')?.name || activeWallets[0].name);
    }
  }, [activeWallets, recWallet]);

  const recCategories = useMemo(
    () => (recType === 'income' ? activeIncomeCategories : activeExpenseCategories),
    [recType, activeExpenseCategories, activeIncomeCategories]
  );

  useEffect(() => {
    if (recCategories.length > 0 && !recCategories.some((c) => c.name === recCategory)) {
      setRecCategory(recCategories[0].name);
      setRecSubCategory('');
    }
  }, [recCategories, recCategory]);

  const recSubs = useMemo(() => getSubCategoriesFor(recType, recCategory), [recType, recCategory, getSubCategoriesFor]);

  const editRecCategories = useMemo(
    () => (editRecType === 'income' ? activeIncomeCategories : activeExpenseCategories),
    [editRecType, activeExpenseCategories, activeIncomeCategories]
  );

  const editRecSubs = useMemo(
    () => getSubCategoriesFor(editRecType, editRecCategory),
    [editRecType, editRecCategory, getSubCategoriesFor]
  );

  const loggedRecurringIds = useMemo(() => {
    const set = new Set<string>();
    monthTransactions.forEach((tx) => {
      if (tx.recurringId) set.add(tx.recurringId);
    });
    return set;
  }, [monthTransactions]);

  function handleRecTypeChange(nextType: CategoryType) {
    setRecType(nextType);
    const list = nextType === 'income' ? activeIncomeCategories : activeExpenseCategories;
    if (!list.some((c) => c.name === recCategory)) {
      setRecCategory(list[0]?.name || 'Lainnya');
    }
    setRecSubCategory('');
  }

  function openEditRecurring(item: RecurringItem) {
    setEditingRec(item);
    setEditRecTitle(item.title);
    setEditRecType(item.type);
    setEditRecAmount(formatNumericInput(item.amount));
    setEditRecCategory(item.category);
    setEditRecSubCategory(item.subCategory || '');
    setEditRecWallet(item.wallet);
    setEditRecRole(item.role);
    setEditRecDay(String(item.dayOfMonth || 1));
  }

  function openEditGoal(goal: SavingsGoal) {
    setEditingGoal(goal);
    setEditGoalTitle(goal.title);
    setEditGoalTarget(formatNumericInput(goal.targetAmount));
    setEditGoalCurrent(formatNumericInput(goal.currentAmount));
    setEditGoalDeadline(goal.deadline || '');
    setEditGoalOwner(goal.ownerRole);
  }

  async function handleAddRecurring(e: React.FormEvent) {
    e.preventDefault();
    if (savingRec) return;
    const amount = parseNumericInput(recAmount);
    if (!recTitle.trim() || amount <= 0) {
      notify('Isi nama dan nominal tagihan rutin terlebih dahulu.', 'error');
      return;
    }

    setSavingRec(true);
    try {
      const res = await fetch('/api/recurring', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: recTitle.trim(),
          type: recType,
          amount,
          category: recCategory,
          subCategory: recSubCategory,
          wallet: recWallet || activeWallets[0]?.name || 'Transfer Bank',
          role: recRole,
          dayOfMonth: Number(recDay) || 1
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal menambah template rutin.');
      setRecTitle('');
      setRecAmount('');
      setRecSubCategory('');
      await fetchDashboard({}, true);
      notify('Template transaksi rutin ditambahkan.', 'success');
    } catch (err: any) {
      notify(err?.message || 'Gagal menambah template rutin.', 'error');
    } finally {
      setSavingRec(false);
    }
  }

  async function handleSaveEditRecurring() {
    if (!editingRec || updatingRec) return;
    const amount = parseNumericInput(editRecAmount);
    if (!editRecTitle.trim() || amount <= 0) {
      notify('Nama dan nominal tagihan rutin harus valid.', 'error');
      return;
    }
    setUpdatingRec(true);
    try {
      const res = await fetch(`/api/recurring/${editingRec.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: editRecTitle.trim(),
          type: editRecType,
          amount,
          category: editRecCategory,
          subCategory: editRecSubCategory,
          wallet: editRecWallet,
          role: editRecRole,
          dayOfMonth: Number(editRecDay) || 1
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal memperbarui template rutin.');
      setEditingRec(null);
      await fetchDashboard({}, true);
      notify('Template rutin berhasil diperbarui.', 'success', 'Diperbarui');
    } catch (err: any) {
      notify(err?.message || 'Gagal memperbarui template rutin.', 'error');
    } finally {
      setUpdatingRec(false);
    }
  }

  async function handleLogRecurring(item: RecurringItem) {
    if (loggingRecId) return;
    setLoggingRecId(item.id);
    // Pastikan tanggal selalu jatuh di dalam rentang siklus aktif (aman untuk gajian tgl 25, dll.)
    const date = resolveRecurringDateInCycle(month, item.dayOfMonth, cycleStartDay);
    try {
      const res = await fetch('/api/transactions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: item.type,
          amount: item.amount,
          category: item.category,
          subCategory: item.subCategory || '',
          wallet: item.wallet,
          role: currentUser?.isAdmin ? item.role : activeRole,
          createdBy: currentUser?.isAdmin ? item.role : currentUser?.name || activeRole,
          date,
          note: `${item.title} (Rutin)`,
          recurringId: item.id
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal mencatat transaksi rutin.');
      await fetchDashboard({}, true);
      notify(`"${item.title}" tercatat pada ${formatDateDisplay(date)} (${getMonthFullLabel(month)}).`, 'success');
    } catch (err: any) {
      notify(err?.message || 'Gagal mencatat transaksi rutin.', 'error');
    } finally {
      setLoggingRecId('');
    }
  }

  async function confirmDeleteRecurring() {
    if (!deleteRecTarget || deleting) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/recurring/${deleteRecTarget.id}`, { method: 'DELETE' });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Gagal menghapus template rutin.');
      setDeleteRecTarget(null);
      await fetchDashboard({}, true);
      notify('Template rutin dihapus.', 'success');
    } catch (err: any) {
      notify(err?.message || 'Gagal menghapus template rutin.', 'error');
    } finally {
      setDeleting(false);
    }
  }

  async function handleAddGoal(e: React.FormEvent) {
    e.preventDefault();
    if (savingGoal) return;
    const targetAmount = parseNumericInput(goalTarget);
    const currentAmount = parseNumericInput(goalCurrent);
    if (!goalTitle.trim() || targetAmount <= 0) {
      notify('Isi nama dan nominal target tabungan.', 'error');
      return;
    }

    setSavingGoal(true);
    try {
      const res = await fetch('/api/goals', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: goalTitle.trim(),
          targetAmount,
          currentAmount,
          deadline: goalDeadline,
          ownerRole: goalOwner
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal membuat target tabungan.');
      setGoalTitle('');
      setGoalTarget('');
      setGoalCurrent('');
      setGoalDeadline('');
      await fetchDashboard({}, true);
      notify('Target tabungan keluarga ditambahkan.', 'success');
    } catch (err: any) {
      notify(err?.message || 'Gagal membuat target tabungan.', 'error');
    } finally {
      setSavingGoal(false);
    }
  }

  async function handleSaveEditGoal() {
    if (!editingGoal || updatingGoal) return;
    const targetAmount = parseNumericInput(editGoalTarget);
    const currentAmount = parseNumericInput(editGoalCurrent);
    if (!editGoalTitle.trim() || targetAmount <= 0) {
      notify('Nama dan nominal target tabungan wajib valid.', 'error');
      return;
    }
    setUpdatingGoal(true);
    try {
      const res = await fetch(`/api/goals/${editingGoal.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: editGoalTitle.trim(),
          targetAmount,
          currentAmount,
          deadline: editGoalDeadline,
          ownerRole: editGoalOwner
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal memperbarui target tabungan.');
      setEditingGoal(null);
      await fetchDashboard({}, true);
      notify('Target tabungan berhasil diperbarui.', 'success', 'Diperbarui');
    } catch (err: any) {
      notify(err?.message || 'Gagal memperbarui target tabungan.', 'error');
    } finally {
      setUpdatingGoal(false);
    }
  }

  async function handleDepositGoal() {
    if (depositing || !depositGoal) return;
    const addAmount = parseNumericInput(depositAmount);
    if (addAmount <= 0) {
      notify('Masukkan nominal setoran lebih dari Rp 0.', 'error');
      return;
    }

    setDepositing(true);
    try {
      const res = await fetch(`/api/goals/${depositGoal.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ addAmount })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal menambah tabungan.');

      let txFailedMsg = '';
      if (recordAsExpense) {
        const chosenWallet = depositWallet || defaultWallet || activeWallets[0]?.name || 'Transfer Bank';
        const txRes = await fetch('/api/transactions', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            type: 'expense',
            amount: addAmount,
            category: 'Tabungan & Cicilan',
            subCategory: '',
            wallet: chosenWallet,
            role: activeRole,
            createdBy: currentUser?.name || activeRole,
            date: getTodayDate(),
            note: `Setor tabungan: ${depositGoal.title}`
          })
        });
        if (!txRes.ok) {
          const txErr = await txRes.json().catch(() => ({}));
          txFailedMsg = txErr?.error || 'Transaksi pengeluaran gagal dicatat otomatis.';
        }
      }

      const title = depositGoal.title;
      setDepositGoal(null);
      setDepositAmount('');
      await fetchDashboard({}, true);
      if (txFailedMsg) {
        notify(`Tabungan "${title}" bertambah, namun: ${txFailedMsg}`, 'warning', 'Catatan Parsial');
      } else {
        notify(`Setoran ${formatRupiah(addAmount)} ditambahkan ke "${title}".`, 'success', 'Tabungan Bertambah');
      }
    } catch (err: any) {
      notify(err?.message || 'Gagal menyetor tabungan.', 'error');
    } finally {
      setDepositing(false);
    }
  }

  async function confirmDeleteGoal() {
    if (!deleteGoalTarget || deleting) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/goals/${deleteGoalTarget.id}`, { method: 'DELETE' });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Gagal menghapus target tabungan.');
      setDeleteGoalTarget(null);
      await fetchDashboard({}, true);
      notify('Target tabungan dihapus.', 'success');
    } catch (err: any) {
      notify(err?.message || 'Gagal menghapus target tabungan.', 'error');
    } finally {
      setDeleting(false);
    }
  }

  return (
    <>
      <PageHeader
        title="Rutin & Tabungan"
        description={`Kelola tagihan rutin bulanan (catat 1 klik ke siklus ${getMonthFullLabel(month)}) dan target tabungan keluarga`}
      />

      <Box sx={{ display: 'grid', gap: '20px', alignItems: 'start', gridTemplateColumns: { xs: '1fr', lg: '1fr 1fr' } }}>
        {/* KOLOM KIRI: Tagihan & Pemasukan Rutin */}
        <FormSection
          title="Tagihan & Pemasukan Rutin"
          subtitle={`Simpan tagihan bulanan (Listrik, WiFi, SPP, Gaji) lalu catat ke ${getMonthFullLabel(month)} dengan 1 klik.`}
        >
          <Box
            component="form"
            onSubmit={handleAddRecurring}
            sx={{ p: 2, borderRadius: '8px', bgcolor: 'var(--color-black-200)', border: '1px solid var(--color-black-400)' }}
          >
            <Stack spacing={1.75}>
              <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 1 }}>
                {(
                  [
                    ['expense', 'Tagihan / Keluar', 'var(--color-accent-coral-background-fill)', 'var(--color-status-error-text)'],
                    ['income', 'Pemasukan Rutin', 'var(--color-accent-green-background-fill)', 'var(--color-status-success-text)']
                  ] as const
                ).map(([key, label, activeBg, activeFg]) => {
                  const active = recType === key;
                  return (
                    <Box
                      key={key}
                      component="button"
                      type="button"
                      onClick={() => handleRecTypeChange(key)}
                      sx={{
                        height: 36,
                        borderRadius: '8px',
                        cursor: 'pointer',
                        fontSize: '0.8125rem',
                        fontWeight: 600,
                        border: `1px solid ${active ? activeFg : 'var(--color-black-400)'}`,
                        bgcolor: active ? activeBg : 'var(--color-background-primary)',
                        color: active ? activeFg : 'var(--color-text-secondary)'
                      }}
                    >
                      {label}
                    </Box>
                  );
                })}
              </Box>

              <FormRow cols={2}>
                <Field
                  size="small"
                  label="Nama Tagihan / Rutin"
                  required
                  placeholder="WiFi, Listrik, SPP"
                  value={recTitle}
                  onChange={(e) => setRecTitle(e.target.value)}
                />
                <Field
                  size="small"
                  label="Nominal"
                  required
                  prefix="Rp"
                  placeholder="350.000"
                  value={recAmount}
                  onChange={(e) => setRecAmount(formatNumericInput(e.target.value))}
                  inputProps={{ inputMode: 'numeric' }}
                />
              </FormRow>

              <FormRow cols={2}>
                <Field
                  type="select"
                  size="small"
                  label="Kategori"
                  value={recCategory}
                  onChange={(e) => {
                    setRecCategory(e.target.value);
                    setRecSubCategory('');
                  }}
                  options={recCategories.map((c) => ({ value: c.name, label: c.name }))}
                />
                <Field
                  type="select"
                  size="small"
                  label="Dompet"
                  value={recWallet}
                  onChange={(e) => setRecWallet(e.target.value)}
                  options={activeWallets.map((w) => ({ value: w.name, label: w.name }))}
                />
              </FormRow>

              {recSubs.length > 0 && (
                <Field
                  type="select"
                  size="small"
                  label="Sub-Kategori (opsional)"
                  value={recSubCategory}
                  onChange={(e) => setRecSubCategory(e.target.value)}
                  options={[
                    { value: '', label: '— Tanpa Sub-Kategori —' },
                    ...recSubs.map((s) => ({ value: s, label: s }))
                  ]}
                />
              )}

              <FormRow cols={2}>
                <Field
                  type="select"
                  size="small"
                  label="Role Penanggung Jawab"
                  value={recRole}
                  onChange={(e) => setRecRole(e.target.value)}
                  options={roleOptions.map((r) => ({ value: r.id, label: r.label }))}
                />
                <Field
                  size="small"
                  label="Tanggal Rutin (1–28)"
                  inputType="number"
                  value={recDay}
                  onChange={(e) => setRecDay(e.target.value)}
                  inputProps={{ min: 1, max: 28 }}
                />
              </FormRow>

              <Button
                type="submit"
                size="small"
                variant="contained"
                color="secondary"
                disabled={savingRec}
                startIcon={savingRec ? <CircularProgress size={14} color="inherit" /> : <IconPlus size={14} />}
              >
                {savingRec ? 'Menyimpan...' : 'Tambah Template Rutin'}
              </Button>
            </Stack>
          </Box>

          {recurring.length === 0 ? (
            <EmptyState
              headingLevel="h3"
              illustration={<Box sx={{ width: 56, height: 56, borderRadius: '50%', bgcolor: 'var(--color-black-300)', color: 'var(--color-text-secondary)', display: 'grid', placeItems: 'center' }}><IconRepeat size={28} /></Box>}
              title="Belum ada template rutin"
              description="Tambahkan tagihan bulanan atau gaji rutin agar mudah dicatat setiap bulan."
            />
          ) : (
            <Stack spacing={1.25}>
              {recurring.map((item) => {
                const isLogged = loggedRecurringIds.has(item.id);
                const roleMeta = getRoleMeta(item.role, users);
                return (
                  <Box
                    key={item.id}
                    sx={{
                      p: 1.75,
                      borderRadius: '8px',
                      border: '1px solid var(--color-black-400)',
                      bgcolor: 'var(--color-background-primary)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      flexWrap: 'wrap',
                      gap: 1.5
                    }}
                  >
                    <Box sx={{ minWidth: 0 }}>
                      <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" sx={{ mb: 0.35 }}>
                        <Typography sx={{ fontSize: '0.875rem', fontWeight: 600, color: 'var(--color-text-primary)' }}>
                          {item.title}
                        </Typography>
                        <StatusPill label={roleMeta.label} type={roleMeta.statusType} size="small" />
                      </Stack>
                      <Typography sx={{ fontSize: '0.75rem', color: 'var(--color-text-secondary)' }}>
                        Tgl {item.dayOfMonth} • {item.category}
                        {item.subCategory ? ` › ${item.subCategory}` : ''} • {item.wallet}
                      </Typography>
                    </Box>

                    <Stack alignItems="flex-end" spacing={0.75}>
                      <Typography
                        sx={{
                          fontSize: '0.9375rem',
                          fontWeight: 700,
                          color: item.type === 'income' ? 'var(--color-status-success-text)' : 'var(--color-status-error-text)'
                        }}
                      >
                        {item.type === 'income' ? '+' : '-'} {formatRupiah(item.amount)}
                      </Typography>
                      <Stack direction="row" spacing={0.5} alignItems="center">
                        {isLogged ? (
                          <StatusPill label="Tercatat" type="success" size="small" icon={<IconCheck size={12} />} />
                        ) : (
                          <Button
                            size="small"
                            variant="outlined"
                            color="secondary"
                            disabled={loggingRecId === item.id}
                            onClick={() => handleLogRecurring(item)}
                            sx={{ minHeight: 30, py: 0.5 }}
                          >
                            {loggingRecId === item.id ? 'Mencatat...' : 'Catat Bulan Ini'}
                          </Button>
                        )}
                        <Tooltip title="Edit template rutin">
                          <IconButton
                            size="small"
                            aria-label={`Edit ${item.title}`}
                            onClick={() => openEditRecurring(item)}
                            sx={{ color: 'var(--color-text-secondary)' }}
                          >
                            <IconPencil size={15} />
                          </IconButton>
                        </Tooltip>
                        <Tooltip title="Hapus template rutin">
                          <IconButton
                            size="small"
                            aria-label={`Hapus ${item.title}`}
                            onClick={() => setDeleteRecTarget(item)}
                            sx={{ color: 'var(--color-accent-coral-solid)' }}
                          >
                            <IconTrash size={15} />
                          </IconButton>
                        </Tooltip>
                      </Stack>
                    </Stack>
                  </Box>
                );
              })}
            </Stack>
          )}
        </FormSection>

        {/* KOLOM KANAN: Target Tabungan Keluarga */}
        <FormSection
          title="Target Tabungan Keluarga"
          subtitle="Pantau Dana Darurat, Liburan, Pendidikan Anak, atau tujuan keuangan bersama."
        >
          <Box
            component="form"
            onSubmit={handleAddGoal}
            sx={{ p: 2, borderRadius: '8px', bgcolor: 'var(--color-black-200)', border: '1px solid var(--color-black-400)' }}
          >
            <Stack spacing={1.75}>
              <Field
                size="small"
                label="Nama Target Tabungan"
                required
                placeholder="Dana Darurat, Liburan Keluarga..."
                value={goalTitle}
                onChange={(e) => setGoalTitle(e.target.value)}
              />
              <FormRow cols={2}>
                <Field
                  size="small"
                  label="Target Nominal"
                  required
                  prefix="Rp"
                  placeholder="10.000.000"
                  value={goalTarget}
                  onChange={(e) => setGoalTarget(formatNumericInput(e.target.value))}
                  inputProps={{ inputMode: 'numeric' }}
                />
                <Field
                  size="small"
                  label="Sudah Terkumpul"
                  prefix="Rp"
                  placeholder="0"
                  value={goalCurrent}
                  onChange={(e) => setGoalCurrent(formatNumericInput(e.target.value))}
                  inputProps={{ inputMode: 'numeric' }}
                />
              </FormRow>
              <FormRow cols={2}>
                <Field
                  type="select"
                  size="small"
                  label="Penanggung Jawab"
                  value={goalOwner}
                  onChange={(e) => setGoalOwner(e.target.value)}
                  options={roleOptions.map((r) => ({ value: r.id, label: r.label }))}
                />
                <Field
                  size="small"
                  label="Tenggat (opsional)"
                  inputType="date"
                  value={goalDeadline}
                  onChange={(e) => setGoalDeadline(e.target.value)}
                />
              </FormRow>
              <Button
                type="submit"
                size="small"
                variant="contained"
                color="secondary"
                disabled={savingGoal}
                startIcon={savingGoal ? <CircularProgress size={14} color="inherit" /> : <IconPlus size={14} />}
              >
                {savingGoal ? 'Menyimpan...' : 'Tambah Target Tabungan'}
              </Button>
            </Stack>
          </Box>

          {goals.length === 0 ? (
            <EmptyState
              headingLevel="h3"
              illustration={<Box sx={{ width: 56, height: 56, borderRadius: '50%', bgcolor: 'var(--color-black-300)', color: 'var(--color-text-secondary)', display: 'grid', placeItems: 'center' }}><IconPiggy size={28} /></Box>}
              title="Belum ada target tabungan"
              description="Buat target tabungan pertama keluarga Anda di formulir atas."
            />
          ) : (
            <Stack spacing={1.5}>
              {goals.map((goal) => {
                const pct =
                  goal.targetAmount > 0 ? Math.min(100, Math.round((goal.currentAmount / goal.targetAmount) * 100)) : 0;
                const remain = Math.max(0, goal.targetAmount - goal.currentAmount);
                const roleMeta = getRoleMeta(goal.ownerRole, users);
                return (
                  <Box
                    key={goal.id}
                    sx={{
                      p: 2,
                      borderRadius: '8px',
                      border: '1px solid var(--color-black-400)',
                      bgcolor: 'var(--color-background-primary)',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 1.25
                    }}
                  >
                    <Stack direction="row" justifyContent="space-between" alignItems="center" gap={1}>
                      <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap">
                        <Typography sx={{ fontSize: '0.9375rem', fontWeight: 600, color: 'var(--color-text-primary)' }}>
                          {goal.title}
                        </Typography>
                        <StatusPill label={roleMeta.label} type={roleMeta.statusType} size="small" />
                      </Stack>
                      <StatusPill label={pct >= 100 ? 'Tercapai (100%)' : `${pct}%`} type={pct >= 100 ? 'success' : 'additional'} size="small" />
                    </Stack>

                    <Stack direction="row" justifyContent="space-between" alignItems="center" flexWrap="wrap" gap={1}>
                      <Typography sx={{ fontSize: '0.8125rem', color: 'var(--color-text-primary)' }}>
                        <strong>{formatRupiah(goal.currentAmount)}</strong>{' '}
                        <Box component="span" sx={{ color: 'var(--color-text-secondary)' }}>
                          / {formatRupiah(goal.targetAmount)}
                        </Box>
                      </Typography>
                      <Typography sx={{ fontSize: '0.75rem', color: 'var(--color-text-secondary)' }}>
                        {remain > 0 ? `Kurang ${formatRupiah(remain)}` : 'Target terpenuhi!'}
                      </Typography>
                    </Stack>

                    <LippoLinearProgress label={`Progres ${goal.title}`} value={pct} minimal />

                    <Stack direction="row" justifyContent="space-between" alignItems="center">
                      <Typography sx={{ fontSize: '0.75rem', color: 'var(--color-text-secondary)' }}>
                        {goal.deadline ? `Tenggat: ${formatDateDisplay(goal.deadline)}` : 'Tanpa tenggat'}
                      </Typography>
                      <Stack direction="row" spacing={0.5} alignItems="center">
                        <Button
                          size="small"
                          variant="outlined"
                          color="secondary"
                          onClick={() => {
                            setDepositGoal(goal);
                            setDepositAmount('');
                            setDepositWallet(defaultWallet || activeWallets[0]?.name || '');
                            setRecordAsExpense(true);
                          }}
                          sx={{ minHeight: 30, py: 0.5 }}
                        >
                          + Nabung
                        </Button>
                        <Tooltip title="Edit target tabungan">
                          <IconButton
                            size="small"
                            aria-label={`Edit ${goal.title}`}
                            onClick={() => openEditGoal(goal)}
                            sx={{ color: 'var(--color-text-secondary)' }}
                          >
                            <IconPencil size={15} />
                          </IconButton>
                        </Tooltip>
                        <Tooltip title="Hapus target tabungan">
                          <IconButton
                            size="small"
                            aria-label={`Hapus ${goal.title}`}
                            onClick={() => setDeleteGoalTarget(goal)}
                            sx={{ color: 'var(--color-accent-coral-solid)' }}
                          >
                            <IconTrash size={15} />
                          </IconButton>
                        </Tooltip>
                      </Stack>
                    </Stack>
                  </Box>
                );
              })}
            </Stack>
          )}
        </FormSection>
      </Box>

      {/* Dialog Edit Template Rutin */}
      <LippoDialog
        open={Boolean(editingRec)}
        onClose={() => !updatingRec && setEditingRec(null)}
        title="Edit Template Rutin"
        description="Perbarui detail tagihan atau pemasukan rutin. Transaksi lama yang sudah tercatat tidak ikut berubah."
        loading={updatingRec}
        actions={
          <>
            <Button variant="outlined" color="secondary" onClick={() => setEditingRec(null)} disabled={updatingRec}>
              Batal
            </Button>
            <Button
              variant="contained"
              color="secondary"
              onClick={handleSaveEditRecurring}
              disabled={updatingRec}
              startIcon={updatingRec ? <CircularProgress size={14} color="inherit" /> : undefined}
            >
              {updatingRec ? 'Menyimpan...' : 'Simpan Perubahan'}
            </Button>
          </>
        }
      >
        <Stack spacing={2}>
          <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 1 }}>
            {(
              [
                ['expense', 'Tagihan / Keluar', 'var(--color-accent-coral-background-fill)', 'var(--color-status-error-text)'],
                ['income', 'Pemasukan Rutin', 'var(--color-accent-green-background-fill)', 'var(--color-status-success-text)']
              ] as const
            ).map(([key, label, activeBg, activeFg]) => {
              const active = editRecType === key;
              return (
                <Box
                  key={key}
                  component="button"
                  type="button"
                  onClick={() => {
                    setEditRecType(key);
                    const list = key === 'income' ? activeIncomeCategories : activeExpenseCategories;
                    if (!list.some((c) => c.name === editRecCategory)) {
                      setEditRecCategory(list[0]?.name || 'Lainnya');
                    }
                    setEditRecSubCategory('');
                  }}
                  sx={{
                    height: 36,
                    borderRadius: '8px',
                    cursor: 'pointer',
                    fontSize: '0.8125rem',
                    fontWeight: 600,
                    border: `1px solid ${active ? activeFg : 'var(--color-black-400)'}`,
                    bgcolor: active ? activeBg : 'transparent',
                    color: active ? activeFg : 'var(--color-text-secondary)'
                  }}
                >
                  {label}
                </Box>
              );
            })}
          </Box>
          <FormRow cols={2}>
            <Field label="Nama Tagihan / Rutin" required value={editRecTitle} onChange={(e) => setEditRecTitle(e.target.value)} />
            <Field
              label="Nominal"
              required
              prefix="Rp"
              value={editRecAmount}
              onChange={(e) => setEditRecAmount(formatNumericInput(e.target.value))}
              inputProps={{ inputMode: 'numeric' }}
            />
          </FormRow>
          <FormRow cols={2}>
            <Field
              type="select"
              label="Kategori"
              value={editRecCategory}
              onChange={(e) => {
                setEditRecCategory(e.target.value);
                setEditRecSubCategory('');
              }}
              options={editRecCategories.map((c) => ({ value: c.name, label: c.name }))}
            />
            <Field
              type="select"
              label="Dompet"
              value={editRecWallet}
              onChange={(e) => setEditRecWallet(e.target.value)}
              options={activeWallets.map((w) => ({ value: w.name, label: w.name }))}
            />
          </FormRow>
          {editRecSubs.length > 0 && (
            <Field
              type="select"
              label="Sub-Kategori (opsional)"
              value={editRecSubCategory}
              onChange={(e) => setEditRecSubCategory(e.target.value)}
              options={[
                { value: '', label: '— Tanpa Sub-Kategori —' },
                ...editRecSubs.map((s) => ({ value: s, label: s }))
              ]}
            />
          )}
          <FormRow cols={2}>
            <Field
              type="select"
              label="Role Penanggung Jawab"
              value={editRecRole}
              onChange={(e) => setEditRecRole(e.target.value)}
              options={roleOptions.map((r) => ({ value: r.id, label: r.label }))}
            />
            <Field
              label="Tanggal Rutin (1–28)"
              inputType="number"
              value={editRecDay}
              onChange={(e) => setEditRecDay(e.target.value)}
              inputProps={{ min: 1, max: 28 }}
            />
          </FormRow>
        </Stack>
      </LippoDialog>

      {/* Dialog Edit Target Tabungan */}
      <LippoDialog
        open={Boolean(editingGoal)}
        onClose={() => !updatingGoal && setEditingGoal(null)}
        title="Edit Target Tabungan"
        description="Sesuaikan nama target, nominal target, saldo terkumpul, atau tenggat waktu."
        loading={updatingGoal}
        actions={
          <>
            <Button variant="outlined" color="secondary" onClick={() => setEditingGoal(null)} disabled={updatingGoal}>
              Batal
            </Button>
            <Button
              variant="contained"
              color="secondary"
              onClick={handleSaveEditGoal}
              disabled={updatingGoal}
              startIcon={updatingGoal ? <CircularProgress size={14} color="inherit" /> : undefined}
            >
              {updatingGoal ? 'Menyimpan...' : 'Simpan Perubahan'}
            </Button>
          </>
        }
      >
        <Stack spacing={2}>
          <Field label="Nama Target Tabungan" required value={editGoalTitle} onChange={(e) => setEditGoalTitle(e.target.value)} />
          <FormRow cols={2}>
            <Field
              label="Target Nominal"
              required
              prefix="Rp"
              value={editGoalTarget}
              onChange={(e) => setEditGoalTarget(formatNumericInput(e.target.value))}
              inputProps={{ inputMode: 'numeric' }}
            />
            <Field
              label="Sudah Terkumpul"
              prefix="Rp"
              value={editGoalCurrent}
              onChange={(e) => setEditGoalCurrent(formatNumericInput(e.target.value))}
              inputProps={{ inputMode: 'numeric' }}
            />
          </FormRow>
          <FormRow cols={2}>
            <Field
              type="select"
              label="Penanggung Jawab"
              value={editGoalOwner}
              onChange={(e) => setEditGoalOwner(e.target.value)}
              options={roleOptions.map((r) => ({ value: r.id, label: r.label }))}
            />
            <Field
              label="Tenggat (opsional)"
              inputType="date"
              value={editGoalDeadline}
              onChange={(e) => setEditGoalDeadline(e.target.value)}
            />
          </FormRow>
        </Stack>
      </LippoDialog>

      {/* Dialog Setor Tabungan (+ Nabung) */}
      <LippoDialog
        open={Boolean(depositGoal)}
        onClose={() => !depositing && setDepositGoal(null)}
        title="Setor Tabungan"
        description={depositGoal ? `Tambahkan saldo ke target "${depositGoal.title}".` : ''}
        dirty={parseNumericInput(depositAmount) > 0}
        loading={depositing}
        actions={
          <>
            <Button variant="outlined" color="secondary" onClick={() => setDepositGoal(null)} disabled={depositing}>
              Batal
            </Button>
            <Button
              variant="contained"
              color="secondary"
              onClick={handleDepositGoal}
              disabled={depositing}
              startIcon={depositing ? <CircularProgress size={14} color="inherit" /> : undefined}
            >
              {depositing ? 'Menyimpan...' : 'Simpan Setoran'}
            </Button>
          </>
        }
      >
        {depositGoal && (
          <Stack spacing={2}>
            <Box
              sx={{
                p: 1.75,
                borderRadius: '8px',
                bgcolor: 'var(--color-black-200)',
                border: '1px solid var(--color-black-400)'
              }}
            >
              <Stack direction="row" justifyContent="space-between" sx={{ mb: 0.5 }}>
                <Typography sx={{ fontSize: '0.75rem', color: 'var(--color-text-secondary)' }}>Terkumpul Saat Ini</Typography>
                <Typography sx={{ fontSize: '0.875rem', fontWeight: 600 }}>{formatRupiah(depositGoal.currentAmount)}</Typography>
              </Stack>
              <Stack direction="row" justifyContent="space-between">
                <Typography sx={{ fontSize: '0.75rem', color: 'var(--color-text-secondary)' }}>Target</Typography>
                <Typography sx={{ fontSize: '0.875rem', fontWeight: 600 }}>{formatRupiah(depositGoal.targetAmount)}</Typography>
              </Stack>
            </Box>

            <Box>
              <Field
                label="Nominal Setoran"
                required
                prefix="Rp"
                placeholder="Contoh: 250.000"
                value={depositAmount}
                onChange={(e) => setDepositAmount(formatNumericInput(e.target.value))}
                inputProps={{ inputMode: 'numeric' }}
              />
              <Stack direction="row" flexWrap="wrap" gap={0.75} sx={{ mt: 1 }}>
                {DEPOSIT_PRESETS.map((val) => (
                  <Chip
                    key={val}
                    size="small"
                    label={`+${formatCompactRupiah(val)}`}
                    clickable
                    onClick={() => setDepositAmount(formatNumericInput(parseNumericInput(depositAmount) + val))}
                    sx={{ bgcolor: 'var(--color-black-300)', color: 'var(--color-text-primary)', fontWeight: 500 }}
                  />
                ))}
              </Stack>
            </Box>

            <FormControlLabel
              control={<Checkbox checked={recordAsExpense} onChange={(e) => setRecordAsExpense(e.target.checked)} />}
              label={`Catat juga sebagai transaksi Tabungan (${activeRole}) hari ini`}
            />

            {recordAsExpense && (
              <Field
                type="select"
                size="small"
                label="Sumber Dompet Setoran"
                value={depositWallet}
                onChange={(e) => setDepositWallet(e.target.value)}
                options={activeWallets.map((w) => ({ value: w.name, label: w.name }))}
              />
            )}
          </Stack>
        )}
      </LippoDialog>

      {/* Konfirmasi Hapus Template Rutin */}
      <LippoAlertDialog
        open={Boolean(deleteRecTarget)}
        severity="error"
        destructive
        loading={deleting}
        title="Hapus Template Rutin?"
        description={
          deleteRecTarget
            ? `Template "${deleteRecTarget.title}" (${formatRupiah(deleteRecTarget.amount)} • ${deleteRecTarget.role}) akan dihapus dari daftar rutin. Riwayat transaksi yang sudah tercatat tetap aman.`
            : ''
        }
        cancelLabel="Batal"
        confirmLabel={deleting ? 'Menghapus...' : 'Ya, Hapus'}
        onCancel={() => !deleting && setDeleteRecTarget(null)}
        onConfirm={confirmDeleteRecurring}
      />

      {/* Konfirmasi Hapus Target Tabungan */}
      <LippoAlertDialog
        open={Boolean(deleteGoalTarget)}
        severity="error"
        destructive
        loading={deleting}
        title="Hapus Target Tabungan?"
        description={
          deleteGoalTarget
            ? `Target "${deleteGoalTarget.title}" (${formatRupiah(deleteGoalTarget.currentAmount)} / ${formatRupiah(deleteGoalTarget.targetAmount)}) akan dihapus dari daftar tabungan keluarga.`
            : ''
        }
        cancelLabel="Batal"
        confirmLabel={deleting ? 'Menghapus...' : 'Ya, Hapus'}
        onCancel={() => !deleting && setDeleteGoalTarget(null)}
        onConfirm={confirmDeleteGoal}
      />
    </>
  );
}
