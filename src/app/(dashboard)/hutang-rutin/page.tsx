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
  ClockCounterClockwise as IconHistory,
  Handshake as IconDebt,
  Money as IconMoney,
  PencilSimple as IconPencil,
  Plus as IconPlus,
  Repeat as IconRepeat,
  Trash as IconTrash
} from '@phosphor-icons/react';

import PageHeader from 'ui-component/extended/PageHeader';
import { FormRow, FormSection, FormStack } from 'ui-component/extended/FormLayout';
import Field from 'ui-component/extended/Field';
import StatusPill from 'ui-component/extended/StatusPill';
import LippoTabs from 'ui-component/extended/LippoTabs';
import EmptyState from 'ui-component/extended/EmptyState';
import LippoDialog from 'ui-component/extended/LippoDialog';
import LippoAlertDialog from 'ui-component/extended/LippoAlertDialog';
import LippoAlert from 'ui-component/extended/LippoAlert';
import { LippoLinearProgress } from 'ui-component/extended/LippoProgress';

import { useTracker } from 'contexts/TrackerContext';
import {
  CategoryType,
  DebtItem,
  DebtType,
  RecurringItem,
  diffDaysFromToday,
  formatDateDisplay,
  formatNumericInput,
  formatRupiah,
  getMonthFullLabel,
  getRoleMeta,
  getTodayDate,
  parseNumericInput,
  resolveRecurringDateInCycle
} from 'lib/constants';

type PageTab = 'debts' | 'recurring';

