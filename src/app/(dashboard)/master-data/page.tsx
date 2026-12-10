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
  ArrowCounterClockwise as IconRestore,
  ArrowDown as IconDown,
  ArrowRight as IconArrowRight,
  ArrowUp as IconUp,
  Check as IconCheck,
  FloppyDisk as IconSave,
  Folders as IconFolders,
  Hash as IconHash,
  PencilSimple as IconPencil,
  PiggyBank as IconPiggy,
  Plus as IconPlus,
  Sliders as IconSliders,
  Tag as IconTag,
  Trash as IconTrash,
  Wallet as IconWallet,
  X as IconClose
} from '@phosphor-icons/react';

import PageHeader from 'ui-component/extended/PageHeader';
import { FormRow, FormSection, FormStack } from 'ui-component/extended/FormLayout';
import Field from 'ui-component/extended/Field';
import StatusPill from 'ui-component/extended/StatusPill';
import LippoTabs from 'ui-component/extended/LippoTabs';
import LippoAlert from 'ui-component/extended/LippoAlert';
import LippoDialog from 'ui-component/extended/LippoDialog';
import LippoAlertDialog from 'ui-component/extended/LippoAlertDialog';
import EmptyState from 'ui-component/extended/EmptyState';
import ColorPickerField from 'components/paradisa/ColorPickerField';

import { useTracker } from 'contexts/TrackerContext';
import {
  CAT_COLORS,
  CategoryItem,
  CategoryType,
  DEFAULT_BUDGET_PRESETS,
  DEFAULT_SAVING_PRESETS,
  MasterItem,
  MasterItemGroup,
  QUICK_AMOUNTS,
  STATUS_STYLE_MAP,
  StatusPillType,
  TransactionTypeDirection,
  TransactionTypeItem,
  WalletItem,
  WalletType,
  formatCompactRupiah,
  formatNumericInput,
  formatRupiah,
  parseNumericInput
} from 'lib/constants';

type MasterTab = 'types' | 'categories' | 'wallets' | 'saving-debt' | 'presets';

const BADGE_OPTIONS: StatusPillType[] = ['info', 'error', 'waiting', 'success', 'additional', 'neutral'];

const GROUP_META: Record<MasterItemGroup, { title: string; itemLabel: string; placeholder: string }> = {
  wallet_type: {
    title: 'Tipe Dompet',
    itemLabel: 'Tipe Dompet',
    placeholder: 'Contoh: Rekening Syariah, Investasi / RDN, Emas...'
  },
  saving_category: {
    title: 'Kategori Saving / Tabungan',
    itemLabel: 'Kategori Saving',
    placeholder: 'Contoh: Tabungan Nikah, Dana Darurat, Umroh...'
  },
  debt_category: {
    title: 'Kategori Hutang & Piutang',
    itemLabel: 'Kategori Hutang/Piutang',
    placeholder: 'Contoh: Cicilan KPR, Kartu Kredit, Talangan...'
  },
  tag: {
    title: 'Tag / Event (#Tag)',
    itemLabel: 'Tag / Event',
    placeholder: 'Contoh: Nikah2026, Renovasi, Liburan...'
  },
  role_preset: {
    title: 'Preset Role Anggota',
    itemLabel: 'Preset Role',
    placeholder: 'Contoh: Suami, Istri, Anak, Orang Tua...'
  }
};

