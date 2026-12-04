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
  ArrowDownLeft as IconIncome,
  ArrowRight as IconArrowRight,
  ArrowUpRight as IconExpense,
  Folders as IconFolders,
  PencilSimple as IconPencil,
  Plus as IconPlus,
  Tag as IconTag,
  Trash as IconTrash,
  Wallet as IconWallet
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

import { useTracker } from 'contexts/TrackerContext';
import {
  CAT_COLORS,
  CategoryItem,
  CategoryType,
  TransactionTypeDirection,
  TransactionTypeItem,
  WALLET_TYPES,
  WalletItem,
  WalletType,
  formatNumericInput,
  formatRupiah,
  parseNumericInput
} from 'lib/constants';

type MasterTab = 'types' | 'categories' | 'wallets';

export default function MasterDataPage() {
  const {
    currentUser,
    transactionTypes,
    activeTransactionTypes,
    categories,
    wallets,
    walletBalances,
    fetchDashboard,
    notify
  } = useTracker();

  const [activeTab, setActiveTab] = useState<MasterTab>('categories');
  const [selectedCatTypeKey, setSelectedCatTypeKey] = useState<string>('expense');

  // Pastikan selectedCatTypeKey valid saat daftar transactionTypes berubah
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

  // Dialog Konfirmasi Hapus / Arsip
  const [deleteTypeTarget, setDeleteTypeTarget] = useState<TransactionTypeItem | null>(null);
  const [deleteCatTarget, setDeleteCatTarget] = useState<CategoryItem | null>(null);
  const [deleteWalletTarget, setDeleteWalletTarget] = useState<WalletItem | null>(null);
  const [deleting, setDeleting] = useState(false);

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

  // ==================== HANDLERS KATEGORI ==================== //
  function openCreateCategory(typeKey: CategoryType) {
    const tObj = activeTransactionTypes.find((t) => t.key === typeKey);
    setEditingCat(null);
    setCatType(typeKey);
    setCatName('');
    setCatColor(tObj?.color || CAT_COLORS[0]);
    setSubList([]);
    setNewSubInput('');
    setCatError('');
    setCatModalOpen(true);
  }

  function openEditCategory(cat: CategoryItem) {
    setEditingCat(cat);
    setCatType(cat.type);
    setCatName(cat.name);
    setCatColor(cat.color || CAT_COLORS[0]);
    setSubList([...(cat.subCategories || [])]);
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
            subCategories: finalSubs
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
    setWType('bank');
    setWInitBalance('');
    setWColor(CAT_COLORS[1]);
    setWalletError('');
    setWalletModalOpen(true);
  }

  function openEditWallet(w: WalletItem) {
    setEditingWallet(w);
    setWName(w.name);
    setWType(w.type || 'other');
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

  if (!currentUser?.isAdmin) {
    return (
      <>
        <PageHeader title="Master Data" description="Khusus Admin ParadisaLand" />
        <LippoAlert
          severity="error"
          title="Akses Khusus Admin"
          description="Pengelolaan Jenis Transaksi, Kategori, Sub-Kategori, dan Dompet hanya dapat dilakukan oleh Admin."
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

  return (
    <>
      <PageHeader
        title="Master Data"
        description="Kelola Jenis Transaksi, Kategori, Sub-Kategori, dan Dompet secara fleksibel sesuai kebutuhan keluarga"
        actions={
          activeTab === 'types' ? (
            <Button
              size="small"
              variant="contained"
              color="secondary"
              startIcon={<IconPlus size={15} />}
              onClick={openCreateType}
            >
              Tambah Jenis
            </Button>
          ) : activeTab === 'wallets' ? (
            <Button
              size="small"
              variant="contained"
              color="secondary"
              startIcon={<IconPlus size={15} />}
              onClick={openCreateWallet}
            >
              Tambah Dompet
            </Button>
          ) : (
            <Button
              size="small"
              variant="contained"
              color="secondary"
              startIcon={<IconPlus size={15} />}
              onClick={() => openCreateCategory(selectedCatTypeKey)}
            >
              Tambah Kategori
            </Button>
          )
        }
      />

      <FormStack>
        <Box sx={{ borderBottom: '1px solid var(--color-black-400)' }}>
          <LippoTabs
            id="master-data-tabs"
            level="page"
            ariaLabel="Tab master data"
            value={activeTab}
            onChange={(val) => setActiveTab(val as MasterTab)}
            items={[
              { value: 'types', label: 'Jenis', icon: <IconTag size={15} /> },
              { value: 'categories', label: 'Kategori', icon: <IconFolders size={15} /> },
              { value: 'wallets', label: 'Dompet', icon: <IconWallet size={15} /> }
            ]}
          />
        </Box>

        {/* ==================== TAB 1: MASTER JENIS TRANSAKSI ==================== */}
        {activeTab === 'types' && (
          <FormSection
            title="Master Jenis Transaksi"
            subtitle="Pisahkan Pengeluaran Harian, Bills / Tagihan Bulanan, Savings / Invest, Pemasukan, atau tambah jenis custom sendiri (mis. Financial Goals, Usaha)."
          >
            <Box
              sx={{
                display: 'grid',
                gap: 1.5,
                gridTemplateColumns: { xs: '1fr', md: 'repeat(2, minmax(0, 1fr))' }
              }}
            >
              {allTypesList.map((t) => {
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
                        <Box
                          sx={{
                            width: 14,
                            height: 14,
                            borderRadius: '50%',
                            bgcolor: t.color,
                            flexShrink: 0
                          }}
                        />
                        <Box sx={{ minWidth: 0 }}>
                          <Typography
                            noWrap
                            sx={{ fontSize: '0.95rem', fontWeight: 700, color: 'var(--color-text-primary)' }}
                          >
                            {t.name}
                          </Typography>
                          <Typography sx={{ fontSize: '0.75rem', color: 'var(--color-text-secondary)' }}>
                            {linkedCats} kategori aktif
                          </Typography>
                        </Box>
                      </Stack>

                      <Stack direction="row" spacing={0.5} sx={{ flexShrink: 0 }}>
                        {isArchived ? (
                          <Button
                            size="small"
                            variant="outlined"
                            startIcon={<IconRestore size={14} />}
                            onClick={() => handleRestoreType(t)}
                          >
                            Aktifkan
                          </Button>
                        ) : (
                          <>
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
            subtitle="Pilih jenis di bawah untuk melihat atau menambah kategori & sub-kategori. Mengubah nama atau memindah jenis kategori otomatis menyelaraskan transaksi lama."
          >
            {/* Selector Jenis Transaksi */}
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
                {displayedCategories.map((cat) => {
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
                          <Typography
                            noWrap
                            sx={{ fontSize: '0.9375rem', fontWeight: 700, color: 'var(--color-text-primary)' }}
                          >
                            {cat.name}
                          </Typography>
                          {isArchived && <StatusPill label="Diarsipkan" type="neutral" />}
                        </Stack>

                        <Stack direction="row" spacing={0.5} sx={{ flexShrink: 0 }}>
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

        {/* ==================== TAB 3: MASTER DOMPET ==================== */}
        {activeTab === 'wallets' && (
          <FormSection
            title="Master Dompet / Sumber Dana"
            subtitle="Kelola rekening bank, tunai, e-wallet, atau kartu kredit keluarga beserta saldo awalnya."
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
                {wallets.map((w) => {
                  const isArchived = w.active === false;
                  const bal = balanceByWallet[w.name];
                  const typeLabel = WALLET_TYPES.find((wt) => wt.value === w.type)?.label || 'Lainnya';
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
                            <Typography
                              noWrap
                              sx={{ fontSize: '0.9375rem', fontWeight: 700, color: 'var(--color-text-primary)' }}
                            >
                              {w.name}
                            </Typography>
                            <Typography sx={{ fontSize: '0.75rem', color: 'var(--color-text-secondary)' }}>
                              {typeLabel} • Saldo Awal: {formatRupiah(w.initialBalance)}
                            </Typography>
                          </Box>
                        </Stack>

                        <Stack direction="row" spacing={0.5} sx={{ flexShrink: 0 }}>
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
                      Aktifkan hanya untuk belanja harian (makan, jajan, transport). Matikan untuk Bills & Savings agar
                      rata-rata harian tetap akurat.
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

          <Box>
            <Typography sx={{ fontSize: '0.8125rem', fontWeight: 600, color: 'var(--color-text-primary)', mb: 1 }}>
              Warna Identitas
            </Typography>
            <Stack direction="row" flexWrap="wrap" gap={1}>
              {CAT_COLORS.map((hex) => (
                <Box
                  key={hex}
                  component="button"
                  type="button"
                  onClick={() => setTColor(hex)}
                  aria-label={`Pilih warna ${hex}`}
                  sx={{
                    width: 28,
                    height: 28,
                    borderRadius: '50%',
                    bgcolor: hex,
                    cursor: 'pointer',
                    border: tColor === hex ? '3px solid var(--color-text-primary)' : '2px solid transparent'
                  }}
                />
              ))}
            </Stack>
          </Box>
        </Stack>
      </LippoDialog>

      {/* ==================== MODAL TAMBAH / EDIT KATEGORI ==================== */}
      <LippoDialog
        open={catModalOpen}
        onClose={() => !savingCat && setCatModalOpen(false)}
        title={editingCat ? `Edit Kategori: ${editingCat.name}` : 'Tambah Kategori Baru'}
        description="Anda dapat memindahkan kategori ke jenis lain (mis. ke Bills atau Savings) dan transaksi lama ikut tersinkron otomatis."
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
              Sub-Kategori (opsional)
            </Typography>
            <Stack direction="row" spacing={1} alignItems="center">
              <Box sx={{ flex: 1 }}>
                <Field
                  size="small"
                  placeholder="Ketik sub-kategori lalu tekan Enter atau Tambah"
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
              <Stack direction="row" flexWrap="wrap" gap={0.75} sx={{ mt: 1.25 }}>
                {subList.map((sub) => (
                  <Chip
                    key={sub}
                    size="small"
                    label={sub}
                    onDelete={() => handleRemoveSubChip(sub)}
                    sx={{
                      bgcolor: 'var(--color-black-200)',
                      border: '1px solid var(--color-black-400)',
                      color: 'var(--color-text-primary)'
                    }}
                  />
                ))}
              </Stack>
            )}
          </Box>

          <Box>
            <Typography sx={{ fontSize: '0.8125rem', fontWeight: 600, color: 'var(--color-text-primary)', mb: 1 }}>
              Warna Kategori
            </Typography>
            <Stack direction="row" flexWrap="wrap" gap={1}>
              {CAT_COLORS.map((hex) => (
                <Box
                  key={hex}
                  component="button"
                  type="button"
                  onClick={() => setCatColor(hex)}
                  aria-label={`Pilih warna ${hex}`}
                  sx={{
                    width: 28,
                    height: 28,
                    borderRadius: '50%',
                    bgcolor: hex,
                    cursor: 'pointer',
                    border: catColor === hex ? '3px solid var(--color-text-primary)' : '2px solid transparent'
                  }}
                />
              ))}
            </Stack>
          </Box>
        </Stack>
      </LippoDialog>

      {/* ==================== MODAL TAMBAH / EDIT DOMPET ==================== */}
      <LippoDialog
        open={walletModalOpen}
        onClose={() => !savingWallet && setWalletModalOpen(false)}
        title={editingWallet ? `Edit Dompet: ${editingWallet.name}` : 'Tambah Dompet / Sumber Dana'}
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
              options={WALLET_TYPES}
            />
            <Field
              label="Saldo Awal"
              prefix="Rp"
              placeholder="0"
              value={wInitBalance}
              onChange={(e) => setWInitBalance(formatNumericInput(e.target.value))}
            />
          </FormRow>

          <Box>
            <Typography sx={{ fontSize: '0.8125rem', fontWeight: 600, color: 'var(--color-text-primary)', mb: 1 }}>
              Warna Dompet
            </Typography>
            <Stack direction="row" flexWrap="wrap" gap={1}>
              {CAT_COLORS.map((hex) => (
                <Box
                  key={hex}
                  component="button"
                  type="button"
                  onClick={() => setWColor(hex)}
                  aria-label={`Pilih warna ${hex}`}
                  sx={{
                    width: 28,
                    height: 28,
                    borderRadius: '50%',
                    bgcolor: hex,
                    cursor: 'pointer',
                    border: wColor === hex ? '3px solid var(--color-text-primary)' : '2px solid transparent'
                  }}
                />
              ))}
            </Stack>
          </Box>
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
    </>
  );
}