export default function HutangRutinPage() {
  const {
    users,
    activeExpenseCategories,
    activeIncomeCategories,
    activeWallets,
    getSubCategoriesFor,
    month,
    cycleStartDay,
    monthTransactions,
    recurring,
    debts,
    wallet: defaultWallet,
    metrics,
    fetchDashboard,
    notify
  } = useTracker();

  const [activeTab, setActiveTab] = useState<PageTab>('debts');

  // ==================== STATE HUTANG & PIUTANG ==================== //
  const [debtFilter, setDebtFilter] = useState<'all' | 'payable' | 'receivable' | 'open' | 'paid'>('all');
  const [debtModalOpen, setDebtModalOpen] = useState(false);
  const [editingDebt, setEditingDebt] = useState<DebtItem | null>(null);
  const [dType, setDType] = useState<DebtType>('payable');
  const [dPerson, setDPerson] = useState('');
  const [dTitle, setDTitle] = useState('');
  const [dTotal, setDTotal] = useState('');
  const [dPaid, setDPaid] = useState('');
  const [dDueDate, setDDueDate] = useState('');
  const [dNote, setDNote] = useState('');
  const [savingDebt, setSavingDebt] = useState(false);
  const [debtError, setDebtError] = useState('');

  // Modal Cicilan / Pelunasan
  const [payDebt, setPayDebt] = useState<DebtItem | null>(null);
  const [payAmount, setPayAmount] = useState('');
  const [payWallet, setPayWallet] = useState('');
  const [payDate, setPayDate] = useState(() => getTodayDate());
  const [payNote, setPayNote] = useState('');
  const [payRecordTx, setPayRecordTx] = useState(true);
  const [paying, setPaying] = useState(false);
  const [payError, setPayError] = useState('');

  // Modal Riwayat Cicilan
  const [historyDebt, setHistoryDebt] = useState<DebtItem | null>(null);

  // ==================== STATE TAGIHAN RUTIN ==================== //
  const [recTitle, setRecTitle] = useState('');
  const [recType, setRecType] = useState<CategoryType>('expense');
  const [recAmount, setRecAmount] = useState('');
  const [recCategory, setRecCategory] = useState('Tagihan & Utilitas');
  const [recSubCategory, setRecSubCategory] = useState('');
  const [recWallet, setRecWallet] = useState('');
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
  const [editRecDay, setEditRecDay] = useState('1');
  const [updatingRec, setUpdatingRec] = useState(false);

  // Konfirmasi Hapus
  const [deleteDebtTarget, setDeleteDebtTarget] = useState<DebtItem | null>(null);
  const [deleteRecTarget, setDeleteRecTarget] = useState<RecurringItem | null>(null);
  const [deleting, setDeleting] = useState(false);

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

  const filteredDebts = useMemo(() => {
    return debts.filter((d) => {
      if (debtFilter === 'payable') return d.type === 'payable';
      if (debtFilter === 'receivable') return d.type === 'receivable';
      if (debtFilter === 'open') return d.status === 'open';
      if (debtFilter === 'paid') return d.status === 'paid';
      return true;
    });
  }, [debts, debtFilter]);

  // ==================== HANDLERS HUTANG / PIUTANG ==================== //
  function openCreateDebt(type: DebtType = 'payable') {
    setEditingDebt(null);
    setDType(type);
    setDPerson('');
    setDTitle('');
    setDTotal('');
    setDPaid('');
    setDDueDate('');
    setDNote('');
    setDebtError('');
    setDebtModalOpen(true);
  }

  function openEditDebt(item: DebtItem) {
    setEditingDebt(item);
    setDType(item.type);
    setDPerson(item.person);
    setDTitle(item.title);
    setDTotal(formatNumericInput(item.totalAmount));
    setDPaid(formatNumericInput(item.paidAmount));
    setDDueDate(item.dueDate || '');
    setDNote(item.note || '');
    setDebtError('');
    setDebtModalOpen(true);
  }

  function openPayModal(item: DebtItem) {
    const remain = Math.max(0, item.totalAmount - item.paidAmount);
    setPayDebt(item);
    setPayAmount(formatNumericInput(remain));
    setPayWallet(defaultWallet || activeWallets[0]?.name || '');
    setPayDate(getTodayDate());
    setPayNote('');
    setPayRecordTx(true);
    setPayError('');
  }

  async function handleSaveDebt() {
    if (savingDebt) return;
    const totalAmount = parseNumericInput(dTotal);
    const paidAmount = parseNumericInput(dPaid);
    if (!dPerson.trim() || !dTitle.trim() || totalAmount <= 0) {
      setDebtError('Nama pihak, keterangan, dan nominal wajib diisi.');
      return;
    }

    setSavingDebt(true);
    setDebtError('');
    try {
      if (editingDebt) {
        const res = await fetch(`/api/debts/${editingDebt.id}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            type: dType,
            person: dPerson.trim(),
            title: dTitle.trim(),
            totalAmount,
            paidAmount,
            dueDate: dDueDate,
            note: dNote.trim()
          })
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Gagal memperbarui catatan.');
        notify('Catatan hutang/piutang diperbarui.', 'success', 'Diperbarui');
      } else {
        const res = await fetch('/api/debts', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            type: dType,
            person: dPerson.trim(),
            title: dTitle.trim(),
            totalAmount,
            paidAmount,
            dueDate: dDueDate,
            note: dNote.trim()
          })
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Gagal menyimpan catatan.');
        notify(`${dType === 'payable' ? 'Hutang' : 'Piutang'} "${dPerson.trim()}" ditambahkan.`, 'success', 'Tersimpan');
      }
      setDebtModalOpen(false);
      await fetchDashboard({}, true);
    } catch (err: any) {
      setDebtError(err?.message || 'Gagal menyimpan catatan.');
    } finally {
      setSavingDebt(false);
    }
  }

  async function handleSubmitPayment() {
    if (!payDebt || paying) return;
    const paymentAmount = parseNumericInput(payAmount);
    if (paymentAmount <= 0) {
      setPayError('Nominal pembayaran harus lebih dari Rp 0.');
      return;
    }

    setPaying(true);
    setPayError('');
    try {
      const res = await fetch(`/api/debts/${payDebt.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          paymentAmount,
          wallet: payWallet,
          date: payDate,
          note: payNote.trim(),
          recordTransaction: payRecordTx
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal mencatat pembayaran.');
      setPayDebt(null);
      await fetchDashboard({}, true);
      notify(
        payDebt.type === 'payable'
          ? `Pembayaran hutang ${formatRupiah(paymentAmount)} tercatat.`
          : `Penerimaan piutang ${formatRupiah(paymentAmount)} tercatat.`,
        'success',
        'Pembayaran Tercatat'
      );
    } catch (err: any) {
      setPayError(err?.message || 'Gagal mencatat pembayaran.');
    } finally {
      setPaying(false);
    }
  }

  async function confirmDeleteDebt() {
    if (!deleteDebtTarget || deleting) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/debts/${deleteDebtTarget.id}`, { method: 'DELETE' });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Gagal menghapus catatan.');
      setDeleteDebtTarget(null);
      await fetchDashboard({}, true);
      notify('Catatan hutang/piutang dihapus.', 'success');
    } catch (err: any) {
      notify(err?.message || 'Gagal menghapus catatan.', 'error');
    } finally {
      setDeleting(false);
    }
  }

  // ==================== HANDLERS TAGIHAN RUTIN ==================== //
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
    setEditRecDay(String(item.dayOfMonth || 1));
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
          dayOfMonth: Number(editRecDay) || 1
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal memperbarui template rutin.');
      setEditingRec(null);
      await fetchDashboard({}, true);
      notify('Template rutin diperbarui.', 'success', 'Diperbarui');
    } catch (err: any) {
      notify(err?.message || 'Gagal memperbarui template rutin.', 'error');
    } finally {
      setUpdatingRec(false);
    }
  }

  async function handleLogRecurring(item: RecurringItem) {
    if (loggingRecId) return;
    setLoggingRecId(item.id);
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
          date,
          note: `${item.title} (Rutin)`,
          tag: 'Rutin',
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

  return (
    <>
      <PageHeader
        title="Hutang & Tagihan Rutin"
        description="Kelola catatan hutang-piutang (cicilan & jatuh tempo) serta template tagihan rutin bulanan 1-klik"
        actions={
          activeTab === 'debts' ? (
            <Button
              size="small"
              variant="contained"
              color="secondary"
              startIcon={<IconPlus size={15} />}
              onClick={() => openCreateDebt('payable')}
            >
              Catat Hutang / Piutang
            </Button>
          ) : undefined
        }
      />

      <FormStack>
        <Box sx={{ borderBottom: '1px solid var(--color-black-400)', overflowX: 'auto' }}>
          <LippoTabs
            ariaLabel="Tab Hutang dan Rutin"
            level="page"
            value={activeTab}
            onChange={(val) => setActiveTab(val as PageTab)}
            items={[
              {
                value: 'debts',
                label: 'Hutang & Piutang',
                icon: <IconDebt size={15} />,
                count: debts.filter((d) => d.status === 'open').length
              },
              {
                value: 'recurring',
                label: 'Tagihan Rutin',
                icon: <IconRepeat size={15} />,
                count: metrics.pendingRecurringCount
              }
            ]}
          />
        </Box>

        {/* ==================== TAB 1: HUTANG & PIUTANG ==================== */}
        {activeTab === 'debts' && (
          <>
            <Box
              sx={{
                display: 'grid',
                gap: '16px',
                gridTemplateColumns: { xs: '1fr', sm: 'repeat(3, minmax(0, 1fr))' }
              }}
            >
              <Box sx={{ p: 2, borderRadius: '10px', bgcolor: 'var(--lippo-stat-mahogany, var(--color-mahogany-700))', color: '#FFFFFF' }}>
                <Typography sx={{ fontSize: '0.8125rem', color: 'rgba(255,255,255,0.82)' }}>Total Hutang Belum Lunas</Typography>
                <Typography sx={{ fontSize: '1.375rem', fontWeight: 700, fontVariantNumeric: 'tabular-nums', mt: 0.5 }}>
                  {formatRupiah(metrics.totalPayableOpen)}
                </Typography>
                <Typography sx={{ fontSize: '0.75rem', color: 'rgba(255,255,255,0.78)' }}>
                  Kewajiban yang harus dibayar
                </Typography>
              </Box>
              <Box sx={{ p: 2, borderRadius: '10px', bgcolor: 'var(--lippo-stat-ocean, var(--color-additional-ocean-solid))', color: '#FFFFFF' }}>
                <Typography sx={{ fontSize: '0.8125rem', color: 'rgba(255,255,255,0.82)' }}>Total Piutang Belum Diterima</Typography>
                <Typography sx={{ fontSize: '1.375rem', fontWeight: 700, fontVariantNumeric: 'tabular-nums', mt: 0.5 }}>
                  {formatRupiah(metrics.totalReceivableOpen)}
                </Typography>
                <Typography sx={{ fontSize: '0.75rem', color: 'rgba(255,255,255,0.78)' }}>
                  Uang yang dipinjam pihak lain
                </Typography>
              </Box>
              <Box sx={{ p: 2, borderRadius: '10px', bgcolor: 'var(--lippo-status-additional-bg, var(--color-brass-700))', color: '#FFFFFF' }}>
                <Typography sx={{ fontSize: '0.8125rem', color: 'rgba(255,255,255,0.82)' }}>Mendekati / Lewat Jatuh Tempo</Typography>
                <Typography sx={{ fontSize: '1.375rem', fontWeight: 700, fontVariantNumeric: 'tabular-nums', mt: 0.5 }}>
                  {metrics.overdueDebtCount} catatan
                </Typography>
                <Typography sx={{ fontSize: '0.75rem', color: 'rgba(255,255,255,0.78)' }}>
                  Dalam 7 hari ke depan atau sudah lewat
                </Typography>
              </Box>
            </Box>

            <FormSection
              title="Daftar Hutang & Piutang"
              subtitle="Mendukung cicilan sebagian maupun pelunasan penuh, serta sinkron otomatis dengan saldo dompet."
              actions={
                <Stack direction="row" flexWrap="wrap" gap={0.75}>
                  {(
                    [
                      ['all', 'Semua'],
                      ['payable', 'Hutang Saya'],
                      ['receivable', 'Piutang'],
                      ['open', 'Belum Lunas'],
                      ['paid', 'Lunas']
                    ] as const
                  ).map(([key, label]) => {
                    const active = debtFilter === key;
                    return (
                      <Chip
                        key={key}
                        size="small"
                        label={label}
                        clickable
                        onClick={() => setDebtFilter(key)}
                        sx={{
                          bgcolor: active ? 'var(--lippo-solid-mahogany, var(--color-mahogany-700))' : 'var(--color-black-300)',
                          color: active ? '#FFFFFF' : 'var(--color-text-primary)',
                          fontWeight: active ? 600 : 500
                        }}
                      />
                    );
                  })}
                </Stack>
              }
            >
              {filteredDebts.length === 0 ? (
                <EmptyState
                  headingLevel="h3"
                  illustration={
                    <Box sx={{ width: 56, height: 56, borderRadius: '50%', bgcolor: 'var(--color-black-300)', color: 'var(--color-text-secondary)', display: 'grid', placeItems: 'center' }}>
                      <IconDebt size={28} />
                    </Box>
                  }
                  title="Belum ada catatan hutang/piutang"
                  description="Catat pinjaman, cicilan, atau talangan agar selalu terpantau jatuh temponya."
                />
              ) : (
                <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', md: 'repeat(2, minmax(0, 1fr))' } }}>
                  {filteredDebts.map((item) => {
                    const remain = Math.max(0, item.totalAmount - item.paidAmount);
                    const pct = item.totalAmount > 0 ? Math.min(100, Math.round((item.paidAmount / item.totalAmount) * 100)) : 0;
                    const daysLeft = item.status === 'open' ? diffDaysFromToday(item.dueDate) : null;
                    const isPayable = item.type === 'payable';

                    return (
                      <Box
                        key={item.id}
                        sx={{
                          p: 2,
                          borderRadius: '10px',
                          border: '1px solid var(--color-black-400)',
                          bgcolor: item.status === 'paid' ? 'var(--color-black-200)' : 'var(--color-background-primary)',
                          display: 'flex',
                          flexDirection: 'column',
                          gap: 1.25
                        }}
                      >
                        <Stack direction="row" justifyContent="space-between" alignItems="flex-start" gap={1}>
                          <Box sx={{ minWidth: 0 }}>
                            <Stack direction="row" spacing={0.75} alignItems="center" flexWrap="wrap" sx={{ mb: 0.35 }}>
                              <StatusPill
                                label={isPayable ? 'Hutang Saya' : 'Piutang'}
                                type={isPayable ? 'error' : 'info'}
                                size="small"
                              />
                              <Typography sx={{ fontSize: '0.9375rem', fontWeight: 700, color: 'var(--color-text-primary)' }}>
                                {item.person}
                              </Typography>
                            </Stack>
                            <Typography sx={{ fontSize: '0.8125rem', color: 'var(--color-text-secondary)' }}>
                              {item.title}
                            </Typography>
                          </Box>

                          {item.status === 'paid' ? (
                            <StatusPill label="Lunas" type="success" size="small" icon={<IconCheck size={12} />} />
                          ) : daysLeft !== null && daysLeft < 0 ? (
                            <StatusPill label={`Lewat ${Math.abs(daysLeft)} hr`} type="error" size="small" />
                          ) : daysLeft !== null && daysLeft <= 7 ? (
                            <StatusPill label={daysLeft === 0 ? 'Jatuh Tempo Hari Ini' : `H-${daysLeft}`} type="waiting" size="small" />
                          ) : (
                            <StatusPill label={`${pct}%`} type="additional" size="small" />
                          )}
                        </Stack>

                        <Stack direction="row" justifyContent="space-between" alignItems="baseline" flexWrap="wrap" gap={1}>
                          <Typography sx={{ fontSize: '1rem', fontWeight: 700, fontVariantNumeric: 'tabular-nums', color: 'var(--color-text-primary)' }}>
                            Sisa: {formatRupiah(remain)}
                          </Typography>
                          <Typography sx={{ fontSize: '0.75rem', color: 'var(--color-text-secondary)' }}>
                            Terbayar {formatRupiah(item.paidAmount)} / {formatRupiah(item.totalAmount)}
                          </Typography>
                        </Stack>

                        <LippoLinearProgress label={`Progres ${item.title}`} value={pct} minimal />

                        <Stack
                          direction="row"
                          justifyContent="space-between"
                          alignItems="center"
                          flexWrap="wrap"
                          gap={1}
                          sx={{ pt: 1, borderTop: '1px solid var(--color-black-400)' }}
                        >
                          <Typography sx={{ fontSize: '0.75rem', color: 'var(--color-text-secondary)' }}>
                            {item.dueDate ? `Jatuh tempo: ${formatDateDisplay(item.dueDate)}` : 'Tanpa jatuh tempo'}
                          </Typography>
                          <Stack direction="row" spacing={0.5} alignItems="center">
                            {item.status === 'open' && (
                              <Button
                                size="small"
                                variant="outlined"
                                color="secondary"
                                startIcon={<IconMoney size={14} />}
                                onClick={() => openPayModal(item)}
                                sx={{ minHeight: 30, py: 0.25 }}
                              >
                                {isPayable ? 'Bayar' : 'Terima'}
                              </Button>
                            )}
                            <Tooltip title={`Riwayat cicilan (${item.payments.length})`}>
                              <IconButton size="small" onClick={() => setHistoryDebt(item)} sx={{ color: 'var(--color-text-secondary)' }}>
                                <IconHistory size={15} />
                              </IconButton>
                            </Tooltip>
                            <Tooltip title="Edit catatan">
                              <IconButton size="small" onClick={() => openEditDebt(item)} sx={{ color: 'var(--color-text-secondary)' }}>
                                <IconPencil size={15} />
                              </IconButton>
                            </Tooltip>
                            <Tooltip title="Hapus catatan">
                              <IconButton size="small" onClick={() => setDeleteDebtTarget(item)} sx={{ color: 'var(--color-accent-coral-solid)' }}>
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
          </>
        )}

        {/* ==================== TAB 2: TAGIHAN & PEMASUKAN RUTIN ==================== */}
        {activeTab === 'recurring' && (
          <Box sx={{ display: 'grid', gap: '20px', alignItems: 'start', gridTemplateColumns: { xs: '1fr', lg: '400px minmax(0, 1fr)' } }}>
            <FormSection
              title="Tambah Template Rutin"
              subtitle="Simpan tagihan bulanan (Listrik, WiFi, SPP, Gaji) lalu catat 1 klik tiap siklus."
            >
              <Box component="form" onSubmit={handleAddRecurring}>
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
                            bgcolor: active ? activeBg : 'transparent',
                            color: active ? activeFg : 'var(--color-text-secondary)'
                          }}
                        >
                          {label}
                        </Box>
                      );
                    })}
                  </Box>

                  <Field
                    size="small"
                    label="Nama Tagihan / Rutin"
                    required
                    placeholder="WiFi, Listrik, SPP, Gaji..."
                    value={recTitle}
                    onChange={(e) => setRecTitle(e.target.value)}
                  />

                  <FormRow cols={2}>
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
                    <Field
                      size="small"
                      label="Tanggal Rutin (1–28)"
                      inputType="number"
                      value={recDay}
                      onChange={(e) => setRecDay(e.target.value)}
                      inputProps={{ min: 1, max: 28 }}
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

                  <Button
                    type="submit"
                    variant="contained"
                    color="secondary"
                    fullWidth
                    disabled={savingRec}
                    startIcon={savingRec ? <CircularProgress size={14} color="inherit" /> : <IconPlus size={14} />}
                  >
                    {savingRec ? 'Menyimpan...' : 'Tambah Template Rutin'}
                  </Button>
                </Stack>
              </Box>
            </FormSection>

            <FormSection
              title={`Daftar Rutin — Siklus ${getMonthFullLabel(month)}`}
              subtitle={
                metrics.pendingRecurringCount > 0
                  ? `${metrics.pendingRecurringCount} item belum dicatat (estimasi tagihan tersisa: ${formatRupiah(metrics.pendingRecurringAmount)})`
                  : 'Semua template rutin untuk siklus ini sudah tercatat.'
              }
            >
              {recurring.length === 0 ? (
                <EmptyState
                  headingLevel="h3"
                  illustration={
                    <Box sx={{ width: 56, height: 56, borderRadius: '50%', bgcolor: 'var(--color-black-300)', color: 'var(--color-text-secondary)', display: 'grid', placeItems: 'center' }}>
                      <IconRepeat size={28} />
                    </Box>
                  }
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
                              <IconButton size="small" onClick={() => openEditRecurring(item)} sx={{ color: 'var(--color-text-secondary)' }}>
                                <IconPencil size={15} />
                              </IconButton>
                            </Tooltip>
                            <Tooltip title="Hapus template rutin">
                              <IconButton size="small" onClick={() => setDeleteRecTarget(item)} sx={{ color: 'var(--color-accent-coral-solid)' }}>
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
        )}
      </FormStack>

      {/* Dialog Tambah / Edit Hutang & Piutang */}
      <LippoDialog
        open={debtModalOpen}
        onClose={() => !savingDebt && setDebtModalOpen(false)}
        title={editingDebt ? `Edit Catatan: ${editingDebt.person}` : 'Catat Hutang / Piutang Baru'}
        description="Simpan rincian pinjaman, cicilan, atau talangan beserta tanggal jatuh temponya."
        loading={savingDebt}
        actions={
          <>
            <Button variant="outlined" color="secondary" onClick={() => setDebtModalOpen(false)} disabled={savingDebt}>
              Batal
            </Button>
            <Button
              variant="contained"
              color="secondary"
              onClick={handleSaveDebt}
              disabled={savingDebt}
              startIcon={savingDebt ? <CircularProgress size={14} color="inherit" /> : undefined}
            >
              {savingDebt ? 'Menyimpan...' : 'Simpan Catatan'}
            </Button>
          </>
        }
      >
        <Stack spacing={2}>
          <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 1 }}>
            {(
              [
                ['payable', 'Hutang Saya', 'var(--color-accent-coral-background-fill)', 'var(--color-status-error-text)'],
                ['receivable', 'Piutang (Tagihan)', 'var(--color-accent-blue-background-fill)', 'var(--color-status-info-text)']
              ] as const
            ).map(([key, label, activeBg, activeFg]) => {
              const active = dType === key;
              return (
                <Box
                  key={key}
                  component="button"
                  type="button"
                  onClick={() => setDType(key)}
                  sx={{
                    minHeight: 40,
                    px: 1,
                    py: 0.75,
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
            <Field
              label="Nama Orang / Pihak"
              required
              placeholder="Andi, Bank BCA, Rekan Kantor..."
              value={dPerson}
              onChange={(e) => setDPerson(e.target.value)}
            />
            <Field
              label="Keterangan"
              required
              placeholder="Cicilan HP, Talangan makan..."
              value={dTitle}
              onChange={(e) => setDTitle(e.target.value)}
            />
          </FormRow>
          <FormRow cols={2}>
            <Field
              label="Total Nominal"
              required
              prefix="Rp"
              placeholder="1.000.000"
              value={dTotal}
              onChange={(e) => setDTotal(formatNumericInput(e.target.value))}
              inputProps={{ inputMode: 'numeric' }}
            />
            <Field
              label="Sudah Dibayar (opsional)"
              prefix="Rp"
              placeholder="0"
              value={dPaid}
              onChange={(e) => setDPaid(formatNumericInput(e.target.value))}
              inputProps={{ inputMode: 'numeric' }}
            />
          </FormRow>
          <FormRow cols={2}>
            <Field
              label="Tanggal Jatuh Tempo (opsional)"
              inputType="date"
              value={dDueDate}
              onChange={(e) => setDDueDate(e.target.value)}
            />
            <Field
              label="Catatan Tambahan"
              placeholder="No rekening / rincian cicilan..."
              value={dNote}
              onChange={(e) => setDNote(e.target.value)}
            />
          </FormRow>
          {debtError && <LippoAlert severity="error" title="Validasi" description={debtError} />}
        </Stack>
      </LippoDialog>

      {/* Dialog Cicilan / Pelunasan */}
      <LippoDialog
        open={Boolean(payDebt)}
        onClose={() => !paying && setPayDebt(null)}
        title={payDebt ? `${payDebt.type === 'payable' ? 'Bayar Hutang' : 'Terima Piutang'}: ${payDebt.person}` : 'Pembayaran'}
        description={payDebt ? `Catat pembayaran sebagian atau lunasi "${payDebt.title}".` : ''}
        loading={paying}
        actions={
          <>
            <Button variant="outlined" color="secondary" onClick={() => setPayDebt(null)} disabled={paying}>
              Batal
            </Button>
            <Button
              variant="contained"
              color="secondary"
              onClick={handleSubmitPayment}
              disabled={paying}
              startIcon={paying ? <CircularProgress size={14} color="inherit" /> : undefined}
            >
              {paying ? 'Menyimpan...' : 'Simpan Pembayaran'}
            </Button>
          </>
        }
      >
        {payDebt && (
          <Stack spacing={2}>
            <Box sx={{ p: 1.5, borderRadius: '8px', bgcolor: 'var(--color-black-200)', border: '1px solid var(--color-black-400)' }}>
              <Stack direction="row" justifyContent="space-between">
                <Typography sx={{ fontSize: '0.75rem', color: 'var(--color-text-secondary)' }}>Sisa Belum Lunas</Typography>
                <Typography sx={{ fontSize: '0.9375rem', fontWeight: 700 }}>
                  {formatRupiah(Math.max(0, payDebt.totalAmount - payDebt.paidAmount))}
                </Typography>
              </Stack>
            </Box>

            <FormRow cols={2}>
              <Field
                label="Nominal Pembayaran"
                required
                prefix="Rp"
                value={payAmount}
                onChange={(e) => setPayAmount(formatNumericInput(e.target.value))}
                inputProps={{ inputMode: 'numeric' }}
              />
              <Field
                label="Tanggal"
                required
                inputType="date"
                value={payDate}
                onChange={(e) => setPayDate(e.target.value)}
              />
            </FormRow>

            <FormRow cols={2}>
              <Field
                type="select"
                label={payDebt.type === 'payable' ? 'Bayar dari Dompet' : 'Masuk ke Dompet'}
                value={payWallet}
                onChange={(e) => setPayWallet(e.target.value)}
                options={activeWallets.map((w) => ({ value: w.name, label: w.name }))}
              />
              <Field
                label="Catatan (opsional)"
                placeholder="Cicilan ke-1, Transfer BCA..."
                value={payNote}
                onChange={(e) => setPayNote(e.target.value)}
              />
            </FormRow>

            <FormControlLabel
              control={<Checkbox checked={payRecordTx} onChange={(e) => setPayRecordTx(e.target.checked)} />}
              label={
                payDebt.type === 'payable'
                  ? `Catat otomatis sebagai Pengeluaran di dompet ${payWallet || ''}`
                  : `Catat otomatis sebagai Pemasukan di dompet ${payWallet || ''}`
              }
            />
            {payError && <LippoAlert severity="error" title="Validasi" description={payError} />}
          </Stack>
        )}
      </LippoDialog>

      {/* Dialog Riwayat Cicilan */}
      <LippoDialog
        open={Boolean(historyDebt)}
        onClose={() => setHistoryDebt(null)}
        title={historyDebt ? `Riwayat Pembayaran: ${historyDebt.person}` : 'Riwayat Pembayaran'}
        description={historyDebt?.title || ''}
        actions={
          <Button variant="contained" color="secondary" onClick={() => setHistoryDebt(null)}>
            Tutup
          </Button>
        }
      >
        {historyDebt && historyDebt.payments.length === 0 ? (
          <Typography sx={{ fontSize: '0.875rem', color: 'var(--color-text-secondary)', py: 2, textAlign: 'center' }}>
            Belum ada catatan cicilan / pembayaran.
          </Typography>
        ) : (
          <Stack spacing={1}>
            {(historyDebt?.payments || []).map((p) => (
              <Box
                key={p.id}
                sx={{
                  p: 1.5,
                  borderRadius: '8px',
                  border: '1px solid var(--color-black-400)',
                  bgcolor: 'var(--color-black-200)',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center'
                }}
              >
                <Box>
                  <Typography sx={{ fontSize: '0.8125rem', fontWeight: 600 }}>
                    {p.note || 'Pembayaran'}
                  </Typography>
                  <Typography sx={{ fontSize: '0.75rem', color: 'var(--color-text-secondary)' }}>
                    {formatDateDisplay(p.date)} • {p.wallet || '-'} • {p.recordedBy || '-'}
                  </Typography>
                </Box>
                <Typography sx={{ fontSize: '0.875rem', fontWeight: 700, color: 'var(--color-status-success-text)' }}>
                  {formatRupiah(p.amount)}
                </Typography>
              </Box>
            ))}
          </Stack>
        )}
      </LippoDialog>

      {/* Dialog Edit Template Rutin */}
      <LippoDialog
        open={Boolean(editingRec)}
        onClose={() => !updatingRec && setEditingRec(null)}
        title="Edit Template Rutin"
        description="Perbarui detail tagihan atau pemasukan rutin."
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
          <Field
            label="Tanggal Rutin (1–28)"
            inputType="number"
            value={editRecDay}
            onChange={(e) => setEditRecDay(e.target.value)}
            inputProps={{ min: 1, max: 28 }}
          />
        </Stack>
      </LippoDialog>

      {/* Konfirmasi Hapus Hutang / Piutang */}
      <LippoAlertDialog
        open={Boolean(deleteDebtTarget)}
        severity="error"
        destructive
        loading={deleting}
        title="Hapus Catatan Hutang/Piutang?"
        description={
          deleteDebtTarget
            ? `Catatan "${deleteDebtTarget.person} — ${deleteDebtTarget.title}" akan dihapus permanen. Transaksi pembayaran yang sudah pernah dicatat di Riwayat tetap aman.`
            : ''
        }
        cancelLabel="Batal"
        confirmLabel={deleting ? 'Menghapus...' : 'Ya, Hapus'}
        onCancel={() => !deleting && setDeleteDebtTarget(null)}
        onConfirm={confirmDeleteDebt}
      />

      {/* Konfirmasi Hapus Template Rutin */}
      <LippoAlertDialog
        open={Boolean(deleteRecTarget)}
        severity="error"
        destructive
        loading={deleting}
        title="Hapus Template Rutin?"
        description={
          deleteRecTarget
            ? `Template "${deleteRecTarget.title}" (${formatRupiah(deleteRecTarget.amount)}) akan dihapus. Transaksi lama tetap aman.`
            : ''
        }
        cancelLabel="Batal"
        confirmLabel={deleting ? 'Menghapus...' : 'Ya, Hapus'}
        onCancel={() => !deleting && setDeleteRecTarget(null)}
        onConfirm={confirmDeleteRecurring}
      />
    </>
  );
}