export default function MasterDataPage() {
  const {
    currentUser,
    transactionTypes,
    activeTransactionTypes,
    categories,
    wallets,
    walletBalances,
    getMasterItems,
    walletTypes,
    getWalletTypeLabel,
    availableTags,
    presets,
    savePresets,
    fetchDashboard,
    notify
  } = useTracker();

  const [activeTab, setActiveTab] = useState<MasterTab>('categories');
  const [selectedCatTypeKey, setSelectedCatTypeKey] = useState<string>('expense');
  const [reorderingId, setReorderingId] = useState<string>('');

  // Deep-link ?tab=types|categories|wallets|saving-debt|presets
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const param = new URLSearchParams(window.location.search).get('tab');
    if (
      param === 'types' ||
      param === 'categories' ||
      param === 'wallets' ||
      param === 'saving-debt' ||
      param === 'presets'
    ) {
      setActiveTab(param);
    }
  }, []);

  useEffect(() => {
    if (
      activeTransactionTypes.length > 0 &&
      !transactionTypes.some((t) => t.key === selectedCatTypeKey)
    ) {
      setSelectedCatTypeKey(activeTransactionTypes[0].key);
    }
  }, [activeTransactionTypes, transactionTypes, selectedCatTypeKey]);

  // ==================== MODAL JENIS TRANSAKSI ==================== //
  const [typeModalOpen, setTypeModalOpen] = useState(false);
  const [editingType, setEditingType] = useState<TransactionTypeItem | null>(null);
  const [tName, setTName] = useState('');
  const [tDirection, setTDirection] = useState<TransactionTypeDirection>('out');
  const [tIncludeDaily, setTIncludeDaily] = useState(false);
  const [tIsSaving, setTIsSaving] = useState(false);
  const [tColor, setTColor] = useState(CAT_COLORS[0]);
  const [savingType, setSavingType] = useState(false);
  const [typeError, setTypeError] = useState('');

  // ==================== MODAL KATEGORI & SUB-KATEGORI ==================== //
  const [catModalOpen, setCatModalOpen] = useState(false);
  const [editingCat, setEditingCat] = useState<CategoryItem | null>(null);
  const [catType, setCatType] = useState<CategoryType>('expense');
  const [catName, setCatName] = useState('');
  const [catColor, setCatColor] = useState(CAT_COLORS[0]);
  const [subList, setSubList] = useState<string[]>([]);
  const [subOriginMap, setSubOriginMap] = useState<Record<string, string>>({});
  const [editingSubIdx, setEditingSubIdx] = useState<number | null>(null);
  const [editingSubDraft, setEditingSubDraft] = useState('');
  const [newSubInput, setNewSubInput] = useState('');
  const [savingCat, setSavingCat] = useState(false);
  const [catError, setCatError] = useState('');

  // ==================== MODAL DOMPET ==================== //
  const [walletModalOpen, setWalletModalOpen] = useState(false);
  const [editingWallet, setEditingWallet] = useState<WalletItem | null>(null);
  const [wName, setWName] = useState('');
  const [wType, setWType] = useState<WalletType>('bank');
  const [wInitBalance, setWInitBalance] = useState('');
  const [wColor, setWColor] = useState(CAT_COLORS[1]);
  const [savingWallet, setSavingWallet] = useState(false);
  const [walletError, setWalletError] = useState('');

  // ==================== MODAL MASTER ITEM UMUM ==================== //
  const [itemModalOpen, setItemModalOpen] = useState(false);
  const [itemGroup, setItemGroup] = useState<MasterItemGroup>('saving_category');
  const [editingItem, setEditingItem] = useState<MasterItem | null>(null);
  const [mName, setMName] = useState('');
  const [mColor, setMColor] = useState(CAT_COLORS[2]);
  const [mStatusType, setMStatusType] = useState<StatusPillType>('info');
  const [savingItem, setSavingItem] = useState(false);
  const [itemError, setItemError] = useState('');

  // ==================== PRESET NOMINAL CEPAT ==================== //
  const [draftQuick, setDraftQuick] = useState<number[]>(presets.quickAmounts);
  const [draftSavingPresets, setDraftSavingPresets] = useState<number[]>(presets.savingPresets);
  const [draftBudgetPresets, setDraftBudgetPresets] = useState<number[]>(presets.budgetPresets);
  const [newQuickVal, setNewQuickVal] = useState('');
  const [newSavingPresetVal, setNewSavingPresetVal] = useState('');
  const [newBudgetPresetVal, setNewBudgetPresetVal] = useState('');
  const [savingPresets, setSavingPresets] = useState(false);

  useEffect(() => {
    setDraftQuick(presets.quickAmounts);
    setDraftSavingPresets(presets.savingPresets);
    setDraftBudgetPresets(presets.budgetPresets);
  }, [presets]);

  // Dialog Konfirmasi Hapus / Arsip
  const [deleteTypeTarget, setDeleteTypeTarget] = useState<TransactionTypeItem | null>(null);
  const [deleteCatTarget, setDeleteCatTarget] = useState<CategoryItem | null>(null);
  const [deleteWalletTarget, setDeleteWalletTarget] = useState<WalletItem | null>(null);
  const [deleteItemTarget, setDeleteItemTarget] = useState<MasterItem | null>(null);
  const [deleting, setDeleting] = useState(false);

  const allWalletTypes = useMemo(() => getMasterItems('wallet_type', true), [getMasterItems]);
  const allSavingCategories = useMemo(() => getMasterItems('saving_category', true), [getMasterItems]);
  const allDebtCategories = useMemo(() => getMasterItems('debt_category', true), [getMasterItems]);
  const allMasterTags = useMemo(() => getMasterItems('tag', true), [getMasterItems]);
  const allRolePresets = useMemo(() => getMasterItems('role_preset', true), [getMasterItems]);

  const unregisteredTags = useMemo(() => {
    const registered = new Set(allMasterTags.map((t) => t.name.toLowerCase()));
    return availableTags.filter((t) => !registered.has(t.toLowerCase()));
  }, [allMasterTags, availableTags]);

  const catCountByType = useMemo(() => {
    const map: Record<string, number> = {};
    categories.forEach((c) => {
      if (c.active !== false) map[c.type] = (map[c.type] || 0) + 1;
    });
    return map;
  }, [categories]);

  const displayedCategories = useMemo(
    () => categories.filter((c) => c.type === selectedCatTypeKey),
    [categories, selectedCatTypeKey]
  );

  const selectedTypeObj = useMemo(
    () =>
      transactionTypes.find((t) => t.key === selectedCatTypeKey) ||
      activeTransactionTypes.find((t) => t.key === selectedCatTypeKey) ||
      activeTransactionTypes[0] ||
      null,
    [transactionTypes, activeTransactionTypes, selectedCatTypeKey]
  );

  const balanceByWallet = useMemo(
    () => Object.fromEntries(walletBalances.map((wb) => [wb.wallet, wb])),
    [walletBalances]
  );

  const walletTypeOptions = useMemo(() => {
    const opts = allWalletTypes
      .filter((wt) => wt.active !== false || wt.key === wType)
      .map((wt) => ({ value: wt.key, label: wt.name }));
    if (wType && !opts.some((o) => o.value === wType)) {
      opts.unshift({ value: wType, label: getWalletTypeLabel(wType) });
    }
    return opts;
  }, [allWalletTypes, wType, getWalletTypeLabel]);

  // ==================== REORDER HELPER ==================== //
  async function handleReorder(endpoint: string, id: string, direction: 'up' | 'down') {
    if (reorderingId) return;
    setReorderingId(id);
    try {
      const res = await fetch(`${endpoint}/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ move: direction })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal mengubah urutan.');
      await fetchDashboard({}, true);
    } catch (err: any) {
      notify(err?.message || 'Gagal mengubah urutan.', 'error');
    } finally {
      setReorderingId('');
    }
  }

  // ==================== HANDLERS JENIS TRANSAKSI ==================== //
  function openCreateType() {
    setEditingType(null);
    setTName('');
    setTDirection('out');
    setTIncludeDaily(false);
    setTIsSaving(false);
    setTColor(CAT_COLORS[5]);
    setTypeError('');
    setTypeModalOpen(true);
  }

  function openEditType(t: TransactionTypeItem) {
    setEditingType(t);
    setTName(t.name);
    setTDirection(t.direction);
    setTIncludeDaily(t.includeInDailyAvg);
    setTIsSaving(t.isSaving);
    setTColor(t.color || CAT_COLORS[0]);
    setTypeError('');
    setTypeModalOpen(true);
  }

  async function handleSaveType() {
    if (savingType) return;
    const cleanName = tName.trim();
    if (!cleanName) {
      setTypeError('Nama jenis transaksi wajib diisi.');
      return;
    }

    setSavingType(true);
    setTypeError('');
    try {
      const payload = {
        name: cleanName,
        direction: tDirection,
        includeInDailyAvg: tDirection === 'in' ? false : tIncludeDaily,
        isSaving: tDirection === 'in' ? false : tIsSaving,
        color: tColor
      };
      if (editingType) {
        const res = await fetch(`/api/master/types/${editingType.id}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Gagal memperbarui jenis transaksi.');
        notify(`Jenis "${cleanName}" diperbarui.`, 'success', 'Jenis Disimpan');
      } else {
        const res = await fetch('/api/master/types', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Gagal menambah jenis transaksi.');
        if (data.transactionType?.key) {
          setSelectedCatTypeKey(data.transactionType.key);
        }
        notify(`Jenis "${cleanName}" berhasil ditambahkan.`, 'success', 'Jenis Baru');
      }
      setTypeModalOpen(false);
      await fetchDashboard({}, true);
    } catch (err: any) {
      setTypeError(err?.message || 'Gagal menyimpan jenis transaksi.');
    } finally {
      setSavingType(false);
    }
  }

  async function handleRestoreType(t: TransactionTypeItem) {
    try {
      const res = await fetch(`/api/master/types/${t.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ active: true })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal mengaktifkan jenis.');
      await fetchDashboard({}, true);
      notify(`Jenis "${t.name}" diaktifkan kembali.`, 'success');
    } catch (err: any) {
      notify(err?.message || 'Gagal mengaktifkan jenis.', 'error');
    }
  }

  async function confirmDeleteType() {
    if (!deleteTypeTarget || deleting) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/master/types/${deleteTypeTarget.id}`, { method: 'DELETE' });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Gagal menghapus jenis transaksi.');
      setDeleteTypeTarget(null);
      await fetchDashboard({}, true);
      notify(data.message || 'Jenis transaksi dihapus.', data.archived ? 'info' : 'success');
    } catch (err: any) {
      notify(err?.message || 'Gagal menghapus jenis transaksi.', 'error');
    } finally {
      setDeleting(false);
    }
  }

  // ==================== HANDLERS KATEGORI & SUB-KATEGORI ==================== //
  function openCreateCategory(typeKey: CategoryType) {
    const tObj = activeTransactionTypes.find((t) => t.key === typeKey);
    setEditingCat(null);
    setCatType(typeKey);
    setCatName('');
    setCatColor(tObj?.color || CAT_COLORS[0]);
    setSubList([]);
    setSubOriginMap({});
    setEditingSubIdx(null);
    setEditingSubDraft('');
    setNewSubInput('');
    setCatError('');
    setCatModalOpen(true);
  }

  function openEditCategory(cat: CategoryItem) {
    const subs = [...(cat.subCategories || [])];
    const origin: Record<string, string> = {};
    subs.forEach((s) => {
      origin[s] = s;
    });
    setEditingCat(cat);
    setCatType(cat.type);
    setCatName(cat.name);
    setCatColor(cat.color || CAT_COLORS[0]);
    setSubList(subs);
    setSubOriginMap(origin);
    setEditingSubIdx(null);
    setEditingSubDraft('');
    setNewSubInput('');
    setCatError('');
    setCatModalOpen(true);
  }

  function handleAddSubChip() {
    const clean = newSubInput.trim().slice(0, 60);
    if (!clean) return;
    if (subList.some((s) => s.toLowerCase() === clean.toLowerCase())) {
      setNewSubInput('');
      return;
    }
    setSubList((prev) => [...prev, clean]);
    setNewSubInput('');
  }

  function handleRemoveSubChip(subName: string) {
    setSubList((prev) => prev.filter((s) => s !== subName));
    setEditingSubIdx(null);
  }

  function handleStartEditSub(idx: number) {
    setEditingSubIdx(idx);
    setEditingSubDraft(subList[idx] || '');
  }

  function handleConfirmEditSub(idx: number) {
    const clean = editingSubDraft.trim().slice(0, 60);
    const oldVal = subList[idx];
    if (!clean || clean === oldVal) {
      setEditingSubIdx(null);
      return;
    }
    if (subList.some((s, i) => i !== idx && s.toLowerCase() === clean.toLowerCase())) {
      setCatError(`Sub-kategori "${clean}" sudah ada di daftar.`);
      return;
    }
    setCatError('');
    setSubList((prev) => prev.map((s, i) => (i === idx ? clean : s)));
    setSubOriginMap((prev) => {
      const next = { ...prev };
      const originalName = prev[oldVal] || oldVal;
      delete next[oldVal];
      next[clean] = originalName;
      return next;
    });
    setEditingSubIdx(null);
  }

  function handleMoveSub(idx: number, dir: -1 | 1) {
    const targetIdx = idx + dir;
    if (targetIdx < 0 || targetIdx >= subList.length) return;
    setSubList((prev) => {
      const next = [...prev];
      const tmp = next[idx];
      next[idx] = next[targetIdx];
      next[targetIdx] = tmp;
      return next;
    });
    setEditingSubIdx(null);
  }

  async function handleSaveCategory() {
    if (savingCat) return;
    const cleanName = catName.trim();
    if (!cleanName) {
      setCatError('Nama kategori wajib diisi.');
      return;
    }

    const finalSubs = [...subList];
    const pendingSub = newSubInput.trim().slice(0, 60);
    if (pendingSub && !finalSubs.some((s) => s.toLowerCase() === pendingSub.toLowerCase())) {
      finalSubs.push(pendingSub);
    }

    const renamedSubs: Array<{ from: string; to: string }> = [];
    if (editingCat) {
      finalSubs.forEach((currentName) => {
        const orig = subOriginMap[currentName];
        if (orig && orig !== currentName) {
          renamedSubs.push({ from: orig, to: currentName });
        }
      });
    }

    setSavingCat(true);
    setCatError('');
    try {
      if (editingCat) {
        const res = await fetch(`/api/master/categories/${editingCat.id}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            type: catType,
            name: cleanName,
            color: catColor,
            subCategories: finalSubs,
            ...(renamedSubs.length > 0 ? { renamedSubs } : {})
          })
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Gagal memperbarui kategori.');
        setSelectedCatTypeKey(catType);
        notify(`Kategori "${cleanName}" diperbarui.`, 'success', 'Kategori Disimpan');
      } else {
        const res = await fetch('/api/master/categories', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            type: catType,
            name: cleanName,
            color: catColor,
            subCategories: finalSubs
          })
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Gagal menambah kategori.');
        setSelectedCatTypeKey(catType);
        notify(`Kategori "${cleanName}" ditambahkan.`, 'success', 'Kategori Baru');
      }

      setCatModalOpen(false);
      await fetchDashboard({}, true);
    } catch (err: any) {
      setCatError(err?.message || 'Gagal menyimpan kategori.');
    } finally {
      setSavingCat(false);
    }
  }

  async function handleRestoreCategory(cat: CategoryItem) {
    try {
      const res = await fetch(`/api/master/categories/${cat.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ active: true })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal mengaktifkan kembali kategori.');
      await fetchDashboard({}, true);
      notify(`Kategori "${cat.name}" diaktifkan kembali.`, 'success');
    } catch (err: any) {
      notify(err?.message || 'Gagal mengaktifkan kategori.', 'error');
    }
  }

  async function confirmDeleteCategory() {
    if (!deleteCatTarget || deleting) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/master/categories/${deleteCatTarget.id}`, { method: 'DELETE' });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Gagal menghapus kategori.');
      setDeleteCatTarget(null);
      await fetchDashboard({}, true);
      notify(data.message || 'Kategori dihapus.', data.archived ? 'info' : 'success');
    } catch (err: any) {
      notify(err?.message || 'Gagal menghapus kategori.', 'error');
    } finally {
      setDeleting(false);
    }
  }

  // ==================== HANDLERS DOMPET ==================== //
  function openCreateWallet() {
    setEditingWallet(null);
    setWName('');
    setWType(walletTypes[0]?.key || 'bank');
    setWInitBalance('');
    setWColor(CAT_COLORS[1]);
    setWalletError('');
    setWalletModalOpen(true);
  }

  function openEditWallet(w: WalletItem) {
    setEditingWallet(w);
    setWName(w.name);
    setWType(w.type || walletTypes[0]?.key || 'other');
    setWInitBalance(w.initialBalance ? formatNumericInput(w.initialBalance) : '');
    setWColor(w.color || CAT_COLORS[1]);
    setWalletError('');
    setWalletModalOpen(true);
  }

  async function handleSaveWallet() {
    if (savingWallet) return;
    const cleanName = wName.trim();
    if (!cleanName) {
      setWalletError('Nama dompet wajib diisi.');
      return;
    }
    const initBal = parseNumericInput(wInitBalance);

    setSavingWallet(true);
    setWalletError('');
    try {
      if (editingWallet) {
        const res = await fetch(`/api/master/wallets/${editingWallet.id}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            name: cleanName,
            type: wType,
            initialBalance: initBal,
            color: wColor
          })
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Gagal memperbarui dompet.');
        notify(`Dompet "${cleanName}" diperbarui.`, 'success', 'Dompet Disimpan');
      } else {
        const res = await fetch('/api/master/wallets', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            name: cleanName,
            type: wType,
            initialBalance: initBal,
            color: wColor
          })
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Gagal menambahkan dompet.');
        notify(`Dompet "${cleanName}" ditambahkan.`, 'success', 'Dompet Baru');
      }
      setWalletModalOpen(false);
      await fetchDashboard({}, true);
    } catch (err: any) {
      setWalletError(err?.message || 'Gagal menyimpan dompet.');
    } finally {
      setSavingWallet(false);
    }
  }

  async function handleRestoreWallet(w: WalletItem) {
    try {
      const res = await fetch(`/api/master/wallets/${w.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ active: true })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal mengaktifkan kembali dompet.');
      await fetchDashboard({}, true);
      notify(`Dompet "${w.name}" diaktifkan kembali.`, 'success');
    } catch (err: any) {
      notify(err?.message || 'Gagal mengaktifkan dompet.', 'error');
    }
  }

  async function confirmDeleteWallet() {
    if (!deleteWalletTarget || deleting) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/master/wallets/${deleteWalletTarget.id}`, { method: 'DELETE' });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Gagal menghapus dompet.');
      setDeleteWalletTarget(null);
      await fetchDashboard({}, true);
      notify(data.message || 'Dompet dihapus.', data.archived ? 'info' : 'success');
    } catch (err: any) {
      notify(err?.message || 'Gagal menghapus dompet.', 'error');
    } finally {
      setDeleting(false);
    }
  }

  // ==================== HANDLERS MASTER ITEM UMUM ==================== //
  function openCreateItem(grp: MasterItemGroup, initialName = '') {
    setItemGroup(grp);
    setEditingItem(null);
    setMName(initialName);
    setMColor(CAT_COLORS[grp === 'saving_category' ? 2 : grp === 'debt_category' ? 4 : 1]);
    setMStatusType('info');
    setItemError('');
    setItemModalOpen(true);
  }

  function openEditItem(item: MasterItem) {
    setItemGroup(item.group);
    setEditingItem(item);
    setMName(item.name);
    setMColor(item.color || CAT_COLORS[0]);
    setMStatusType(item.statusType || 'info');
    setItemError('');
    setItemModalOpen(true);
  }

  async function handleSaveItem() {
    if (savingItem) return;
    const cleanName = itemGroup === 'tag' ? mName.trim().replace(/^#+/, '') : mName.trim();
    if (!cleanName) {
      setItemError('Nama item wajib diisi.');
      return;
    }

    setSavingItem(true);
    setItemError('');
    try {
      if (editingItem) {
        const res = await fetch(`/api/master/items/${editingItem.id}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            name: cleanName,
            color: mColor,
            ...(itemGroup === 'role_preset' ? { statusType: mStatusType } : {})
          })
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Gagal memperbarui item.');
        notify(`"${cleanName}" berhasil diperbarui.`, 'success');
      } else {
        const res = await fetch('/api/master/items', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            group: itemGroup,
            name: cleanName,
            color: mColor,
            ...(itemGroup === 'role_preset' ? { statusType: mStatusType } : {})
          })
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Gagal menambah item.');
        notify(`"${cleanName}" berhasil ditambahkan.`, 'success');
      }
      setItemModalOpen(false);
      await fetchDashboard({}, true);
    } catch (err: any) {
      setItemError(err?.message || 'Gagal menyimpan item.');
    } finally {
      setSavingItem(false);
    }
  }

  async function handleRestoreItem(item: MasterItem) {
    try {
      const res = await fetch(`/api/master/items/${item.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ active: true })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal mengaktifkan kembali item.');
      await fetchDashboard({}, true);
      notify(`"${item.name}" diaktifkan kembali.`, 'success');
    } catch (err: any) {
      notify(err?.message || 'Gagal mengaktifkan item.', 'error');
    }
  }

  async function confirmDeleteItem() {
    if (!deleteItemTarget || deleting) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/master/items/${deleteItemTarget.id}`, { method: 'DELETE' });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Gagal menghapus item.');
      setDeleteItemTarget(null);
      await fetchDashboard({}, true);
      notify(data.message || 'Item dihapus.', data.archived ? 'info' : 'success');
    } catch (err: any) {
      notify(err?.message || 'Gagal menghapus item.', 'error');
    } finally {
      setDeleting(false);
    }
  }

  // ==================== HANDLERS PRESET NOMINAL ==================== //
  function addPresetValue(
    raw: string,
    setter: React.Dispatch<React.SetStateAction<number[]>>,
    clearInput: () => void
  ) {
    const val = parseNumericInput(raw);
    if (val <= 0) return;
    setter((prev) => Array.from(new Set([...prev, val])).sort((a, b) => a - b).slice(0, 12));
    clearInput();
  }

  async function handleSaveAllPresets() {
    if (savingPresets) return;
    setSavingPresets(true);
    try {
      await savePresets({
        quickAmounts: draftQuick,
        savingPresets: draftSavingPresets,
        budgetPresets: draftBudgetPresets
      });
    } catch (err: any) {
      notify(err?.message || 'Gagal menyimpan preset nominal.', 'error');
    } finally {
      setSavingPresets(false);
    }
  }

  if (!currentUser?.isAdmin) {
    return (
      <>
        <PageHeader title="Master Data" description="Khusus Admin ParadisaLand" />
        <LippoAlert
          severity="error"
          title="Akses Khusus Admin"
          description="Pengelolaan Jenis Transaksi, Kategori, Sub-Kategori, Dompet, Kategori Saving/Hutang, Tag, dan Preset hanya dapat dilakukan oleh Admin."
          action={
            <Button component={Link} href="/" size="small" variant="outlined" color="secondary">
              Kembali ke Ringkasan
            </Button>
          }
        />
      </>
    );
  }

  const allTypesList = transactionTypes.length > 0 ? transactionTypes : activeTransactionTypes;

  function renderMasterItemGrid(
    items: MasterItem[],
    grp: MasterItemGroup,
    emptyDesc: string,
    showPrefixHash = false
  ) {
    if (items.length === 0) {
      return (
        <EmptyState
          headingLevel="h3"
          illustration={
            <Box
              sx={{
                width: 52,
                height: 52,
                borderRadius: '50%',
                bgcolor: 'var(--color-black-300)',
                color: 'var(--color-text-secondary)',
                display: 'grid',
                placeItems: 'center'
              }}
            >
              <IconTag size={26} />
            </Box>
          }
          title={`Belum ada ${GROUP_META[grp].title}`}
          description={emptyDesc}
          action={
            <Button
              size="small"
              variant="contained"
              color="secondary"
              startIcon={<IconPlus size={14} />}
              onClick={() => openCreateItem(grp)}
            >
              Tambah {GROUP_META[grp].itemLabel}
            </Button>
          }
        />
      );
    }

    return (
      <Box
        sx={{
          display: 'grid',
          gap: 1.25,
          gridTemplateColumns: { xs: '1fr', md: 'repeat(2, minmax(0, 1fr))' }
        }}
      >
        {items.map((item, idx) => {
          const isArchived = item.active === false;
          const isFallback = item.id.startsWith('fallback-');
          return (
            <Box
              key={item.id}
              sx={{
                p: 1.5,
                borderRadius: '10px',
                border: '1px solid var(--color-black-400)',
                bgcolor: 'var(--color-black-200)',
                opacity: isArchived ? 0.65 : 1,
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: 1,
                minWidth: 0
              }}
            >
              <Stack direction="row" spacing={1.25} alignItems="center" sx={{ minWidth: 0 }}>
                <Box
                  sx={{
                    width: 12,
                    height: 12,
                    borderRadius: '50%',
                    bgcolor: item.color || CAT_COLORS[0],
                    flexShrink: 0
                  }}
                />
                <Box sx={{ minWidth: 0 }}>
                  <Stack direction="row" spacing={0.75} alignItems="center" flexWrap="wrap">
                    <Typography noWrap sx={{ fontSize: '0.875rem', fontWeight: 700, color: 'var(--color-text-primary)' }}>
                      {showPrefixHash ? `#${item.name}` : item.name}
                    </Typography>
                    {grp === 'role_preset' && item.statusType && (
                      <StatusPill label={STATUS_STYLE_MAP[item.statusType].label} type={item.statusType} size="small" />
                    )}
                    {isArchived && <StatusPill label="Diarsipkan" type="neutral" size="small" />}
                  </Stack>
                  {grp === 'wallet_type' && (
                    <Typography sx={{ fontSize: '0.7rem', color: 'var(--color-text-secondary)' }}>
                      Kode: {item.key}
                    </Typography>
                  )}
                </Box>
              </Stack>

              {!isFallback && (
                <Stack direction="row" spacing={0.25} alignItems="center" sx={{ flexShrink: 0 }}>
                  {isArchived ? (
                    <Button
                      size="small"
                      variant="outlined"
                      startIcon={<IconRestore size={13} />}
                      onClick={() => handleRestoreItem(item)}
                    >
                      Aktifkan
                    </Button>
                  ) : (
                    <>
                      <Tooltip title="Naikkan urutan">
                        <span>
                          <IconButton
                            size="small"
                            disabled={idx === 0 || Boolean(reorderingId)}
                            onClick={() => handleReorder('/api/master/items', item.id, 'up')}
                          >
                            <IconUp size={14} />
                          </IconButton>
                        </span>
                      </Tooltip>
                      <Tooltip title="Turunkan urutan">
                        <span>
                          <IconButton
                            size="small"
                            disabled={idx === items.length - 1 || Boolean(reorderingId)}
                            onClick={() => handleReorder('/api/master/items', item.id, 'down')}
                          >
                            <IconDown size={14} />
                          </IconButton>
                        </span>
                      </Tooltip>
                      <Tooltip title="Edit">
                        <IconButton size="small" onClick={() => openEditItem(item)}>
                          <IconPencil size={15} />
                        </IconButton>
                      </Tooltip>
                      <Tooltip title="Hapus / Arsipkan">
                        <IconButton
                          size="small"
                          sx={{ color: 'var(--color-status-error-text)' }}
                          onClick={() => setDeleteItemTarget(item)}
                        >
                          <IconTrash size={15} />
                        </IconButton>
                      </Tooltip>
                    </>
                  )}
                </Stack>
              )}
            </Box>
          );
        })}
      </Box>
    );
  }

  return (
    <>
      <PageHeader
        title="Master Data"
        description="Pusat kustomisasi seluruh item sistem: Jenis, Kategori, Sub-Kategori, Dompet & Tipe Dompet, Saving, Hutang, Tag, Role, dan Preset Nominal"
        actions={
          activeTab === 'types' ? (
            <Button size="small" variant="contained" color="secondary" startIcon={<IconPlus size={15} />} onClick={openCreateType}>
              Tambah Jenis
            </Button>
          ) : activeTab === 'wallets' ? (
            <Button size="small" variant="contained" color="secondary" startIcon={<IconPlus size={15} />} onClick={openCreateWallet}>
              Tambah Dompet
            </Button>
          ) : activeTab === 'categories' ? (
            <Button
              size="small"
              variant="contained"
              color="secondary"
              startIcon={<IconPlus size={15} />}
              onClick={() => openCreateCategory(selectedCatTypeKey)}
            >
              Tambah Kategori
            </Button>
          ) : activeTab === 'saving-debt' ? (
            <Button
              size="small"
              variant="contained"
              color="secondary"
              startIcon={<IconPlus size={15} />}
              onClick={() => openCreateItem('saving_category')}
            >
              Tambah Kategori Saving
            </Button>
          ) : (
            <Button
              size="small"
              variant="contained"
              color="secondary"
              startIcon={<IconPlus size={15} />}
              onClick={() => openCreateItem('tag')}
            >
              Tambah Tag
            </Button>
          )
        }
      />

      <FormStack>
        <Box sx={{ borderBottom: '1px solid var(--color-black-400)', overflowX: 'auto' }}>
          <LippoTabs
            id="master-data-tabs"
            level="page"
            ariaLabel="Tab master data"
            value={activeTab}
            onChange={(val) => setActiveTab(val as MasterTab)}
            items={[
              { value: 'types', label: 'Jenis', icon: <IconTag size={15} /> },
              { value: 'categories', label: 'Kategori', icon: <IconFolders size={15} /> },
              { value: 'wallets', label: 'Dompet', icon: <IconWallet size={15} /> },
              { value: 'saving-debt', label: 'Saving & Hutang', icon: <IconPiggy size={15} /> },
              { value: 'presets', label: 'Tag & Preset', icon: <IconSliders size={15} /> }
            ]}
          />
        </Box>

        {/* ==================== TAB 1: MASTER JENIS TRANSAKSI ==================== */}
        {activeTab === 'types' && (
          <FormSection
            title="Master Jenis Transaksi"
            subtitle="Semua pilihan jenis di Ringkasan, Rutin, Tabungan, Hutang, dan Analitik mengikuti daftar ini. Anda bisa menambah, mengedit, mengubah warna, dan mengatur urutannya."
          >
            <Box
              sx={{
                display: 'grid',
                gap: 1.5,
                gridTemplateColumns: { xs: '1fr', md: 'repeat(2, minmax(0, 1fr))' }
              }}
            >
              {allTypesList.map((t, idx) => {
                const isArchived = t.active === false;
                const linkedCats = catCountByType[t.key] || 0;
                return (
                  <Box
                    key={t.id}
                    sx={{
                      p: 2,
                      borderRadius: '10px',
                      border: '1px solid var(--color-black-400)',
                      bgcolor: 'var(--color-black-200)',
                      opacity: isArchived ? 0.65 : 1,
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 1.25,
                      minWidth: 0
                    }}
                  >
                    <Stack direction="row" justifyContent="space-between" alignItems="flex-start" spacing={1}>
                      <Stack direction="row" spacing={1.25} alignItems="center" sx={{ minWidth: 0 }}>
                        <Box sx={{ width: 14, height: 14, borderRadius: '50%', bgcolor: t.color, flexShrink: 0 }} />
                        <Box sx={{ minWidth: 0 }}>
                          <Typography noWrap sx={{ fontSize: '0.95rem', fontWeight: 700, color: 'var(--color-text-primary)' }}>
                            {t.name}
                          </Typography>
                          <Typography sx={{ fontSize: '0.75rem', color: 'var(--color-text-secondary)' }}>
                            {linkedCats} kategori aktif
                          </Typography>
                        </Box>
                      </Stack>

                      <Stack direction="row" spacing={0.25} sx={{ flexShrink: 0 }}>
                        {isArchived ? (
                          <Button size="small" variant="outlined" startIcon={<IconRestore size={14} />} onClick={() => handleRestoreType(t)}>
                            Aktifkan
                          </Button>
                        ) : (
                          <>
                            <Tooltip title="Naikkan urutan">
                              <span>
                                <IconButton
                                  size="small"
                                  disabled={idx === 0 || Boolean(reorderingId)}
                                  onClick={() => handleReorder('/api/master/types', t.id, 'up')}
                                >
                                  <IconUp size={15} />
                                </IconButton>
                              </span>
                            </Tooltip>
                            <Tooltip title="Turunkan urutan">
                              <span>
                                <IconButton
                                  size="small"
                                  disabled={idx === allTypesList.length - 1 || Boolean(reorderingId)}
                                  onClick={() => handleReorder('/api/master/types', t.id, 'down')}
                                >
                                  <IconDown size={15} />
                                </IconButton>
                              </span>
                            </Tooltip>
                            <Tooltip title="Edit jenis">
                              <IconButton size="small" onClick={() => openEditType(t)}>
                                <IconPencil size={16} />
                              </IconButton>
                            </Tooltip>
                            <Tooltip title="Hapus / Arsipkan jenis">
                              <IconButton
                                size="small"
                                sx={{ color: 'var(--color-status-error-text)' }}
                                onClick={() => setDeleteTypeTarget(t)}
                              >
                                <IconTrash size={16} />
                              </IconButton>
                            </Tooltip>
                          </>
                        )}
                      </Stack>
                    </Stack>

                    <Stack direction="row" flexWrap="wrap" gap={0.75}>
                      <StatusPill
                        label={t.direction === 'in' ? 'Uang Masuk (+)' : 'Uang Keluar (−)'}
                        type={t.direction === 'in' ? 'success' : 'error'}
                      />
                      {t.direction === 'out' && t.includeInDailyAvg && (
                        <StatusPill label="Masuk Rata-rata / Hari" type="waiting" />
                      )}
                      {t.direction === 'out' && !t.includeInDailyAvg && !t.isSaving && (
                        <StatusPill label="Non-Operasional (Exclude Harian)" type="neutral" />
                      )}
                      {t.direction === 'out' && t.isSaving && (
                        <StatusPill label="Savings / Invest / Goals" type="info" />
                      )}
                      {isArchived && <StatusPill label="Diarsipkan" type="neutral" />}
                    </Stack>

                    <Box sx={{ mt: 'auto', pt: 0.5 }}>
                      <Button
                        size="small"
                        variant="outlined"
                        endIcon={<IconArrowRight size={14} />}
                        onClick={() => {
                          setSelectedCatTypeKey(t.key);
                          setActiveTab('categories');
                        }}
                      >
                        Kelola Kategori ({linkedCats})
                      </Button>
                    </Box>
                  </Box>
                );
              })}
            </Box>
          </FormSection>
        )}

        {/* ==================== TAB 2: MASTER KATEGORI & SUB-KATEGORI ==================== */}
        {activeTab === 'categories' && (
          <FormSection
            title={`Master Kategori — ${selectedTypeObj?.name || selectedCatTypeKey}`}
            subtitle="Edit nama kategori, rename sub-kategori langsung di dalam modal edit (histori otomatis sinkron), pindah jenis, dan atur urutan tampilnya."
          >
            <Stack direction="row" flexWrap="wrap" gap={0.75} sx={{ mb: 2 }}>
              {allTypesList
                .filter((t) => t.active !== false || t.key === selectedCatTypeKey)
                .map((t) => {
                  const active = t.key === selectedCatTypeKey;
                  const count = catCountByType[t.key] || 0;
                  return (
                    <Chip
                      key={t.key}
                      size="small"
                      clickable
                      onClick={() => setSelectedCatTypeKey(t.key)}
                      icon={
                        <Box
                          sx={{
                            width: 8,
                            height: 8,
                            borderRadius: '50%',
                            bgcolor: active ? '#FFFFFF' : t.color,
                            ml: 1
                          }}
                        />
                      }
                      label={`${t.name} (${count})`}
                      sx={{
                        fontWeight: active ? 700 : 500,
                        fontSize: '0.78rem',
                        bgcolor: active ? 'var(--color-mahogany-700)' : 'var(--color-black-200)',
                        color: active ? '#FFFFFF' : 'var(--color-text-primary)',
                        border: `1px solid ${active ? 'var(--color-mahogany-700)' : 'var(--color-black-400)'}`,
                        '&:hover': {
                          bgcolor: active ? 'var(--color-mahogany-800)' : 'var(--color-black-300)'
                        },
                        '&:focus, &.Mui-focusVisible': {
                          bgcolor: active ? 'var(--color-mahogany-700)' : 'var(--color-black-200)'
                        }
                      }}
                    />
                  );
                })}
            </Stack>

            {displayedCategories.length === 0 ? (
              <EmptyState
                headingLevel="h3"
                illustration={
                  <Box
                    sx={{
                      width: 56,
                      height: 56,
                      borderRadius: '50%',
                      bgcolor: 'var(--color-black-300)',
                      color: 'var(--color-text-secondary)',
                      display: 'grid',
                      placeItems: 'center'
                    }}
                  >
                    <IconFolders size={28} />
                  </Box>
                }
                title={`Belum ada kategori untuk ${selectedTypeObj?.name || 'jenis ini'}`}
                description="Tambahkan kategori dan sub-kategori agar siap dipilih saat mencatat transaksi."
                action={
                  <Button
                    size="small"
                    variant="contained"
                    color="secondary"
                    startIcon={<IconPlus size={15} />}
                    onClick={() => openCreateCategory(selectedCatTypeKey)}
                  >
                    Tambah Kategori
                  </Button>
                }
              />
            ) : (
              <Box
                sx={{
                  display: 'grid',
                  gap: 1.5,
                  gridTemplateColumns: { xs: '1fr', md: 'repeat(2, minmax(0, 1fr))' }
                }}
              >
                {displayedCategories.map((cat, idx) => {
                  const isArchived = cat.active === false;
                  return (
                    <Box
                      key={cat.id}
                      sx={{
                        p: 1.75,
                        borderRadius: '10px',
                        border: '1px solid var(--color-black-400)',
                        bgcolor: 'var(--color-black-200)',
                        opacity: isArchived ? 0.65 : 1,
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 1.25,
                        minWidth: 0
                      }}
                    >
                      <Stack direction="row" justifyContent="space-between" alignItems="center" spacing={1}>
                        <Stack direction="row" spacing={1.25} alignItems="center" sx={{ minWidth: 0 }}>
                          <Box
                            sx={{
                              width: 12,
                              height: 12,
                              borderRadius: '50%',
                              bgcolor: cat.color || CAT_COLORS[0],
                              flexShrink: 0
                            }}
                          />
                          <Typography noWrap sx={{ fontSize: '0.9375rem', fontWeight: 700, color: 'var(--color-text-primary)' }}>
                            {cat.name}
                          </Typography>
                          {isArchived && <StatusPill label="Diarsipkan" type="neutral" />}
                        </Stack>

                        <Stack direction="row" spacing={0.25} sx={{ flexShrink: 0 }}>
                          {isArchived ? (
                            <Button
                              size="small"
                              variant="outlined"
                              startIcon={<IconRestore size={14} />}
                              onClick={() => handleRestoreCategory(cat)}
                            >
                              Aktifkan
                            </Button>
                          ) : (
                            <>
                              <Tooltip title="Naikkan urutan">
                                <span>
                                  <IconButton
                                    size="small"
                                    disabled={idx === 0 || Boolean(reorderingId)}
                                    onClick={() => handleReorder('/api/master/categories', cat.id, 'up')}
                                  >
                                    <IconUp size={15} />
                                  </IconButton>
                                </span>
                              </Tooltip>
                              <Tooltip title="Turunkan urutan">
                                <span>
                                  <IconButton
                                    size="small"
                                    disabled={idx === displayedCategories.length - 1 || Boolean(reorderingId)}
                                    onClick={() => handleReorder('/api/master/categories', cat.id, 'down')}
                                  >
                                    <IconDown size={15} />
                                  </IconButton>
                                </span>
                              </Tooltip>
                              <Tooltip title="Edit kategori & sub-kategori">
                                <IconButton size="small" onClick={() => openEditCategory(cat)}>
                                  <IconPencil size={16} />
                                </IconButton>
                              </Tooltip>
                              <Tooltip title="Hapus / Arsipkan kategori">
                                <IconButton
                                  size="small"
                                  sx={{ color: 'var(--color-status-error-text)' }}
                                  onClick={() => setDeleteCatTarget(cat)}
                                >
                                  <IconTrash size={16} />
                                </IconButton>
                              </Tooltip>
                            </>
                          )}
                        </Stack>
                      </Stack>

                      {cat.subCategories && cat.subCategories.length > 0 ? (
                        <Stack direction="row" flexWrap="wrap" gap={0.625}>
                          {cat.subCategories.map((sub) => (
                            <Chip
                              key={sub}
                              size="small"
                              label={sub}
                              sx={{
                                height: 22,
                                fontSize: '0.72rem',
                                bgcolor: 'var(--color-background-primary)',
                                border: '1px solid var(--color-black-400)',
                                color: 'var(--color-text-primary)'
                              }}
                            />
                          ))}
                        </Stack>
                      ) : (
                        <Typography sx={{ fontSize: '0.75rem', color: 'var(--color-text-secondary)', fontStyle: 'italic' }}>
                          Belum ada sub-kategori
                        </Typography>
                      )}
                    </Box>
                  );
                })}
              </Box>
            )}
          </FormSection>
        )}

        {/* ==================== TAB 3: MASTER DOMPET & TIPE DOMPET ==================== */}
        {activeTab === 'wallets' && (
          <>
            <FormSection
              title="Master Dompet / Sumber Dana"
              subtitle="Kelola rekening bank, tunai, e-wallet, investasi, atau kartu kredit keluarga beserta saldo awal dan urutan tampilnya."
            >
              {wallets.length === 0 ? (
                <EmptyState
                  headingLevel="h3"
                  illustration={
                    <Box
                      sx={{
                        width: 56,
                        height: 56,
                        borderRadius: '50%',
                        bgcolor: 'var(--color-black-300)',
                        color: 'var(--color-text-secondary)',
                        display: 'grid',
                        placeItems: 'center'
                      }}
                    >
                      <IconWallet size={28} />
                    </Box>
                  }
                  title="Belum ada dompet"
                  description="Tambahkan dompet atau rekening untuk mulai melacak saldo."
                />
              ) : (
                <Box
                  sx={{
                    display: 'grid',
                    gap: 1.5,
                    gridTemplateColumns: { xs: '1fr', md: 'repeat(2, minmax(0, 1fr))' }
                  }}
                >
                  {wallets.map((w, idx) => {
                    const isArchived = w.active === false;
                    const bal = balanceByWallet[w.name];
                    const typeLabel = getWalletTypeLabel(w.type);
                    return (
                      <Box
                        key={w.id}
                        sx={{
                          p: 2,
                          borderRadius: '10px',
                          border: '1px solid var(--color-black-400)',
                          bgcolor: 'var(--color-black-200)',
                          opacity: isArchived ? 0.65 : 1,
                          display: 'flex',
                          flexDirection: 'column',
                          gap: 1.25,
                          minWidth: 0
                        }}
                      >
                        <Stack direction="row" justifyContent="space-between" alignItems="center" spacing={1}>
                          <Stack direction="row" spacing={1.25} alignItems="center" sx={{ minWidth: 0 }}>
                            <IconWallet size={18} color={w.color || CAT_COLORS[1]} />
                            <Box sx={{ minWidth: 0 }}>
                              <Typography noWrap sx={{ fontSize: '0.9375rem', fontWeight: 700, color: 'var(--color-text-primary)' }}>
                                {w.name}
                              </Typography>
                              <Typography sx={{ fontSize: '0.75rem', color: 'var(--color-text-secondary)' }}>
                                {typeLabel} • Saldo Awal: {formatRupiah(w.initialBalance)}
                              </Typography>
                            </Box>
                          </Stack>

                          <Stack direction="row" spacing={0.25} sx={{ flexShrink: 0 }}>
                            {isArchived ? (
                              <Button
                                size="small"
                                variant="outlined"
                                startIcon={<IconRestore size={14} />}
                                onClick={() => handleRestoreWallet(w)}
                              >
                                Aktifkan
                              </Button>
                            ) : (
                              <>
                                <Tooltip title="Naikkan urutan">
                                  <span>
                                    <IconButton
                                      size="small"
                                      disabled={idx === 0 || Boolean(reorderingId)}
                                      onClick={() => handleReorder('/api/master/wallets', w.id, 'up')}
                                    >
                                      <IconUp size={15} />
                                    </IconButton>
                                  </span>
                                </Tooltip>
                                <Tooltip title="Turunkan urutan">
                                  <span>
                                    <IconButton
                                      size="small"
                                      disabled={idx === wallets.length - 1 || Boolean(reorderingId)}
                                      onClick={() => handleReorder('/api/master/wallets', w.id, 'down')}
                                    >
                                      <IconDown size={15} />
                                    </IconButton>
                                  </span>
                                </Tooltip>
                                <Tooltip title="Edit dompet">
                                  <IconButton size="small" onClick={() => openEditWallet(w)}>
                                    <IconPencil size={16} />
                                  </IconButton>
                                </Tooltip>
                                <Tooltip title="Hapus / Arsipkan dompet">
                                  <IconButton
                                    size="small"
                                    sx={{ color: 'var(--color-status-error-text)' }}
                                    onClick={() => setDeleteWalletTarget(w)}
                                  >
                                    <IconTrash size={16} />
                                  </IconButton>
                                </Tooltip>
                              </>
                            )}
                          </Stack>
                        </Stack>

                        <Stack direction="row" justifyContent="space-between" alignItems="center">
                          <Typography sx={{ fontSize: '0.78rem', color: 'var(--color-text-secondary)' }}>
                            Saldo Aktual
                          </Typography>
                          <Typography
                            sx={{
                              fontSize: '0.9375rem',
                              fontWeight: 700,
                              fontVariantNumeric: 'tabular-nums',
                              color:
                                (bal?.balance ?? w.initialBalance) < 0
                                  ? 'var(--color-status-error-text)'
                                  : 'var(--color-text-primary)'
                            }}
                          >
                            {formatRupiah(bal?.balance ?? w.initialBalance)}
                          </Typography>
                        </Stack>
                      </Box>
                    );
                  })}
                </Box>
              )}
            </FormSection>

            <FormSection
              title="Master Tipe Dompet"
              subtitle="Kustomisasi klasifikasi dompet (mis. Rekening Syariah, Investasi / RDN, Emas, Deposito, PayLater)."
              actions={
                <Button
                  size="small"
                  variant="outlined"
                  color="secondary"
                  startIcon={<IconPlus size={14} />}
                  onClick={() => openCreateItem('wallet_type')}
                >
                  Tambah Tipe Dompet
                </Button>
              }
            >
              {renderMasterItemGrid(
                allWalletTypes,
                'wallet_type',
                'Tambahkan tipe dompet untuk mengelompokkan rekening & sumber dana.'
              )}
            </FormSection>
          </>
        )}

        {/* ==================== TAB 4: MASTER SAVING & HUTANG ==================== */}
        {activeTab === 'saving-debt' && (
          <>
            <FormSection
              title="Master Kategori Saving / Tabungan"
              subtitle="Seluruh kategori kantong di halaman Saving & Tabungan mengikuti daftar ini. Mengubah nama otomatis menyelaraskan kantong tabungan yang ada."
              actions={
                <Button
                  size="small"
                  variant="outlined"
                  color="secondary"
                  startIcon={<IconPlus size={14} />}
                  onClick={() => openCreateItem('saving_category')}
                >
                  Tambah Kategori Saving
                </Button>
              }
            >
              {renderMasterItemGrid(
                allSavingCategories,
                'saving_category',
                'Tambahkan kategori tujuan tabungan seperti Dana Darurat, Tabungan Nikah, atau DP Rumah.'
              )}
            </FormSection>

            <FormSection
              title="Master Kategori Hutang & Piutang"
              subtitle="Kelompokkan catatan hutang & piutang (Cicilan Barang, KPR, Kartu Kredit, Talangan, dll.). Mengubah nama otomatis menyelaraskan catatan yang ada."
              actions={
                <Button
                  size="small"
                  variant="outlined"
                  color="secondary"
                  startIcon={<IconPlus size={14} />}
                  onClick={() => openCreateItem('debt_category')}
                >
                  Tambah Kategori Hutang
                </Button>
              }
            >
              {renderMasterItemGrid(
                allDebtCategories,
                'debt_category',
                'Tambahkan kategori hutang dan piutang agar mudah difilter dan dianalisis.'
              )}
            </FormSection>
          </>
        )}

        {/* ==================== TAB 5: TAG, ROLE PRESET & NOMINAL CEPAT ==================== */}
        {activeTab === 'presets' && (
          <>
            <FormSection
              title="Master Tag / Event (#Tag)"
              subtitle="Kelola daftar #Tag untuk transaksi & tagihan rutin. Rename tag otomatis memperbarui seluruh transaksi lama yang menggunakan tag tersebut."
              actions={
                <Button
                  size="small"
                  variant="outlined"
                  color="secondary"
                  startIcon={<IconPlus size={14} />}
                  onClick={() => openCreateItem('tag')}
                >
                  Tambah Tag
                </Button>
              }
            >
              {unregisteredTags.length > 0 && (
                <Box
                  sx={{
                    p: 1.5,
                    mb: 2,
                    borderRadius: '8px',
                    bgcolor: 'var(--color-black-200)',
                    border: '1px solid var(--color-black-400)'
                  }}
                >
                  <Typography sx={{ fontSize: '0.78rem', fontWeight: 600, color: 'var(--color-text-primary)', mb: 0.75 }}>
                    Tag sudah terpakai di riwayat (klik untuk daftarkan ke Master agar mudah di-rename):
                  </Typography>
                  <Stack direction="row" flexWrap="wrap" gap={0.75}>
                    {unregisteredTags.map((t) => (
                      <Chip
                        key={t}
                        size="small"
                        clickable
                        icon={<IconHash size={12} />}
                        label={`${t} (+ Master)`}
                        onClick={() => openCreateItem('tag', t)}
                        sx={{
                          bgcolor: 'var(--color-background-primary)',
                          border: '1px solid var(--color-black-400)',
                          color: 'var(--color-text-primary)',
                          '&:focus, &.Mui-focusVisible': { bgcolor: 'var(--color-background-primary)' }
                        }}
                      />
                    ))}
                  </Stack>
                </Box>
              )}

              {renderMasterItemGrid(
                allMasterTags,
                'tag',
                'Tambahkan tag seperti #Nikah, #Liburan, #Renovasi agar mudah dipilih 1 klik di formulir.',
                true
              )}
            </FormSection>

            <FormSection
              title="Master Preset Role Anggota"
              subtitle="Pilihan role cepat yang muncul saat membuat atau mengedit akun anggota di Manajemen User."
              actions={
                <Button
                  size="small"
                  variant="outlined"
                  color="secondary"
                  startIcon={<IconPlus size={14} />}
                  onClick={() => openCreateItem('role_preset')}
                >
                  Tambah Preset Role
                </Button>
              }
            >
              {renderMasterItemGrid(
                allRolePresets,
                'role_preset',
                'Tambahkan preset role seperti Suami, Istri, Anak, Orang Tua, atau Bisnis.'
              )}
            </FormSection>

            <FormSection
              title="Preset Nominal Cepat (Quick Amounts)"
              subtitle="Sesuaikan tombol angka cepat yang tampil di form Tambah Transaksi, Tagihan Rutin, Setor/Tarik Saving, dan Target Budget."
              actions={
                <Button
                  size="small"
                  variant="contained"
                  color="secondary"
                  disabled={savingPresets}
                  startIcon={savingPresets ? <CircularProgress size={14} color="inherit" /> : <IconSave size={14} />}
                  onClick={handleSaveAllPresets}
                >
                  {savingPresets ? 'Menyimpan...' : 'Simpan Preset'}
                </Button>
              }
            >
              <Stack spacing={2.5}>
                {/* 1. Transaksi & Rutin */}
                <Box>
                  <Stack direction="row" justifyContent="space-between" alignItems="center" flexWrap="wrap" gap={1} sx={{ mb: 1 }}>
                    <Typography sx={{ fontSize: '0.84rem', fontWeight: 700, color: 'var(--color-text-primary)' }}>
                      Nominal Cepat Transaksi & Rutin
                    </Typography>
                    <Button
                      size="small"
                      variant="text"
                      color="inherit"
                      onClick={() => setDraftQuick([...QUICK_AMOUNTS])}
                      sx={{ fontSize: '0.72rem' }}
                    >
                      Reset Default
                    </Button>
                  </Stack>
                  <Stack direction="row" flexWrap="wrap" gap={0.75} sx={{ mb: 1.25 }}>
                    {draftQuick.map((val) => (
                      <Chip
                        key={val}
                        size="small"
                        label={`+${formatCompactRupiah(val)} (${formatRupiah(val)})`}
                        onDelete={
                          draftQuick.length > 1
                            ? () => setDraftQuick((prev) => prev.filter((x) => x !== val))
                            : undefined
                        }
                        sx={{ bgcolor: 'var(--color-black-200)', border: '1px solid var(--color-black-400)' }}
                      />
                    ))}
                  </Stack>
                  <Stack direction="row" spacing={1} alignItems="center" sx={{ maxWidth: 380 }}>
                    <Field
                      size="small"
                      prefix="Rp"
                      placeholder="Contoh: 25.000"
                      value={newQuickVal}
                      onChange={(e) => setNewQuickVal(formatNumericInput(e.target.value))}
                      inputProps={{ inputMode: 'numeric' }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          addPresetValue(newQuickVal, setDraftQuick, () => setNewQuickVal(''));
                        }
                      }}
                    />
                    <Button
                      size="small"
                      variant="outlined"
                      onClick={() => addPresetValue(newQuickVal, setDraftQuick, () => setNewQuickVal(''))}
                    >
                      Tambah
                    </Button>
                  </Stack>
                </Box>

                {/* 2. Saving / Tabungan */}
                <Box sx={{ pt: 2, borderTop: '1px solid var(--color-black-400)' }}>
                  <Stack direction="row" justifyContent="space-between" alignItems="center" flexWrap="wrap" gap={1} sx={{ mb: 1 }}>
                    <Typography sx={{ fontSize: '0.84rem', fontWeight: 700, color: 'var(--color-text-primary)' }}>
                      Nominal Cepat Setor / Tarik Tabungan
                    </Typography>
                    <Button
                      size="small"
                      variant="text"
                      color="inherit"
                      onClick={() => setDraftSavingPresets([...DEFAULT_SAVING_PRESETS])}
                      sx={{ fontSize: '0.72rem' }}
                    >
                      Reset Default
                    </Button>
                  </Stack>
                  <Stack direction="row" flexWrap="wrap" gap={0.75} sx={{ mb: 1.25 }}>
                    {draftSavingPresets.map((val) => (
                      <Chip
                        key={val}
                        size="small"
                        label={`+${formatCompactRupiah(val)} (${formatRupiah(val)})`}
                        onDelete={
                          draftSavingPresets.length > 1
                            ? () => setDraftSavingPresets((prev) => prev.filter((x) => x !== val))
                            : undefined
                        }
                        sx={{ bgcolor: 'var(--color-black-200)', border: '1px solid var(--color-black-400)' }}
                      />
                    ))}
                  </Stack>
                  <Stack direction="row" spacing={1} alignItems="center" sx={{ maxWidth: 380 }}>
                    <Field
                      size="small"
                      prefix="Rp"
                      placeholder="Contoh: 2.000.000"
                      value={newSavingPresetVal}
                      onChange={(e) => setNewSavingPresetVal(formatNumericInput(e.target.value))}
                      inputProps={{ inputMode: 'numeric' }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          addPresetValue(newSavingPresetVal, setDraftSavingPresets, () => setNewSavingPresetVal(''));
                        }
                      }}
                    />
                    <Button
                      size="small"
                      variant="outlined"
                      onClick={() => addPresetValue(newSavingPresetVal, setDraftSavingPresets, () => setNewSavingPresetVal(''))}
                    >
                      Tambah
                    </Button>
                  </Stack>
                </Box>

                {/* 3. Target Budget */}
                <Box sx={{ pt: 2, borderTop: '1px solid var(--color-black-400)' }}>
                  <Stack direction="row" justifyContent="space-between" alignItems="center" flexWrap="wrap" gap={1} sx={{ mb: 1 }}>
                    <Typography sx={{ fontSize: '0.84rem', fontWeight: 700, color: 'var(--color-text-primary)' }}>
                      Preset Target Budget Bulanan
                    </Typography>
                    <Button
                      size="small"
                      variant="text"
                      color="inherit"
                      onClick={() => setDraftBudgetPresets([...DEFAULT_BUDGET_PRESETS])}
                      sx={{ fontSize: '0.72rem' }}
                    >
                      Reset Default
                    </Button>
                  </Stack>
                  <Stack direction="row" flexWrap="wrap" gap={0.75} sx={{ mb: 1.25 }}>
                    {draftBudgetPresets.map((val) => (
                      <Chip
                        key={val}
                        size="small"
                        label={`Rp ${formatCompactRupiah(val)}`}
                        onDelete={
                          draftBudgetPresets.length > 1
                            ? () => setDraftBudgetPresets((prev) => prev.filter((x) => x !== val))
                            : undefined
                        }
                        sx={{ bgcolor: 'var(--color-black-200)', border: '1px solid var(--color-black-400)' }}
                      />
                    ))}
                  </Stack>
                  <Stack direction="row" spacing={1} alignItems="center" sx={{ maxWidth: 380 }}>
                    <Field
                      size="small"
                      prefix="Rp"
                      placeholder="Contoh: 12.000.000"
                      value={newBudgetPresetVal}
                      onChange={(e) => setNewBudgetPresetVal(formatNumericInput(e.target.value))}
                      inputProps={{ inputMode: 'numeric' }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          addPresetValue(newBudgetPresetVal, setDraftBudgetPresets, () => setNewBudgetPresetVal(''));
                        }
                      }}
                    />
                    <Button
                      size="small"
                      variant="outlined"
                      onClick={() => addPresetValue(newBudgetPresetVal, setDraftBudgetPresets, () => setNewBudgetPresetVal(''))}
                    >
                      Tambah
                    </Button>
                  </Stack>
                </Box>
              </Stack>
            </FormSection>
          </>
        )}
      </FormStack>

      {/* ==================== MODAL TAMBAH / EDIT JENIS TRANSAKSI ==================== */}
      <LippoDialog
        open={typeModalOpen}
        onClose={() => !savingType && setTypeModalOpen(false)}
        title={editingType ? `Edit Jenis: ${editingType.name}` : 'Tambah Jenis Transaksi Baru'}
        description="Atur perilaku perhitungan untuk jenis ini (mis. Financial Goals, Investasi, Bills, atau Pemasukan Sampingan)."
        actions={
          <Stack direction="row" spacing={1}>
            <Button size="small" variant="outlined" disabled={savingType} onClick={() => setTypeModalOpen(false)}>
              Batal
            </Button>
            <Button
              size="small"
              variant="contained"
              color="secondary"
              disabled={savingType}
              startIcon={savingType ? <CircularProgress size={14} color="inherit" /> : undefined}
              onClick={handleSaveType}
            >
              {savingType ? 'Menyimpan...' : 'Simpan Jenis'}
            </Button>
          </Stack>
        }
      >
        <Stack spacing={2}>
          {typeError && <LippoAlert severity="error" description={typeError} />}

          <FormRow cols={2}>
            <Field
              label="Nama Jenis"
              required
              placeholder="Contoh: Financial Goals"
              value={tName}
              onChange={(e) => setTName(e.target.value)}
            />
            <Field
              type="select"
              label="Arah Dana Dompet"
              value={tDirection}
              onChange={(e) => {
                const nextDir = e.target.value as TransactionTypeDirection;
                setTDirection(nextDir);
                if (nextDir === 'in') {
                  setTIncludeDaily(false);
                  setTIsSaving(false);
                }
              }}
              options={[
                { value: 'out', label: 'Uang Keluar (− Saldo Dompet)' },
                { value: 'in', label: 'Uang Masuk (+ Saldo Dompet)' }
              ]}
            />
          </FormRow>

          {tDirection === 'out' && (
            <Box
              sx={{
                p: 1.5,
                borderRadius: '8px',
                bgcolor: 'var(--color-black-200)',
                border: '1px solid var(--color-black-400)',
                display: 'flex',
                flexDirection: 'column',
                gap: 0.75
              }}
            >
              <FormControlLabel
                control={
                  <Checkbox
                    size="small"
                    checked={tIncludeDaily}
                    onChange={(e) => {
                      setTIncludeDaily(e.target.checked);
                      if (e.target.checked) setTIsSaving(false);
                    }}
                  />
                }
                label={
                  <Box>
                    <Typography sx={{ fontSize: '0.84rem', fontWeight: 600, color: 'var(--color-text-primary)' }}>
                      Masuk Pengeluaran Operasional & Rata-rata / Hari
                    </Typography>
                    <Typography sx={{ fontSize: '0.73rem', color: 'var(--color-text-secondary)' }}>
                      Aktifkan hanya untuk belanja harian (makan, jajan, transport). Matikan untuk Bills & Savings agar rata-rata harian tetap akurat.
                    </Typography>
                  </Box>
                }
              />

              <FormControlLabel
                control={
                  <Checkbox
                    size="small"
                    checked={tIsSaving}
                    onChange={(e) => {
                      setTIsSaving(e.target.checked);
                      if (e.target.checked) setTIncludeDaily(false);
                    }}
                  />
                }
                label={
                  <Box>
                    <Typography sx={{ fontSize: '0.84rem', fontWeight: 600, color: 'var(--color-text-primary)' }}>
                      Hitung sebagai Savings / Investasi / Financial Goals
                    </Typography>
                    <Typography sx={{ fontSize: '0.73rem', color: 'var(--color-text-secondary)' }}>
                      Dianggap alokasi tabungan/aset (tidak dihitung sebagai pengeluaran konsumsi dan menaikkan Saving Rate).
                    </Typography>
                  </Box>
                }
              />
            </Box>
          )}

          <ColorPickerField label="Warna Identitas" value={tColor} onChange={setTColor} />
        </Stack>
      </LippoDialog>

      {/* ==================== MODAL TAMBAH / EDIT KATEGORI & SUB-KATEGORI ==================== */}
      <LippoDialog
        open={catModalOpen}
        onClose={() => !savingCat && setCatModalOpen(false)}
        title={editingCat ? `Edit Kategori: ${editingCat.name}` : 'Tambah Kategori Baru'}
        description="Ubah nama kategori, pindah jenis, atau klik ikon pensil pada sub-kategori untuk mengganti namanya — semua transaksi & jadwal rutin lama ikut tersinkron otomatis."
        actions={
          <Stack direction="row" spacing={1}>
            <Button size="small" variant="outlined" disabled={savingCat} onClick={() => setCatModalOpen(false)}>
              Batal
            </Button>
            <Button
              size="small"
              variant="contained"
              color="secondary"
              disabled={savingCat}
              startIcon={savingCat ? <CircularProgress size={14} color="inherit" /> : undefined}
              onClick={handleSaveCategory}
            >
              {savingCat ? 'Menyimpan...' : 'Simpan Kategori'}
            </Button>
          </Stack>
        }
      >
        <Stack spacing={2}>
          {catError && <LippoAlert severity="error" description={catError} />}

          <FormRow cols={2}>
            <Field
              type="select"
              label="Jenis Transaksi"
              value={catType}
              onChange={(e) => setCatType(e.target.value)}
              options={allTypesList
                .filter((t) => t.active !== false || t.key === catType)
                .map((t) => ({ value: t.key, label: t.name }))}
            />
            <Field
              label="Nama Kategori"
              required
              placeholder="Contoh: Financial Goals / Makan"
              value={catName}
              onChange={(e) => setCatName(e.target.value)}
            />
          </FormRow>

          <Box>
            <Typography sx={{ fontSize: '0.8125rem', fontWeight: 600, color: 'var(--color-text-primary)', mb: 0.75 }}>
              Sub-Kategori (opsional — bisa tambah, edit nama, urutkan, atau hapus)
            </Typography>
            <Stack direction="row" spacing={1} alignItems="center">
              <Box sx={{ flex: 1 }}>
                <Field
                  size="small"
                  placeholder="Ketik sub-kategori baru lalu tekan Enter / Tambah"
                  value={newSubInput}
                  onChange={(e) => setNewSubInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddSubChip();
                    }
                  }}
                />
              </Box>
              <Button size="small" variant="outlined" onClick={handleAddSubChip}>
                Tambah
              </Button>
            </Stack>

            {subList.length > 0 && (
              <Stack spacing={0.75} sx={{ mt: 1.25 }}>
                {subList.map((sub, idx) => (
                  <Box
                    key={`${sub}-${idx}`}
                    sx={{
                      px: 1.25,
                      py: 0.75,
                      borderRadius: '8px',
                      bgcolor: 'var(--color-black-200)',
                      border: '1px solid var(--color-black-400)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 1
                    }}
                  >
                    {editingSubIdx === idx ? (
                      <Stack direction="row" spacing={0.75} alignItems="center" sx={{ flex: 1 }}>
                        <Box sx={{ flex: 1 }}>
                          <Field
                            size="small"
                            value={editingSubDraft}
                            onChange={(e) => setEditingSubDraft(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault();
                                handleConfirmEditSub(idx);
                              } else if (e.key === 'Escape') {
                                setEditingSubIdx(null);
                              }
                            }}
                          />
                        </Box>
                        <IconButton size="small" color="secondary" onClick={() => handleConfirmEditSub(idx)} aria-label="Simpan sub-kategori">
                          <IconCheck size={15} />
                        </IconButton>
                        <IconButton size="small" onClick={() => setEditingSubIdx(null)} aria-label="Batal edit sub-kategori">
                          <IconClose size={15} />
                        </IconButton>
                      </Stack>
                    ) : (
                      <>
                        <Typography sx={{ fontSize: '0.82rem', fontWeight: 500, color: 'var(--color-text-primary)', minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis' }}>
                          {sub}
                        </Typography>
                        <Stack direction="row" spacing={0.25} sx={{ flexShrink: 0 }}>
                          <IconButton size="small" disabled={idx === 0} onClick={() => handleMoveSub(idx, -1)} aria-label="Naikkan sub-kategori">
                            <IconUp size={13} />
                          </IconButton>
                          <IconButton size="small" disabled={idx === subList.length - 1} onClick={() => handleMoveSub(idx, 1)} aria-label="Turunkan sub-kategori">
                            <IconDown size={13} />
                          </IconButton>
                          <IconButton size="small" onClick={() => handleStartEditSub(idx)} aria-label={`Edit ${sub}`}>
                            <IconPencil size={14} />
                          </IconButton>
                          <IconButton
                            size="small"
                            sx={{ color: 'var(--color-status-error-text)' }}
                            onClick={() => handleRemoveSubChip(sub)}
                            aria-label={`Hapus ${sub}`}
                          >
                            <IconTrash size={14} />
                          </IconButton>
                        </Stack>
                      </>
                    )}
                  </Box>
                ))}
              </Stack>
            )}
          </Box>

          <ColorPickerField label="Warna Kategori" value={catColor} onChange={setCatColor} />
        </Stack>
      </LippoDialog>

      {/* ==================== MODAL TAMBAH / EDIT DOMPET ==================== */}
      <LippoDialog
        open={walletModalOpen}
        onClose={() => !savingWallet && setWalletModalOpen(false)}
        title={editingWallet ? `Edit Dompet: ${editingWallet.name}` : 'Tambah Dompet / Sumber Dana'}
        description="Nama dompet yang diubah otomatis menyelaraskan seluruh transaksi, tagihan rutin, tabungan, dan cicilan lama."
        actions={
          <Stack direction="row" spacing={1}>
            <Button size="small" variant="outlined" disabled={savingWallet} onClick={() => setWalletModalOpen(false)}>
              Batal
            </Button>
            <Button
              size="small"
              variant="contained"
              color="secondary"
              disabled={savingWallet}
              startIcon={savingWallet ? <CircularProgress size={14} color="inherit" /> : undefined}
              onClick={handleSaveWallet}
            >
              {savingWallet ? 'Menyimpan...' : 'Simpan Dompet'}
            </Button>
          </Stack>
        }
      >
        <Stack spacing={2}>
          {walletError && <LippoAlert severity="error" description={walletError} />}

          <Field
            label="Nama Dompet / Rekening"
            required
            placeholder="Contoh: Bank BCA Rifqi / Gopay"
            value={wName}
            onChange={(e) => setWName(e.target.value)}
          />

          <FormRow cols={2}>
            <Field
              type="select"
              label="Tipe Dompet"
              value={wType}
              onChange={(e) => setWType(e.target.value as WalletType)}
              options={walletTypeOptions}
            />
            <Field
              label="Saldo Awal"
              prefix="Rp"
              placeholder="0"
              value={wInitBalance}
              onChange={(e) => setWInitBalance(formatNumericInput(e.target.value))}
              inputProps={{ inputMode: 'numeric' }}
            />
          </FormRow>

          <ColorPickerField label="Warna Dompet" value={wColor} onChange={setWColor} />
        </Stack>
      </LippoDialog>

      {/* ==================== MODAL TAMBAH / EDIT MASTER ITEM UMUM ==================== */}
      <LippoDialog
        open={itemModalOpen}
        onClose={() => !savingItem && setItemModalOpen(false)}
        title={
          editingItem
            ? `Edit ${GROUP_META[itemGroup].itemLabel}: ${editingItem.name}`
            : `Tambah ${GROUP_META[itemGroup].itemLabel}`
        }
        description={
          itemGroup === 'saving_category'
            ? 'Mengubah nama kategori saving otomatis memperbarui kantong tabungan yang memakainya.'
            : itemGroup === 'debt_category'
              ? 'Mengubah nama kategori hutang/piutang otomatis memperbarui catatan yang memakainya.'
              : itemGroup === 'tag'
                ? 'Mengubah nama #Tag otomatis memperbarui seluruh transaksi & tagihan rutin yang memakai tag ini.'
                : 'Item baru langsung aktif dan dapat dipilih di seluruh sistem.'
        }
        actions={
          <Stack direction="row" spacing={1}>
            <Button size="small" variant="outlined" disabled={savingItem} onClick={() => setItemModalOpen(false)}>
              Batal
            </Button>
            <Button
              size="small"
              variant="contained"
              color="secondary"
              disabled={savingItem}
              startIcon={savingItem ? <CircularProgress size={14} color="inherit" /> : undefined}
              onClick={handleSaveItem}
            >
              {savingItem ? 'Menyimpan...' : 'Simpan'}
            </Button>
          </Stack>
        }
      >
        <Stack spacing={2}>
          {itemError && <LippoAlert severity="error" description={itemError} />}

          <Field
            label={`Nama ${GROUP_META[itemGroup].itemLabel}`}
            required
            prefix={itemGroup === 'tag' ? '#' : undefined}
            placeholder={GROUP_META[itemGroup].placeholder}
            value={mName}
            onChange={(e) => setMName(itemGroup === 'tag' ? e.target.value.replace(/^#+/, '') : e.target.value)}
          />

          {itemGroup === 'role_preset' ? (
            <Box>
              <Typography sx={{ fontSize: '0.8125rem', fontWeight: 600, color: 'var(--color-text-primary)', mb: 0.75 }}>
                Warna Badge Role
              </Typography>
              <Stack direction="row" flexWrap="wrap" gap={0.75}>
                {BADGE_OPTIONS.map((opt) => (
                  <Box
                    key={opt}
                    component="button"
                    type="button"
                    onClick={() => setMStatusType(opt)}
                    sx={{
                      p: '4px 6px',
                      borderRadius: '8px',
                      border: `1.5px solid ${mStatusType === opt ? 'var(--color-mahogany-700)' : 'transparent'}`,
                      bgcolor: mStatusType === opt ? 'var(--color-mahogany-200)' : 'transparent',
                      cursor: 'pointer'
                    }}
                  >
                    <StatusPill label={STATUS_STYLE_MAP[opt].label} type={opt} size="small" />
                  </Box>
                ))}
              </Stack>
            </Box>
          ) : (
            <ColorPickerField label="Warna Identitas" value={mColor} onChange={setMColor} />
          )}
        </Stack>
      </LippoDialog>

      {/* ==================== DIALOG HAPUS / ARSIP ==================== */}
      <LippoAlertDialog
        open={Boolean(deleteTypeTarget)}
        onClose={() => !deleting && setDeleteTypeTarget(null)}
        onCancel={() => !deleting && setDeleteTypeTarget(null)}
        onConfirm={confirmDeleteType}
        severity="error"
        destructive
        title="Hapus / Arsipkan Jenis?"
        description={
          deleteTypeTarget
            ? `Jenis "${deleteTypeTarget.name}" akan dihapus permanen bila belum terpakai, atau diarsipkan agar data transaksi & kategori lama tetap aman.`
            : ''
        }
        confirmLabel={deleting ? 'Memproses...' : 'Ya, Lanjutkan'}
        cancelLabel="Batal"
        loading={deleting}
      />

      <LippoAlertDialog
        open={Boolean(deleteCatTarget)}
        onClose={() => !deleting && setDeleteCatTarget(null)}
        onCancel={() => !deleting && setDeleteCatTarget(null)}
        onConfirm={confirmDeleteCategory}
        severity="error"
        destructive
        title="Hapus / Arsipkan Kategori?"
        description={
          deleteCatTarget
            ? `Kategori "${deleteCatTarget.name}" akan dihapus permanen bila belum pernah dipakai, atau diarsipkan agar transaksi lama tetap utuh.`
            : ''
        }
        confirmLabel={deleting ? 'Memproses...' : 'Ya, Lanjutkan'}
        cancelLabel="Batal"
        loading={deleting}
      />

      <LippoAlertDialog
        open={Boolean(deleteWalletTarget)}
        onClose={() => !deleting && setDeleteWalletTarget(null)}
        onCancel={() => !deleting && setDeleteWalletTarget(null)}
        onConfirm={confirmDeleteWallet}
        severity="error"
        destructive
        title="Hapus / Arsipkan Dompet?"
        description={
          deleteWalletTarget
            ? `Dompet "${deleteWalletTarget.name}" akan dihapus permanen bila belum dipakai, atau diarsipkan agar riwayat transaksi tetap aman.`
            : ''
        }
        confirmLabel={deleting ? 'Memproses...' : 'Ya, Lanjutkan'}
        cancelLabel="Batal"
        loading={deleting}
      />

      <LippoAlertDialog
        open={Boolean(deleteItemTarget)}
        onClose={() => !deleting && setDeleteItemTarget(null)}
        onCancel={() => !deleting && setDeleteItemTarget(null)}
        onConfirm={confirmDeleteItem}
        severity="error"
        destructive
        title="Hapus / Arsipkan Master Item?"
        description={
          deleteItemTarget
            ? `"${deleteItemTarget.name}" akan dihapus permanen bila belum terpakai, atau diarsipkan agar data lama tetap utuh.`
            : ''
        }
        confirmLabel={deleting ? 'Memproses...' : 'Ya, Lanjutkan'}
        cancelLabel="Batal"
        loading={deleting}
      />
    </>
  );
}
