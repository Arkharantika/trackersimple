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
  CheckCircle as IconCheck,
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
  CATEGORIES,
  ROLES,
  RecurringItem,
  RoleId,
  SavingsGoal,
  TxType,
  WALLETS,
  formatCompactRupiah,
  formatNumericInput,
  formatRupiah,
  getMonthFullLabel,
  getRoleMeta,
  getTodayDate,
  parseNumericInput
} from 'lib/constants';

const DEPOSIT_PRESETS = [50000, 100000, 250000, 500000, 1000000];

export default function RutinTabunganPage() {
  const { month, monthTransactions, recurring, goals, activeRole, fetchDashboard, notify } = useTracker();

  // Form Tagihan & Pemasukan Rutin
  const [recTitle, setRecTitle] = useState('');
  const [recType, setRecType] = useState<TxType>('expense');
  const [recAmount, setRecAmount] = useState('');
  const [recCategory, setRecCategory] = useState('Tagihan & Utilitas');
  const [recWallet, setRecWallet] = useState(WALLETS[1]);
  const [recRole, setRecRole] = useState<RoleId>(activeRole);
  const [recDay, setRecDay] = useState('1');
  const [savingRec, setSavingRec] = useState(false);
  const [loggingRecId, setLoggingRecId] = useState('');

  // Form Target Tabungan
  const [goalTitle, setGoalTitle] = useState('');
  const [goalTarget, setGoalTarget] = useState('');
  const [goalCurrent, setGoalCurrent] = useState('');
  const [goalDeadline, setGoalDeadline] = useState('');
  const [goalOwner, setGoalOwner] = useState<RoleId>(activeRole);
  const [savingGoal, setSavingGoal] = useState(false);

  // Modal Setor Tabungan (+ Nabung)
  const [depositGoal, setDepositGoal] = useState<SavingsGoal | null>(null);
  const [depositAmount, setDepositAmount] = useState('');
  const [recordAsExpense, setRecordAsExpense] = useState(true);
  const [depositing, setDepositing] = useState(false);

  // Konfirmasi Hapus
  const [deleteRecTarget, setDeleteRecTarget] = useState<RecurringItem | null>(null);
  const [deleteGoalTarget, setDeleteGoalTarget] = useState<SavingsGoal | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loggedRecurringIds = useMemo(() => {
    const set = new Set<string>();
    monthTransactions.forEach((tx) => {
      if (tx.recurringId) set.add(tx.recurringId);
    });
    return set;
  }, [monthTransactions]);

  function handleRecTypeChange(nextType: TxType) {
    setRecType(nextType);
    const list = CATEGORIES[nextType];
    if (!list.includes(recCategory)) setRecCategory(list[0]);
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
          wallet: recWallet,
          role: recRole,
          dayOfMonth: Number(recDay) || 1
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal menambah template rutin.');
      setRecTitle('');
      setRecAmount('');
      await fetchDashboard({}, true);
      notify('Template transaksi rutin ditambahkan.', 'success');
    } catch (err: any) {
      notify(err?.message || 'Gagal menambah template rutin.', 'error');
    } finally {
      setSavingRec(false);
    }
  }

  async function handleLogRecurring(item: RecurringItem) {
    if (loggingRecId) return;
    setLoggingRecId(item.id);
    const dayPadded = String(item.dayOfMonth || 1).padStart(2, '0');
    const date = `${month}-${dayPadded}`;
    try {
      const res = await fetch('/api/transactions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: item.type,
          amount: item.amount,
          category: item.category,
          wallet: item.wallet,
          role: item.role,
          createdBy: item.role,
          date,
          note: `${item.title} (Rutin)`,
          recurringId: item.id
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal mencatat transaksi rutin.');
      await fetchDashboard({}, true);
      notify(`"${item.title}" berhasil dicatat untuk ${getMonthFullLabel(month)}.`, 'success');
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

      if (recordAsExpense) {
        await fetch('/api/transactions', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            type: 'expense',
            amount: addAmount,
            category: 'Tabungan & Cicilan',
            wallet: WALLETS[1],
            role: activeRole,
            createdBy: activeRole,
            date: getTodayDate(),
            note: `Setor tabungan: ${depositGoal.title}`
          })
        });
      }

      const title = depositGoal.title;
      setDepositGoal(null);
      setDepositAmount('');
      await fetchDashboard({}, true);
      notify(`Setoran ${formatRupiah(addAmount)} ditambahkan ke "${title}".`, 'success', 'Tabungan Bertambah');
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
        description={`Kelola tagihan rutin bulanan (catat 1 klik ke ${getMonthFullLabel(month)}) dan target tabungan keluarga`}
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
                  onChange={(e) => setRecCategory(e.target.value)}
                  options={CATEGORIES[recType].map((c) => ({ value: c, label: c }))}
                />
                <Field
                  type="select"
                  size="small"
                  label="Dompet"
                  value={recWallet}
                  onChange={(e) => setRecWallet(e.target.value)}
                  options={WALLETS.map((w) => ({ value: w, label: w }))}
                />
              </FormRow>

              <FormRow cols={2}>
                <Field
                  type="select"
                  size="small"
                  label="Role Penanggung Jawab"
                  value={recRole}
                  onChange={(e) => setRecRole(e.target.value as RoleId)}
                  options={ROLES.map((r) => ({ value: r.id, label: r.label }))}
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
                const roleMeta = getRoleMeta(item.role);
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
                        Tgl {item.dayOfMonth} • {item.category} • {item.wallet}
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
                      <Stack direction="row" spacing={0.75} alignItems="center">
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
                  onChange={(e) => setGoalOwner(e.target.value as RoleId)}
                  options={ROLES.map((r) => ({ value: r.id, label: r.label }))}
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
                const roleMeta = getRoleMeta(goal.ownerRole);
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
                        {goal.deadline ? `Tenggat: ${goal.deadline}` : 'Tanpa tenggat'}
                      </Typography>
                      <Stack direction="row" spacing={0.75} alignItems="center">
                        <Button
                          size="small"
                          variant="outlined"
                          color="secondary"
                          onClick={() => {
                            setDepositGoal(goal);
                            setDepositAmount('');
                            setRecordAsExpense(true);
                          }}
                          sx={{ minHeight: 30, py: 0.5 }}
                        >
                          + Nabung
                        </Button>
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
