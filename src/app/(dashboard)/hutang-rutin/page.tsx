'use client';

import React, { useEffect, useMemo, useState } from 'react';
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
  ArrowRight as IconArrowRight,
  Check as IconCheckSimple,
  CheckCircle as IconCheck,
  ClockCounterClockwise as IconHistory,
  Handshake as IconDebt,
  Money as IconMoney,
  PencilSimple as IconPencil,
  Plus as IconPlus,
  Repeat as IconRepeat,
  Sliders as IconSliders,
  Trash as IconTrash,
  X as IconClose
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
import ActorSelectorField, { buildActorValue, parseActorValue } from 'components/paradisa/ActorSelectorField';
import QuickMasterModal, { InlineCustomizeButton, QuickMasterMode } from 'components/paradisa/QuickMasterModal';

import { useTracker } from 'contexts/TrackerContext';
import {
  DEBT_CATEGORIES,
  DebtItem,
  DebtPayment,
  DebtType,
  RecurringItem,
  TRANSFER_CATEGORY,
  TxType,
  diffDaysFromToday,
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

type PageTab = 'debts' | 'recurring';

export default function HutangRutinPage() {
  const {
    currentUser,
    users,
    activeTransactionTypes,
    getCategoriesForType,
    getTypeInfo,
    activeWallets,
    debtCategories,
    availableTags,
    presets,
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

  const isAdmin = Boolean(currentUser?.isAdmin);
  const [activeTab, setActiveTab] = useState<PageTab>('debts');

  // Quick Master Modal state
  const [quickMode, setQuickMode] = useState<QuickMasterMode | null>(null);
  const [quickDefaultType, setQuickDefaultType] = useState<string>('');
  const [quickDefaultCat, setQuickDefaultCat] = useState<string>('');
  const [quickCallback, setQuickCallback] = useState<((created: { key: string; name: string; type?: string }) => void) | null>(null);

  function openQuickMaster(
    mode: QuickMasterMode,
    opts?: {
      defaultType?: string;
      defaultCat?: string;
      onCreated?: (created: { key: string; name: string; type?: string }) => void;
    }
  ) {
    setQuickMode(mode);
    setQuickDefaultType(opts?.defaultType || '');
    setQuickDefaultCat(opts?.defaultCat || '');
    setQuickCallback(() => opts?.onCreated || null);
  }

  // ==================== STATE HUTANG & PIUTANG ==================== //
  const [debtFilter, setDebtFilter] = useState<'all' | 'payable' | 'receivable' | 'open' | 'paid'>('all');
  const [debtCatFilter, setDebtCatFilter] = useState<string>('all');
  const [debtModalOpen, setDebtModalOpen] = useState(false);
  const [editingDebt, setEditingDebt] = useState<DebtItem | null>(null);
  const [dType, setDType] = useState<DebtType>('payable');
  const [dCategory, setDCategory] = useState<string>(DEBT_CATEGORIES[0]);
  const [dActor, setDActor] = useState<string>('');
  const [dPerson, setDPerson] = useState('');
  const [dTitle, setDTitle] = useState('');
  const [dTotal, setDTotal] = useState('');
  const [dPaid, setDPaid] = useState('');
  const [dDueDate, setDDueDate] = useState('');
  const [dNote, setDNote] = useState('');
  const [savingDebt, setSavingDebt] = useState(false);
  const [debtError, setDebtError] = useState('');

  // Modal Cicilan / Pelunasan (dengan opsi transaksi kustom)
  const [payDebt, setPayDebt] = useState<DebtItem | null>(null);
  const [payAmount, setPayAmount] = useState('');
  const [payWallet, setPayWallet] = useState('');
  const [payDate, setPayDate] = useState(() => getTodayDate());
  const [payNote, setPayNote] = useState('');
  const [payRecordTx, setPayRecordTx] = useState(true);
  const [payTxType, setPayTxType] = useState<string>('bills');
  const [payTxCategory, setPayTxCategory] = useState<string>('');
  const [payTxSubCategory, setPayTxSubCategory] = useState<string>('');
  const [payTxTag, setPayTxTag] = useState<string>('Hutang');
  const [payActor, setPayActor] = useState<string>('');
  const [paying, setPaying] = useState(false);
  const [payError, setPayError] = useState('');

  // Modal Riwayat Cicilan (bisa edit & hapus tiap pembayaran)
  const [historyDebtId, setHistoryDebtId] = useState<string>('');
  const [editingPaymentId, setEditingPaymentId] = useState<string>('');
  const [editPayAmount, setEditPayAmount] = useState('');
  const [editPayDate, setEditPayDate] = useState('');
  const [editPayWallet, setEditPayWallet] = useState('');
  const [editPayNote, setEditPayNote] = useState('');
  const [savingPaymentEdit, setSavingPaymentEdit] = useState(false);
  const [deletePaymentTarget, setDeletePaymentTarget] = useState<{ debt: DebtItem; payment: DebtPayment } | null>(null);

  // ==================== STATE TAGIHAN RUTIN (SETARA RINGKASAN & INPUT) ==================== //
  const [recTitle, setRecTitle] = useState('');
  const [recType, setRecType] = useState<TxType>('bills');
  const [recActor, setRecActor] = useState<string>('');
  const [recAmount, setRecAmount] = useState('');
  const [recCategory, setRecCategory] = useState('');
  const [recSubCategory, setRecSubCategory] = useState('');
  const [recWallet, setRecWallet] = useState('');
  const [recToWallet, setRecToWallet] = useState('');
  const [recTag, setRecTag] = useState('Rutin');
  const [recNote, setRecNote] = useState('');
  const [recDay, setRecDay] = useState('1');
  const [savingRec, setSavingRec] = useState(false);
  const [loggingRecId, setLoggingRecId] = useState('');

  // Modal Edit Template Rutin
  const [editingRec, setEditingRec] = useState<RecurringItem | null>(null);
  const [editRecTitle, setEditRecTitle] = useState('');
  const [editRecType, setEditRecType] = useState<TxType>('bills');
  const [editRecActor, setEditRecActor] = useState<string>('');
  const [editRecAmount, setEditRecAmount] = useState('');
  const [editRecCategory, setEditRecCategory] = useState('');
  const [editRecSubCategory, setEditRecSubCategory] = useState('');
  const [editRecWallet, setEditRecWallet] = useState('');
  const [editRecToWallet, setEditRecToWallet] = useState('');
  const [editRecTag, setEditRecTag] = useState('');
  const [editRecNote, setEditRecNote] = useState('');
  const [editRecDay, setEditRecDay] = useState('1');
  const [updatingRec, setUpdatingRec] = useState(false);

  // Konfirmasi Hapus
  const [deleteDebtTarget, setDeleteDebtTarget] = useState<DebtItem | null>(null);
  const [deleteRecTarget, setDeleteRecTarget] = useState<RecurringItem | null>(null);
  const [deleting, setDeleting] = useState(false);

  const historyDebt = useMemo(
    () => (historyDebtId ? debts.find((d) => d.id === historyDebtId) || null : null),
    [debts, historyDebtId]
  );

  useEffect(() => {
    if (currentUser && !recActor) {
      setRecActor(buildActorValue(currentUser.id, currentUser.role, currentUser, users));
    }
  }, [currentUser, users, recActor]);

  // Pastikan recType valid mengikuti activeTransactionTypes
  useEffect(() => {
    if (recType === 'transfer') return;
    if (activeTransactionTypes.length > 0 && !activeTransactionTypes.some((t) => t.key === recType)) {
      const preferred = activeTransactionTypes.find((t) => t.key === 'bills') || activeTransactionTypes[0];
      setRecType(preferred.key);
    }
  }, [activeTransactionTypes, recType]);

  useEffect(() => {
    if (activeWallets.length > 0 && !recWallet) {
      setRecWallet(activeWallets.find((w) => w.type === 'bank')?.name || activeWallets[0].name);
    }
  }, [activeWallets, recWallet]);

  useEffect(() => {
    if (activeWallets.length < 2) return;
    if (!recToWallet || recToWallet === recWallet || !activeWallets.some((w) => w.name === recToWallet)) {
      const other = activeWallets.find((w) => w.name !== recWallet);
      if (other) setRecToWallet(other.name);
    }
  }, [activeWallets, recWallet, recToWallet]);

  const recCategories = useMemo(
    () => (recType === 'transfer' ? [] : getCategoriesForType(recType)),
    [recType, getCategoriesForType]
  );

  useEffect(() => {
    if (recType === 'transfer') return;
    if (recCategories.length > 0 && !recCategories.some((c) => c.name === recCategory)) {
      setRecCategory(recCategories[0].name);
      setRecSubCategory('');
    }
  }, [recType, recCategories, recCategory]);

  const recSubs = useMemo(
    () => (recType === 'transfer' ? [] : getSubCategoriesFor(recType, recCategory)),
    [recType, recCategory, getSubCategoriesFor]
  );

  const editRecCategories = useMemo(
    () => (editRecType === 'transfer' ? [] : getCategoriesForType(editRecType)),
    [editRecType, getCategoriesForType]
  );

  const editRecSubs = useMemo(
    () => (editRecType === 'transfer' ? [] : getSubCategoriesFor(editRecType, editRecCategory)),
    [editRecType, editRecCategory, getSubCategoriesFor]
  );

  const payTxTypeOptions = useMemo(() => {
    if (!payDebt) return activeTransactionTypes;
    const neededDir = payDebt.type === 'payable' ? 'out' : 'in';
    const matching = activeTransactionTypes.filter((t) => t.direction === neededDir);
    return matching.length > 0 ? matching : activeTransactionTypes;
  }, [payDebt, activeTransactionTypes]);

  const payTxCategories = useMemo(
    () => getCategoriesForType(payTxType),
    [payTxType, getCategoriesForType]
  );

  const payTxSubs = useMemo(
    () => getSubCategoriesFor(payTxType, payTxCategory),
    [payTxType, payTxCategory, getSubCategoriesFor]
  );

  const allDebtCategoryOptions = useMemo(() => {
    const names = debtCategories.map((c) => c.name);
    debts.forEach((d) => {
      if (d.category && !names.some((n) => n.toLowerCase() === d.category.toLowerCase())) {
        names.push(d.category);
      }
    });
    return names.length > 0 ? names : DEBT_CATEGORIES;
  }, [debtCategories, debts]);

  const loggedRecurringIds = useMemo(() => {
    const set = new Set<string>();
    monthTransactions.forEach((tx) => {
      if (tx.recurringId) set.add(tx.recurringId);
    });
    return set;
  }, [monthTransactions]);

  const filteredDebts = useMemo(() => {
    return debts.filter((d) => {
      if (debtFilter === 'payable' && d.type !== 'payable') return false;
      if (debtFilter === 'receivable' && d.type !== 'receivable') return false;
      if (debtFilter === 'open' && d.status !== 'open') return false;
      if (debtFilter === 'paid' && d.status !== 'paid') return false;
      if (debtCatFilter !== 'all' && d.category !== debtCatFilter) return false;
      return true;
    });
  }, [debts, debtFilter, debtCatFilter]);

  // ==================== HANDLERS HUTANG / PIUTANG ==================== //
  function openCreateDebt(type: DebtType = 'payable') {
    setEditingDebt(null);
    setDType(type);
    setDCategory(allDebtCategoryOptions[0] || DEBT_CATEGORIES[0]);
    setDActor(buildActorValue(currentUser?.id, currentUser?.role, currentUser, users));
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
    setDCategory(item.category || allDebtCategoryOptions[0] || DEBT_CATEGORIES[0]);
    setDActor(buildActorValue(item.userId, item.role, currentUser, users));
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
    const isPayable = item.type === 'payable';
    const preferredType = isPayable
      ? activeTransactionTypes.find((t) => t.key === 'bills') ||
        activeTransactionTypes.find((t) => t.direction === 'out' && !t.includeInDailyAvg && !t.isSaving) ||
        activeTransactionTypes.find((t) => t.direction === 'out')
      : activeTransactionTypes.find((t) => t.direction === 'in');
    const chosenTypeKey = preferredType?.key || (isPayable ? 'bills' : 'income');
    const cats = getCategoriesForType(chosenTypeKey);
    const preferredCat = isPayable
      ? cats.find((c) => /cicilan|hutang|kredit/i.test(c.name)) || cats[0]
      : cats.find((c) => /lainnya|piutang/i.test(c.name)) || cats[0];

    setPayDebt(item);
    setPayAmount(formatNumericInput(remain));
    setPayWallet(defaultWallet || activeWallets[0]?.name || '');
    setPayDate(getTodayDate());
    setPayNote('');
    setPayRecordTx(true);
    setPayTxType(chosenTypeKey);
    setPayTxCategory(preferredCat?.name || (isPayable ? 'Cicilan & Kredit' : 'Lainnya'));
    setPayTxSubCategory('');
    setPayTxTag(isPayable ? 'Hutang' : 'Piutang');
    setPayActor(buildActorValue(item.userId, item.role, currentUser, users));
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
      const payload = {
        type: dType,
        category: dCategory.trim() || allDebtCategoryOptions[0] || DEBT_CATEGORIES[0],
        person: dPerson.trim(),
        title: dTitle.trim(),
        totalAmount,
        paidAmount,
        dueDate: dDueDate,
        note: dNote.trim(),
        ...(isAdmin && dActor ? parseActorValue(dActor) : {})
      };
      if (editingDebt) {
        const res = await fetch(`/api/debts/${editingDebt.id}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Gagal memperbarui catatan.');
        notify('Catatan hutang/piutang diperbarui.', 'success', 'Diperbarui');
      } else {
        const res = await fetch('/api/debts', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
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
          recordTransaction: payRecordTx,
          txType: payTxType,
          txCategory: payTxCategory,
          txSubCategory: payTxSubCategory,
          txTag: payTxTag.trim().replace(/^#+/, ''),
          ...(isAdmin && payActor ? parseActorValue(payActor) : {})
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

  function startEditPayment(p: DebtPayment) {
    setEditingPaymentId(p.id);
    setEditPayAmount(formatNumericInput(p.amount));
    setEditPayDate(p.date || getTodayDate());
    setEditPayWallet(p.wallet || activeWallets[0]?.name || '');
    setEditPayNote(p.note || '');
  }

  async function handleSavePaymentEdit(debtId: string, paymentId: string) {
    if (savingPaymentEdit) return;
    const amt = parseNumericInput(editPayAmount);
    if (amt <= 0) {
      notify('Nominal pembayaran harus lebih dari Rp 0.', 'error');
      return;
    }
    setSavingPaymentEdit(true);
    try {
      const res = await fetch(`/api/debts/${debtId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          editPaymentId: paymentId,
          amount: amt,
          date: editPayDate,
          wallet: editPayWallet,
          note: editPayNote.trim()
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal mengubah riwayat pembayaran.');
      setEditingPaymentId('');
      await fetchDashboard({}, true);
      notify('Riwayat pembayaran diperbarui.', 'success');
    } catch (err: any) {
      notify(err?.message || 'Gagal mengubah riwayat pembayaran.', 'error');
    } finally {
      setSavingPaymentEdit(false);
    }
  }

  async function confirmDeletePayment() {
    if (!deletePaymentTarget || deleting) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/debts/${deletePaymentTarget.debt.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ deletePaymentId: deletePaymentTarget.payment.id })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal menghapus riwayat pembayaran.');
      setDeletePaymentTarget(null);
      await fetchDashboard({}, true);
      notify('Riwayat pembayaran dihapus dan sisa hutang disesuaikan.', 'success');
    } catch (err: any) {
      notify(err?.message || 'Gagal menghapus riwayat pembayaran.', 'error');
    } finally {
      setDeleting(false);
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
  function handleRecTypeChange(nextType: TxType) {
    setRecType(nextType);
    if (nextType === 'transfer') {
      setRecSubCategory('');
      if (!recToWallet || recToWallet === recWallet) {
        const other = activeWallets.find((w) => w.name !== recWallet);
        if (other) setRecToWallet(other.name);
      }
      return;
    }
    const list = getCategoriesForType(nextType);
    if (!list.some((c) => c.name === recCategory)) {
      setRecCategory(list[0]?.name || 'Lainnya');
    }
    setRecSubCategory('');
  }

  function openEditRecurring(item: RecurringItem) {
    setEditingRec(item);
    setEditRecTitle(item.title);
    setEditRecType(item.type);
    setEditRecActor(buildActorValue(item.userId, item.role, currentUser, users));
    setEditRecAmount(formatNumericInput(item.amount));
    setEditRecCategory(item.type === 'transfer' ? TRANSFER_CATEGORY : item.category);
    setEditRecSubCategory(item.type === 'transfer' ? '' : item.subCategory || '');
    setEditRecWallet(item.wallet);
    setEditRecToWallet(item.toWallet || activeWallets.find((w) => w.name !== item.wallet)?.name || '');
    setEditRecTag(item.tag || '');
    setEditRecNote(item.note || '');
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
    if (recType === 'transfer') {
      if (!recToWallet || recToWallet === recWallet) {
        notify('Pilih dompet asal dan tujuan yang berbeda untuk transfer rutin.', 'error');
        return;
      }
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
          category: recType === 'transfer' ? TRANSFER_CATEGORY : recCategory,
          subCategory: recType === 'transfer' ? '' : recSubCategory,
          wallet: recWallet || activeWallets[0]?.name || 'Transfer Bank',
          toWallet: recType === 'transfer' ? recToWallet : '',
          tag: recTag.trim().replace(/^#+/, ''),
          note: recNote.trim(),
          dayOfMonth: Number(recDay) || 1,
          ...(isAdmin && recActor ? parseActorValue(recActor) : {})
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal menambah template rutin.');
      setRecTitle('');
      setRecAmount('');
      setRecSubCategory('');
      setRecNote('');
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
    if (editRecType === 'transfer' && (!editRecToWallet || editRecToWallet === editRecWallet)) {
      notify('Pilih dompet asal dan tujuan yang berbeda untuk transfer rutin.', 'error');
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
          category: editRecType === 'transfer' ? TRANSFER_CATEGORY : editRecCategory,
          subCategory: editRecType === 'transfer' ? '' : editRecSubCategory,
          wallet: editRecWallet,
          toWallet: editRecType === 'transfer' ? editRecToWallet : '',
          tag: editRecTag.trim().replace(/^#+/, ''),
          note: editRecNote.trim(),
          dayOfMonth: Number(editRecDay) || 1,
          ...(isAdmin && editRecActor ? parseActorValue(editRecActor) : {})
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
          category: item.type === 'transfer' ? TRANSFER_CATEGORY : item.category,
          subCategory: item.type === 'transfer' ? '' : item.subCategory || '',
          wallet: item.wallet,
          toWallet: item.type === 'transfer' ? item.toWallet || '' : '',
          date,
          note: item.note || `${item.title} (Rutin)`,
          tag: item.tag || '',
          recurringId: item.id,
          ...(isAdmin ? { asUserId: item.userId || '', asRole: item.role || '' } : {})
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

  const allRecurringTypeOptions = useMemo(
    () => [
      ...activeTransactionTypes.map((t) => ({ key: t.key, label: t.name, color: t.color })),
      { key: 'transfer', label: 'Transfer', color: '#2563EB' }
    ],
    [activeTransactionTypes]
  );

  return (
    <>
      <PageHeader
        title="Hutang & Tagihan Rutin"
        description="Kelola catatan hutang-piutang (kategori, cicilan & jatuh tempo) serta template transaksi rutin bulanan 1-klik"
        actions={
          <Stack direction="row" spacing={1} flexWrap="wrap">
            {isAdmin && (
              <Button
                component={Link}
                href={activeTab === 'debts' ? '/master-data?tab=saving-debt' : '/master-data?tab=types'}
                size="small"
                variant="outlined"
                color="secondary"
                startIcon={<IconSliders size={14} />}
              >
                Kelola Master
              </Button>
            )}
            {activeTab === 'debts' && (
              <Button
                size="small"
                variant="contained"
                color="secondary"
                startIcon={<IconPlus size={15} />}
                onClick={() => openCreateDebt('payable')}
              >
                Catat Hutang / Piutang
              </Button>
            )}
          </Stack>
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
              subtitle="Mendukung kategori kustom, cicilan sebagian/penuh dengan jenis & kategori transaksi pilihan sendiri, serta edit riwayat cicilan."
              actions={
                <Stack direction="row" flexWrap="wrap" gap={0.75} alignItems="center">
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
                          fontWeight: active ? 600 : 500,
                          '&:focus, &.Mui-focusVisible': {
                            bgcolor: active ? 'var(--lippo-solid-mahogany, var(--color-mahogany-700))' : 'var(--color-black-300)'
                          }
                        }}
                      />
                    );
                  })}
                </Stack>
              }
            >
              {debts.length > 0 && (
                <Box sx={{ mb: 2, maxWidth: 260 }}>
                  <Field
                    type="select"
                    size="small"
                    value={debtCatFilter}
                    onChange={(e) => setDebtCatFilter(e.target.value)}
                    options={[
                      { value: 'all', label: 'Semua Kategori Hutang/Piutang' },
                      ...allDebtCategoryOptions.map((c) => ({ value: c, label: c }))
                    ]}
                  />
                </Box>
              )}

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
                              {item.category && <StatusPill label={item.category} type="neutral" size="small" />}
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
                              <IconButton size="small" onClick={() => setHistoryDebtId(item.id)} sx={{ color: 'var(--color-text-secondary)' }}>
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

        {/* ==================== TAB 2: TAGIHAN & TRANSAKSI RUTIN (SETARA RINGKASAN & INPUT) ==================== */}
        {activeTab === 'recurring' && (
          <Box sx={{ display: 'grid', gap: '20px', alignItems: 'start', gridTemplateColumns: { xs: '1fr', lg: '420px minmax(0, 1fr)' } }}>
            <FormSection
              title="Tambah Template Rutin"
              subtitle="Mendukung seluruh Jenis Transaksi kustom + Transfer antar dompet, Sub-Kategori, #Tag, dan Catatan."
            >
              <Box component="form" onSubmit={handleAddRecurring}>
                <Stack spacing={1.75}>
                  {isAdmin && (
                    <ActorSelectorField
                      label="Atas Nama / Pemilik Rutin (Privilege Admin)"
                      size="small"
                      value={recActor}
                      onChange={setRecActor}
                    />
                  )}

                  {/* Pemilih Jenis Transaksi (Dinamis + Transfer + Quick Customize) */}
                  <Box>
                    <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 0.75 }}>
                      <Typography sx={{ fontSize: '0.8125rem', fontWeight: 500, color: 'var(--color-text-primary)' }}>
                        Jenis Transaksi Rutin
                      </Typography>
                      {isAdmin && (
                        <InlineCustomizeButton
                          label="Jenis Baru"
                          onClick={() =>
                            openQuickMaster('type', {
                              onCreated: ({ key }) => handleRecTypeChange(key)
                            })
                          }
                        />
                      )}
                    </Stack>
                    <Stack direction="row" flexWrap="wrap" gap={0.75}>
                      {allRecurringTypeOptions.map((opt) => {
                        const active = recType === opt.key;
                        return (
                          <Box
                            key={opt.key}
                            component="button"
                            type="button"
                            onClick={() => handleRecTypeChange(opt.key)}
                            sx={{
                              minHeight: 34,
                              px: 1.25,
                              py: 0.45,
                              borderRadius: '8px',
                              cursor: 'pointer',
                              fontSize: '0.76rem',
                              fontWeight: active ? 700 : 500,
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: 0.65,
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

                  <Field
                    size="small"
                    label="Nama Tagihan / Rutin"
                    required
                    placeholder={recType === 'transfer' ? 'Transfer Tabungan Nikah, Top-Up E-Wallet...' : 'WiFi, Listrik, SPP, Gaji...'}
                    value={recTitle}
                    onChange={(e) => setRecTitle(e.target.value)}
                  />

                  <Box>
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
                    <Stack direction="row" flexWrap="wrap" gap={0.625} sx={{ mt: 0.85 }}>
                      {presets.quickAmounts.map((val) => (
                        <Chip
                          key={val}
                          size="small"
                          label={`+${formatCompactRupiah(val)}`}
                          clickable
                          onClick={() => setRecAmount(formatNumericInput(parseNumericInput(recAmount) + val))}
                          sx={{
                            height: 24,
                            bgcolor: 'var(--color-black-300)',
                            color: 'var(--color-text-primary)',
                            fontSize: '0.72rem',
                            fontWeight: 500,
                            '&:hover': { bgcolor: 'var(--color-mahogany-200)', color: 'var(--color-mahogany-700)' },
                            '&:focus, &.Mui-focusVisible': { bgcolor: 'var(--color-black-300)' }
                          }}
                        />
                      ))}
                    </Stack>
                  </Box>

                  {recType === 'transfer' ? (
                    <Box>
                      {isAdmin && (
                        <Stack direction="row" justifyContent="flex-end" sx={{ mb: 0.25 }}>
                          <InlineCustomizeButton
                            label="Dompet Baru"
                            onClick={() =>
                              openQuickMaster('wallet', {
                                onCreated: ({ name }) => setRecToWallet(name)
                              })
                            }
                          />
                        </Stack>
                      )}
                      <FormRow cols={2}>
                        <Field
                          type="select"
                          size="small"
                          label="Dari Dompet"
                          value={recWallet}
                          onChange={(e) => setRecWallet(e.target.value)}
                          options={activeWallets.map((w) => ({ value: w.name, label: w.name }))}
                        />
                        <Field
                          type="select"
                          size="small"
                          label="Ke Dompet"
                          value={recToWallet}
                          onChange={(e) => setRecToWallet(e.target.value)}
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
                                openQuickMaster('category', {
                                  defaultType: recType,
                                  onCreated: ({ name, type }) => {
                                    if (type) setRecType(type);
                                    setRecCategory(name);
                                    setRecSubCategory('');
                                  }
                                })
                              }
                            />
                            <InlineCustomizeButton
                              label="Dompet Baru"
                              onClick={() =>
                                openQuickMaster('wallet', {
                                  onCreated: ({ name }) => setRecWallet(name)
                                })
                              }
                            />
                          </Stack>
                        )}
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
                      </Box>

                      {(recSubs.length > 0 || isAdmin) && (
                        <Box>
                          {isAdmin && (
                            <Stack direction="row" justifyContent="flex-end" sx={{ mb: 0.25 }}>
                              <InlineCustomizeButton
                                label="Sub-Kategori Baru"
                                onClick={() =>
                                  openQuickMaster('subCategory', {
                                    defaultType: recType,
                                    defaultCat: recCategory,
                                    onCreated: ({ name }) => setRecSubCategory(name)
                                  })
                                }
                              />
                            </Stack>
                          )}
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
                        </Box>
                      )}
                    </>
                  )}

                  <Box>
                    {isAdmin && (
                      <Stack direction="row" justifyContent="flex-end" sx={{ mb: 0.25 }}>
                        <InlineCustomizeButton
                          label="Tag Baru"
                          onClick={() =>
                            openQuickMaster('tag', {
                              onCreated: ({ name }) => setRecTag(name)
                            })
                          }
                        />
                      </Stack>
                    )}
                    <FormRow cols={2}>
                      <Field
                        size="small"
                        label="Tag / Event (opsional)"
                        prefix="#"
                        placeholder="Rutin, Rumah..."
                        value={recTag}
                        onChange={(e) => setRecTag(e.target.value.replace(/^#+/, ''))}
                        inputProps={{ maxLength: 40 }}
                      />
                      <Field
                        size="small"
                        label="Catatan (opsional)"
                        placeholder="No pelanggan / keterangan..."
                        value={recNote}
                        onChange={(e) => setRecNote(e.target.value)}
                        inputProps={{ maxLength: 140 }}
                      />
                    </FormRow>
                    {availableTags.length > 0 && (
                      <Stack direction="row" flexWrap="wrap" gap={0.5} sx={{ mt: 0.75 }}>
                        {availableTags.slice(0, 8).map((t) => {
                          const active = recTag.trim().toLowerCase() === t.toLowerCase();
                          return (
                            <Chip
                              key={t}
                              size="small"
                              clickable
                              label={`#${t}`}
                              onClick={() => setRecTag(active ? '' : t)}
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
                  description="Tambahkan tagihan bulanan, transfer rutin, atau gaji rutin agar mudah dicatat setiap bulan."
                />
              ) : (
                <Stack spacing={1.25}>
                  {recurring.map((item) => {
                    const isLogged = loggedRecurringIds.has(item.id);
                    const roleMeta = getRoleMeta(item.role, users);
                    const tInfo = getTypeInfo(item.type);
                    const isTransfer = tInfo.isTransfer;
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
                        <Box sx={{ minWidth: 0, flex: '1 1 200px' }}>
                          <Stack direction="row" spacing={0.75} alignItems="center" flexWrap="wrap" sx={{ mb: 0.35 }}>
                            <Typography sx={{ fontSize: '0.875rem', fontWeight: 600, color: 'var(--color-text-primary)' }}>
                              {item.title}
                            </Typography>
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
                            <StatusPill label={roleMeta.label} type={roleMeta.statusType} size="small" />
                            {item.tag && (
                              <Chip
                                size="small"
                                label={`#${item.tag}`}
                                sx={{ height: 18, fontSize: '0.66rem', bgcolor: 'var(--color-black-200)', color: 'var(--color-text-secondary)' }}
                              />
                            )}
                          </Stack>
                          <Typography sx={{ fontSize: '0.75rem', color: 'var(--color-text-secondary)' }}>
                            Tgl {item.dayOfMonth} •{' '}
                            {isTransfer ? (
                              <>
                                {item.wallet} <IconArrowRight size={11} style={{ verticalAlign: 'middle' }} /> {item.toWallet}
                              </>
                            ) : (
                              <>
                                {item.category}
                                {item.subCategory ? ` › ${item.subCategory}` : ''} • {item.wallet}
                              </>
                            )}
                          </Typography>
                          {item.note && (
                            <Typography sx={{ fontSize: '0.72rem', color: 'var(--color-text-secondary)', mt: 0.25 }}>
                              Catatan: {item.note}
                            </Typography>
                          )}
                        </Box>

                        <Stack alignItems="flex-end" spacing={0.75}>
                          <Typography
                            sx={{
                              fontSize: '0.9375rem',
                              fontWeight: 700,
                              fontVariantNumeric: 'tabular-nums',
                              color:
                                isTransfer || tInfo.isSaving
                                  ? 'var(--color-status-info-text)'
                                  : tInfo.direction === 'in'
                                    ? 'var(--color-status-success-text)'
                                    : 'var(--color-status-error-text)'
                            }}
                          >
                            {isTransfer ? '⇄' : tInfo.direction === 'in' ? '+' : '-'} {formatRupiah(item.amount)}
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
        description="Simpan rincian pinjaman, cicilan, atau talangan lengkap dengan kategori dan tanggal jatuh temponya."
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

          {/* Kategori Hutang / Piutang (Custom & Editable) */}
          {isAdmin && (
            <ActorSelectorField
              label="Atas Nama / Pemilik Catatan (Privilege Admin)"
              size="small"
              value={dActor}
              onChange={setDActor}
            />
          )}

          <Box>
            <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 0.25 }}>
              <Typography sx={{ fontSize: '0.8125rem', fontWeight: 500, color: 'var(--color-text-primary)' }}>
                Kategori Hutang / Piutang (bisa pilih atau ketik custom)
              </Typography>
              {isAdmin && (
                <InlineCustomizeButton
                  label="Tambah ke Master"
                  onClick={() =>
                    openQuickMaster('debt_category', {
                      onCreated: ({ name }) => setDCategory(name)
                    })
                  }
                />
              )}
            </Stack>
            <Field
              size="small"
              placeholder="Contoh: Cicilan Barang, KPR, Talangan..."
              value={dCategory}
              onChange={(e) => setDCategory(e.target.value)}
              inputProps={{ maxLength: 50 }}
            />
            <Stack direction="row" flexWrap="wrap" gap={0.625} sx={{ mt: 0.85 }}>
              {allDebtCategoryOptions.map((cat) => {
                const active = dCategory.trim().toLowerCase() === cat.toLowerCase();
                return (
                  <Chip
                    key={cat}
                    size="small"
                    clickable
                    label={cat}
                    onClick={() => setDCategory(cat)}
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

      {/* Dialog Cicilan / Pelunasan (Kustom Jenis, Kategori, Sub-Kategori, Tag) */}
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
              label={`Catat otomatis ke Riwayat Transaksi & sesuaikan saldo dompet ${payWallet || ''}`}
            />

            {payRecordTx && (
              <Box sx={{ p: 1.5, borderRadius: '8px', bgcolor: 'var(--color-black-200)', border: '1px solid var(--color-black-400)' }}>
                <Typography sx={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--color-text-secondary)', mb: 1.25 }}>
                  Kustomisasi Transaksi yang Dicatat
                </Typography>
                <Stack spacing={1.5}>
                  {isAdmin && (
                    <ActorSelectorField
                      label="Dicatat Sebagai (Privilege Admin)"
                      size="small"
                      value={payActor}
                      onChange={setPayActor}
                    />
                  )}
                  <FormRow cols={2}>
                    <Field
                      type="select"
                      size="small"
                      label="Jenis Transaksi"
                      value={payTxType}
                      onChange={(e) => {
                        const next = e.target.value;
                        setPayTxType(next);
                        const cats = getCategoriesForType(next);
                        setPayTxCategory(cats[0]?.name || 'Lainnya');
                        setPayTxSubCategory('');
                      }}
                      options={payTxTypeOptions.map((t) => ({ value: t.key, label: t.name }))}
                    />
                    <Field
                      type="select"
                      size="small"
                      label="Kategori"
                      value={payTxCategory}
                      onChange={(e) => {
                        setPayTxCategory(e.target.value);
                        setPayTxSubCategory('');
                      }}
                      options={payTxCategories.map((c) => ({ value: c.name, label: c.name }))}
                    />
                  </FormRow>
                  <FormRow cols={2}>
                    {payTxSubs.length > 0 ? (
                      <Field
                        type="select"
                        size="small"
                        label="Sub-Kategori (opsional)"
                        value={payTxSubCategory}
                        onChange={(e) => setPayTxSubCategory(e.target.value)}
                        options={[
                          { value: '', label: '— Tanpa Sub-Kategori —' },
                          ...payTxSubs.map((s) => ({ value: s, label: s }))
                        ]}
                      />
                    ) : (
                      <Field
                        size="small"
                        label="Sub-Kategori (opsional)"
                        placeholder="Opsional..."
                        value={payTxSubCategory}
                        onChange={(e) => setPayTxSubCategory(e.target.value)}
                      />
                    )}
                    <Field
                      size="small"
                      label="Tag / Event"
                      prefix="#"
                      value={payTxTag}
                      onChange={(e) => setPayTxTag(e.target.value.replace(/^#+/, ''))}
                    />
                  </FormRow>
                </Stack>
              </Box>
            )}
            {payError && <LippoAlert severity="error" title="Validasi" description={payError} />}
          </Stack>
        )}
      </LippoDialog>

      {/* Dialog Riwayat Cicilan (Editable & Deletable) */}
      <LippoDialog
        open={Boolean(historyDebt)}
        onClose={() => {
          setHistoryDebtId('');
          setEditingPaymentId('');
        }}
        title={historyDebt ? `Riwayat Pembayaran: ${historyDebt.person}` : 'Riwayat Pembayaran'}
        description={historyDebt ? `${historyDebt.title} • Klik ikon pensil atau hapus untuk mengoreksi riwayat pembayaran.` : ''}
        actions={
          <Button
            variant="contained"
            color="secondary"
            onClick={() => {
              setHistoryDebtId('');
              setEditingPaymentId('');
            }}
          >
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
            {(historyDebt?.payments || []).map((p) => {
              const isEditingThis = editingPaymentId === p.id;
              return (
                <Box
                  key={p.id}
                  sx={{
                    p: 1.5,
                    borderRadius: '8px',
                    border: '1px solid var(--color-black-400)',
                    bgcolor: 'var(--color-black-200)'
                  }}
                >
                  {isEditingThis && historyDebt ? (
                    <Stack spacing={1.25}>
                      <FormRow cols={2}>
                        <Field
                          size="small"
                          label="Nominal"
                          prefix="Rp"
                          value={editPayAmount}
                          onChange={(e) => setEditPayAmount(formatNumericInput(e.target.value))}
                          inputProps={{ inputMode: 'numeric' }}
                        />
                        <Field
                          size="small"
                          label="Tanggal"
                          inputType="date"
                          value={editPayDate}
                          onChange={(e) => setEditPayDate(e.target.value)}
                        />
                      </FormRow>
                      <FormRow cols={2}>
                        <Field
                          type="select"
                          size="small"
                          label="Dompet"
                          value={editPayWallet}
                          onChange={(e) => setEditPayWallet(e.target.value)}
                          options={activeWallets.map((w) => ({ value: w.name, label: w.name }))}
                        />
                        <Field
                          size="small"
                          label="Catatan"
                          value={editPayNote}
                          onChange={(e) => setEditPayNote(e.target.value)}
                        />
                      </FormRow>
                      <Stack direction="row" justifyContent="flex-end" spacing={0.75}>
                        <Button size="small" variant="outlined" onClick={() => setEditingPaymentId('')} disabled={savingPaymentEdit} startIcon={<IconClose size={13} />}>
                          Batal
                        </Button>
                        <Button
                          size="small"
                          variant="contained"
                          color="secondary"
                          onClick={() => handleSavePaymentEdit(historyDebt.id, p.id)}
                          disabled={savingPaymentEdit}
                          startIcon={savingPaymentEdit ? <CircularProgress size={12} color="inherit" /> : <IconCheckSimple size={13} />}
                        >
                          Simpan
                        </Button>
                      </Stack>
                    </Stack>
                  ) : (
                    <Stack direction="row" justifyContent="space-between" alignItems="center" gap={1}>
                      <Box sx={{ minWidth: 0 }}>
                        <Typography sx={{ fontSize: '0.8125rem', fontWeight: 600 }}>
                          {p.note || 'Pembayaran'}
                        </Typography>
                        <Typography sx={{ fontSize: '0.75rem', color: 'var(--color-text-secondary)' }}>
                          {formatDateDisplay(p.date)} • {p.wallet || '-'} • {p.recordedBy || '-'}
                        </Typography>
                      </Box>
                      <Stack direction="row" spacing={0.5} alignItems="center" sx={{ flexShrink: 0 }}>
                        <Typography sx={{ fontSize: '0.875rem', fontWeight: 700, color: 'var(--color-status-success-text)' }}>
                          {formatRupiah(p.amount)}
                        </Typography>
                        <Tooltip title="Edit riwayat">
                          <IconButton size="small" onClick={() => startEditPayment(p)}>
                            <IconPencil size={14} />
                          </IconButton>
                        </Tooltip>
                        {historyDebt && (
                          <Tooltip title="Hapus riwayat">
                            <IconButton
                              size="small"
                              sx={{ color: 'var(--color-accent-coral-solid)' }}
                              onClick={() => setDeletePaymentTarget({ debt: historyDebt, payment: p })}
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

      {/* Dialog Edit Template Rutin (Setara Ringkasan & Input) */}
      <LippoDialog
        open={Boolean(editingRec)}
        onClose={() => !updatingRec && setEditingRec(null)}
        title="Edit Template Rutin"
        description="Perbarui detail transaksi rutin (termasuk jenis kustom, transfer, sub-kategori, tag, dan catatan)."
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
          {isAdmin && (
            <ActorSelectorField
              label="Atas Nama / Pemilik Rutin (Privilege Admin)"
              size="small"
              value={editRecActor}
              onChange={setEditRecActor}
            />
          )}

          <Box>
            <Typography sx={{ fontSize: '0.8125rem', fontWeight: 500, color: 'var(--color-text-primary)', mb: 0.75 }}>
              Jenis Transaksi Rutin
            </Typography>
            <Stack direction="row" flexWrap="wrap" gap={0.75}>
              {allRecurringTypeOptions.map((opt) => {
                const active = editRecType === opt.key;
                return (
                  <Box
                    key={opt.key}
                    component="button"
                    type="button"
                    onClick={() => {
                      setEditRecType(opt.key);
                      if (opt.key === 'transfer') {
                        setEditRecCategory(TRANSFER_CATEGORY);
                        setEditRecSubCategory('');
                        if (!editRecToWallet || editRecToWallet === editRecWallet) {
                          const other = activeWallets.find((w) => w.name !== editRecWallet);
                          if (other) setEditRecToWallet(other.name);
                        }
                      } else {
                        const list = getCategoriesForType(opt.key);
                        if (!list.some((c) => c.name === editRecCategory)) {
                          setEditRecCategory(list[0]?.name || 'Lainnya');
                        }
                        setEditRecSubCategory('');
                      }
                    }}
                    sx={{
                      minHeight: 34,
                      px: 1.25,
                      py: 0.45,
                      borderRadius: '8px',
                      cursor: 'pointer',
                      fontSize: '0.76rem',
                      fontWeight: active ? 700 : 500,
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 0.65,
                      border: `1px solid ${active ? opt.color : 'var(--color-black-400)'}`,
                      bgcolor: active ? opt.color : 'var(--color-black-200)',
                      color: active ? '#FFFFFF' : 'var(--color-text-primary)'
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

          {editRecType === 'transfer' ? (
            <FormRow cols={2}>
              <Field
                type="select"
                label="Dari Dompet"
                value={editRecWallet}
                onChange={(e) => setEditRecWallet(e.target.value)}
                options={activeWallets.map((w) => ({ value: w.name, label: w.name }))}
              />
              <Field
                type="select"
                label="Ke Dompet"
                value={editRecToWallet}
                onChange={(e) => setEditRecToWallet(e.target.value)}
                options={activeWallets.map((w) => ({ value: w.name, label: w.name }))}
              />
            </FormRow>
          ) : (
            <>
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
            </>
          )}

          <FormRow cols={2}>
            <Field
              label="Tanggal Rutin (1–28)"
              inputType="number"
              value={editRecDay}
              onChange={(e) => setEditRecDay(e.target.value)}
              inputProps={{ min: 1, max: 28 }}
            />
            <Field
              label="Tag / Event (opsional)"
              prefix="#"
              value={editRecTag}
              onChange={(e) => setEditRecTag(e.target.value.replace(/^#+/, ''))}
              inputProps={{ maxLength: 40 }}
            />
          </FormRow>

          <Field
            label="Catatan Default (opsional)"
            value={editRecNote}
            onChange={(e) => setEditRecNote(e.target.value)}
            inputProps={{ maxLength: 140 }}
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
        onClose={() => !deleting && setDeleteDebtTarget(null)}
        onCancel={() => !deleting && setDeleteDebtTarget(null)}
        onConfirm={confirmDeleteDebt}
      />

      {/* Konfirmasi Hapus Riwayat Pembayaran */}
      <LippoAlertDialog
        open={Boolean(deletePaymentTarget)}
        severity="error"
        destructive
        loading={deleting}
        title="Hapus Riwayat Pembayaran?"
        description={
          deletePaymentTarget
            ? `Catatan pembayaran ${formatRupiah(deletePaymentTarget.payment.amount)} (${formatDateDisplay(deletePaymentTarget.payment.date)}) akan dihapus dan total terbayar akan dikurangi otomatis.`
            : ''
        }
        cancelLabel="Batal"
        confirmLabel={deleting ? 'Menghapus...' : 'Ya, Hapus'}
        onClose={() => !deleting && setDeletePaymentTarget(null)}
        onCancel={() => !deleting && setDeletePaymentTarget(null)}
        onConfirm={confirmDeletePayment}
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
            ? `Template "${deleteRecTarget.title}" (${formatRupiah(deleteRecTarget.amount)}) akan dihapus. Transaksi bulan sebelumnya yang sudah tercatat tetap aman.`
            : ''
        }
        cancelLabel="Batal"
        confirmLabel={deleting ? 'Menghapus...' : 'Ya, Hapus'}
        onClose={() => !deleting && setDeleteRecTarget(null)}
        onCancel={() => !deleting && setDeleteRecTarget(null)}
        onConfirm={confirmDeleteRecurring}
      />

      {/* Quick Master Modal Inline */}
      <QuickMasterModal
        mode={quickMode}
        defaultType={quickDefaultType}
        defaultCategoryName={quickDefaultCat}
        onClose={() => setQuickMode(null)}
        onCreated={(created) => {
          quickCallback?.(created);
        }}
      />
    </>
  );
}
