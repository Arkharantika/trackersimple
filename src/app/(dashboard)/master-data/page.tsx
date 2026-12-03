'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import CircularProgress from '@mui/material/CircularProgress';
import IconButton from '@mui/material/IconButton';
import Stack from '@mui/material/Stack';
import Tooltip from '@mui/material/Tooltip';
import Typography from '@mui/material/Typography';
import {
  ArrowCounterClockwise as IconRestore,
  ArrowDownLeft as IconIncome,
  ArrowUpRight as IconExpense,
  Folders as IconFolders,
  PencilSimple as IconPencil,
  Plus as IconPlus,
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
  WALLET_TYPES,
  WalletItem,
  WalletType,
  formatNumericInput,
  formatRupiah,
  parseNumericInput
} from 'lib/constants';

type MasterTab = 'expense' | 'income' | 'wallets';

export default function MasterDataPage() {
  const { currentUser, categories, wallets, walletBalances, fetchDashboard, notify } = useTracker();
  const [activeTab, setActiveTab] = useState<MasterTab>('expense');

  // Modal Kategori & Sub-Kategori
  const [catModalOpen, setCatModalOpen] = useState(false);
  const [editingCat, setEditingCat] = useState<CategoryItem | null>(null);
  const [catType, setCatType] = useState<CategoryType>('expense');
  const [catName, setCatName] = useState('');
  const [catColor, setCatColor] = useState(CAT_COLORS[0]);
  const [subList, setSubList] = useState<string[]>([]);
  const [newSubInput, setNewSubInput] = useState('');
  const [savingCat, setSavingCat] = useState(false);
  const [catError, setCatError] = useState('');

  // Modal Dompet
  const [walletModalOpen, setWalletModalOpen] = useState(false);
  const [editingWallet, setEditingWallet] = useState<WalletItem | null>(null);
  const [wName, setWName] = useState('');
  const [wType, setWType] = useState<WalletType>('bank');
  const [wInitBalance, setWInitBalance] = useState('');
  const [wColor, setWColor] = useState(CAT_COLORS[1]);
  const [savingWallet, setSavingWallet] = useState(false);
  const [walletError, setWalletError] = useState('');

  // Dialog Konfirmasi Hapus / Arsip
  const [deleteCatTarget, setDeleteCatTarget] = useState<CategoryItem | null>(null);
  const [deleteWalletTarget, setDeleteWalletTarget] = useState<WalletItem | null>(null);
  const [deleting, setDeleting] = useState(false);

  const expenseCategories = useMemo(
    () => categories.filter((c) => c.type === 'expense'),
    [categories]
  );
  const incomeCategories = useMemo(
    () => categories.filter((c) => c.type === 'income'),
    [categories]
  );
  const balanceByWallet = useMemo(
    () => Object.fromEntries(walletBalances.map((wb) => [wb.wallet, wb])),
    [walletBalances]
  );

  // ==================== HANDLERS KATEGORI ==================== //
  function openCreateCategory(type: CategoryType) {
    setEditingCat(null);
    setCatType(type);
    setCatName('');
    setCatColor(type === 'income' ? CAT_COLORS[2] : CAT_COLORS[0]);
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

    // Ikut masukkan teks sub-kategori yang masih diketik di input jika ada
    let finalSubs = [...subList];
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
            name: cleanName,
            color: catColor,
            subCategories: finalSubs
          })
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Gagal memperbarui kategori.');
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
          description="Pengelolaan Kategori, Sub-Kategori, dan Dompet hanya dapat dilakukan oleh Admin."
          action={
            <Button component={Link} href="/" size="small" variant="outlined" color="secondary">
              Kembali ke Ringkasan
            </Button>
          }
        />
      </>
    );
  }

  const displayedCategories = activeTab === 'income' ? incomeCategories : expenseCategories;

  return (
    <>
      <PageHeader
        title="Master Data"
        description="Kelola daftar Kategori, Sub-Kategori, serta Dompet / Sumber Dana secara fleksibel"
        actions={
          activeTab === 'wallets' ? (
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
              onClick={() => openCreateCategory(activeTab === 'income' ? 'income' : 'expense')}
            >
              Tambah Kategori {activeTab === 'income' ? 'Pemasukan' : 'Pengeluaran'}
            </Button>
          )
        }
      />

      <FormStack>
        <Box sx={{ borderBottom: '1px solid var(--color-black-400)', overflowX: 'auto' }}>
          <LippoTabs
            ariaLabel="Tab Master Data"
            level="page"
            value={activeTab}
            onChange={(val) => setActiveTab(val as MasterTab)}
            sx={{ '& .MuiTabs-flexContainer': { flexWrap: { xs: 'nowrap', sm: 'wrap' } } }}
            items={[
              {
                value: 'expense',
                label: 'Pengeluaran',
                icon: <IconExpense size={15} />,
                count: expenseCategories.filter((c) => c.active).length
              },
              {
                value: 'income',
                label: 'Pemasukan',
                icon: <IconIncome size={15} />,
                count: incomeCategories.filter((c) => c.active).length
              },
              {
                value: 'wallets',
                label: 'Dompet',
                icon: <IconWallet size={15} />,
                count: wallets.filter((w) => w.active).length
              }
            ]}
          />
        </Box>

        {/* TAB KATEGORI & SUB-KATEGORI */}
        {activeTab !== 'wallets' && (
          <FormSection
            title={activeTab === 'income' ? 'Master Kategori Pemasukan' : 'Master Kategori Pengeluaran'}
            subtitle="Ubah nama kategori akan otomatis menyelaraskan transaksi lama. Kategori yang pernah dipakai akan diarsipkan saat dihapus agar histori aman."
          >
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
                title="Belum ada kategori"
                description="Tambahkan kategori baru beserta sub-kategorinya."
              />
            ) : (
              <Box
                sx={{
                  display: 'grid',
                  gap: 2,
                  gridTemplateColumns: { xs: '1fr', md: 'repeat(2, minmax(0, 1fr))' }
                }}
              >
                {displayedCategories.map((cat) => (
                  <Box
                    key={cat.id}
                    sx={{
                      p: 2,
                      borderRadius: '10px',
                      border: '1px solid var(--color-black-400)',
                      bgcolor: cat.active ? 'var(--color-background-primary)' : 'var(--color-black-200)',
                      opacity: cat.active ? 1 : 0.72,
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 1.25
                    }}
                  >
                    <Stack direction="row" justifyContent="space-between" alignItems="center" gap={1}>
                      <Stack direction="row" spacing={1.25} alignItems="center" sx={{ minWidth: 0 }}>
                        <Box
                          sx={{
                            width: 14,
                            height: 14,
                            borderRadius: '50%',
                            bgcolor: cat.color || CAT_COLORS[0],
                            flexShrink: 0
                          }}
                        />
                        <Typography noWrap sx={{ fontSize: '0.9375rem', fontWeight: 600, color: 'var(--color-text-primary)' }}>
                          {cat.name}
                        </Typography>
                        {!cat.active && <StatusPill label="Diarsipkan" type="neutral" size="small" />}
                      </Stack>

                      <Stack direction="row" spacing={0.5} sx={{ flexShrink: 0 }}>
                        <Tooltip title="Edit kategori & sub-kategori">
                          <IconButton
                            size="small"
                            onClick={() => openEditCategory(cat)}
                            sx={{
                              borderRadius: '6px',
                              color: 'var(--color-text-secondary)',
                              '&:hover': { bgcolor: 'var(--color-mahogany-200)', color: 'var(--color-mahogany-700)' }
                            }}
                          >
                            <IconPencil size={15} />
                          </IconButton>
                        </Tooltip>
                        {cat.active ? (
                          <Tooltip title="Hapus / Arsipkan kategori">
                            <IconButton
                              size="small"
                              onClick={() => setDeleteCatTarget(cat)}
                              sx={{
                                borderRadius: '6px',
                                color: 'var(--color-accent-coral-solid)',
                                '&:hover': { bgcolor: 'var(--color-accent-coral-background-fill)' }
                              }}
                            >
                              <IconTrash size={15} />
                            </IconButton>
                          </Tooltip>
                        ) : (
                          <Tooltip title="Aktifkan kembali">
                            <IconButton
                              size="small"
                              onClick={() => handleRestoreCategory(cat)}
                              sx={{
                                borderRadius: '6px',
                                color: 'var(--color-status-success-text)',
                                '&:hover': { bgcolor: 'var(--color-accent-green-background-fill)' }
                              }}
                            >
                              <IconRestore size={15} />
                            </IconButton>
                          </Tooltip>
                        )}
                      </Stack>
                    </Stack>

                    {/* Daftar Sub-Kategori */}
                    <Box>
                      <Typography sx={{ fontSize: '0.75rem', color: 'var(--color-text-secondary)', mb: 0.75 }}>
                        Sub-Kategori ({cat.subCategories.length})
                      </Typography>
                      {cat.subCategories.length === 0 ? (
                        <Typography sx={{ fontSize: '0.75rem', color: 'var(--color-black-700)', fontStyle: 'italic' }}>
                          Belum ada sub-kategori — klik ikon pensil untuk menambahkan.
                        </Typography>
                      ) : (
                        <Stack direction="row" flexWrap="wrap" gap={0.75}>
                          {cat.subCategories.map((sub) => (
                            <Chip
                              key={sub}
                              size="small"
                              label={sub}
                              sx={{
                                bgcolor: 'var(--color-black-300)',
                                color: 'var(--color-text-primary)',
                                fontSize: '0.75rem',
                                fontWeight: 500
                              }}
                            />
                          ))}
                        </Stack>
                      )}
                    </Box>
                  </Box>
                ))}
              </Box>
            )}
          </FormSection>
        )}

        {/* TAB DOMPET / SUMBER DANA */}
        {activeTab === 'wallets' && (
          <FormSection
            title="Master Dompet & Sumber Dana"
            subtitle="Tambahkan rekening bank, e-wallet, atau tunai. Saldo aktual otomatis dihitung dari saldo awal + pemasukan - pengeluaran ± transfer."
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
                description="Tambahkan dompet pertama Anda seperti Cash, BCA, atau GoPay."
              />
            ) : (
              <Box
                sx={{
                  display: 'grid',
                  gap: 2,
                  gridTemplateColumns: { xs: '1fr', md: 'repeat(2, minmax(0, 1fr))' }
                }}
              >
                {wallets.map((w) => {
                  const balInfo = balanceByWallet[w.name];
                  const typeLabel = WALLET_TYPES.find((t) => t.value === w.type)?.label || 'Lainnya';
                  return (
                    <Box
                      key={w.id}
                      sx={{
                        p: 2,
                        borderRadius: '10px',
                        border: '1px solid var(--color-black-400)',
                        bgcolor: w.active ? 'var(--color-background-primary)' : 'var(--color-black-200)',
                        opacity: w.active ? 1 : 0.72,
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 1.25
                      }}
                    >
                      <Stack direction="row" justifyContent="space-between" alignItems="center" gap={1}>
                        <Stack direction="row" spacing={1.25} alignItems="center" sx={{ minWidth: 0 }}>
                          <Box
                            sx={{
                              width: 14,
                              height: 14,
                              borderRadius: '50%',
                              bgcolor: w.color || CAT_COLORS[1],
                              flexShrink: 0
                            }}
                          />
                          <Box sx={{ minWidth: 0 }}>
                            <Stack direction="row" spacing={0.75} alignItems="center">
                              <Typography noWrap sx={{ fontSize: '0.9375rem', fontWeight: 600, color: 'var(--color-text-primary)' }}>
                                {w.name}
                              </Typography>
                              {!w.active && <StatusPill label="Diarsipkan" type="neutral" size="small" />}
                            </Stack>
                            <Typography sx={{ fontSize: '0.75rem', color: 'var(--color-text-secondary)' }}>
                              {typeLabel} • Saldo Awal: {formatRupiah(w.initialBalance)}
                            </Typography>
                          </Box>
                        </Stack>

                        <Stack direction="row" spacing={0.5} sx={{ flexShrink: 0 }}>
                          <Tooltip title="Edit dompet">
                            <IconButton
                              size="small"
                              onClick={() => openEditWallet(w)}
                              sx={{
                                borderRadius: '6px',
                                color: 'var(--color-text-secondary)',
                                '&:hover': { bgcolor: 'var(--color-mahogany-200)', color: 'var(--color-mahogany-700)' }
                              }}
                            >
                              <IconPencil size={15} />
                            </IconButton>
                          </Tooltip>
                          {w.active ? (
                            <Tooltip title="Hapus / Arsipkan dompet">
                              <IconButton
                                size="small"
                                onClick={() => setDeleteWalletTarget(w)}
                                sx={{
                                  borderRadius: '6px',
                                  color: 'var(--color-accent-coral-solid)',
                                  '&:hover': { bgcolor: 'var(--color-accent-coral-background-fill)' }
                                }}
                              >
                                <IconTrash size={15} />
                              </IconButton>
                            </Tooltip>
                          ) : (
                            <Tooltip title="Aktifkan kembali">
                              <IconButton
                                size="small"
                                onClick={() => handleRestoreWallet(w)}
                                sx={{
                                  borderRadius: '6px',
                                  color: 'var(--color-status-success-text)',
                                  '&:hover': { bgcolor: 'var(--color-accent-green-background-fill)' }
                                }}
                              >
                                <IconRestore size={15} />
                              </IconButton>
                            </Tooltip>
                          )}
                        </Stack>
                      </Stack>

                      {balInfo && (
                        <Box
                          sx={{
                            p: 1.25,
                            borderRadius: '8px',
                            bgcolor: 'var(--color-black-200)',
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center'
                          }}
                        >
                          <Typography sx={{ fontSize: '0.75rem', color: 'var(--color-text-secondary)' }}>
                            Saldo Aktual Saat Ini
                          </Typography>
                          <Typography
                            sx={{
                              fontSize: '0.9375rem',
                              fontWeight: 700,
                              fontVariantNumeric: 'tabular-nums',
                              color: balInfo.balance < 0 ? 'var(--color-status-error-text)' : 'var(--color-text-primary)'
                            }}
                          >
                            {formatRupiah(balInfo.balance)}
                          </Typography>
                        </Box>
                      )}
                    </Box>
                  );
                })}
              </Box>
            )}
          </FormSection>
        )}
      </FormStack>

      {/* Dialog Tambah / Edit Kategori & Sub-Kategori */}
      <LippoDialog
        open={catModalOpen}
        onClose={() => !savingCat && setCatModalOpen(false)}
        title={editingCat ? `Edit Kategori (${catType === 'income' ? 'Pemasukan' : 'Pengeluaran'})` : `Tambah Kategori ${catType === 'income' ? 'Pemasukan' : 'Pengeluaran'}`}
        description="Atur nama kategori, warna grafik, serta daftar sub-kategori opsional di bawahnya."
        loading={savingCat}
        actions={
          <>
            <Button variant="outlined" color="secondary" onClick={() => setCatModalOpen(false)} disabled={savingCat}>
              Batal
            </Button>
            <Button
              variant="contained"
              color="secondary"
              onClick={handleSaveCategory}
              disabled={savingCat}
              startIcon={savingCat ? <CircularProgress size={14} color="inherit" /> : undefined}
            >
              {savingCat ? 'Menyimpan...' : 'Simpan Kategori'}
            </Button>
          </>
        }
      >
        <Stack spacing={2}>
          <Field
            label="Nama Kategori"
            required
            placeholder="Contoh: Makanan & Minuman, Tagihan, dll."
            value={catName}
            onChange={(e) => setCatName(e.target.value)}
            inputProps={{ maxLength: 60 }}
          />

          {/* Pilihan Warna */}
          <Box>
            <Typography sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'var(--color-text-primary)', mb: 0.75 }}>
              Warna Kategori (Grafik)
            </Typography>
            <Stack direction="row" flexWrap="wrap" gap={1}>
              {CAT_COLORS.map((hex) => {
                const selected = catColor.toLowerCase() === hex.toLowerCase();
                return (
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
                      border: selected ? '3px solid var(--color-text-primary)' : '2px solid transparent',
                      cursor: 'pointer',
                      outline: selected ? '2px solid var(--color-background-primary)' : 'none',
                      outlineOffset: '-4px'
                    }}
                  />
                );
              })}
            </Stack>
          </Box>

          {/* Kelola Sub-Kategori */}
          <Box>
            <Typography sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'var(--color-text-primary)', mb: 0.5 }}>
              Sub-Kategori (Opsional)
            </Typography>
            <Typography sx={{ fontSize: '0.75rem', color: 'var(--color-text-secondary)', mb: 1 }}>
              Ketik nama sub-kategori lalu tekan Enter atau klik Tambah.
            </Typography>
            <Stack direction="row" spacing={1} alignItems="flex-start">
              <Field
                size="small"
                placeholder="Contoh: Kopi & Jajan, Listrik, BBM..."
                value={newSubInput}
                onChange={(e) => setNewSubInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddSubChip();
                  }
                }}
                inputProps={{ maxLength: 60 }}
              />
              <Button
                variant="outlined"
                color="secondary"
                onClick={handleAddSubChip}
                sx={{ minHeight: 36, whiteSpace: 'nowrap', flexShrink: 0 }}
              >
                + Tambah
              </Button>
            </Stack>

            {subList.length > 0 && (
              <Stack direction="row" flexWrap="wrap" gap={0.75} sx={{ mt: 1.5 }}>
                {subList.map((sub) => (
                  <Chip
                    key={sub}
                    label={sub}
                    size="small"
                    onDelete={() => handleRemoveSubChip(sub)}
                    sx={{
                      bgcolor: 'var(--color-mahogany-200)',
                      color: 'var(--color-mahogany-700)',
                      fontWeight: 500
                    }}
                  />
                ))}
              </Stack>
            )}
          </Box>

          {catError && <LippoAlert severity="error" title="Validasi" description={catError} />}
        </Stack>
      </LippoDialog>

      {/* Dialog Tambah / Edit Dompet */}
      <LippoDialog
        open={walletModalOpen}
        onClose={() => !savingWallet && setWalletModalOpen(false)}
        title={editingWallet ? `Edit Dompet: ${editingWallet.name}` : 'Tambah Dompet / Sumber Dana'}
        description="Atur nama dompet, jenis, dan saldo awal agar pelacakan saldo aktual lebih presisi."
        loading={savingWallet}
        actions={
          <>
            <Button variant="outlined" color="secondary" onClick={() => setWalletModalOpen(false)} disabled={savingWallet}>
              Batal
            </Button>
            <Button
              variant="contained"
              color="secondary"
              onClick={handleSaveWallet}
              disabled={savingWallet}
              startIcon={savingWallet ? <CircularProgress size={14} color="inherit" /> : undefined}
            >
              {savingWallet ? 'Menyimpan...' : 'Simpan Dompet'}
            </Button>
          </>
        }
      >
        <Stack spacing={2}>
          <Field
            label="Nama Dompet / Rekening"
            required
            placeholder="Contoh: BCA, Mandiri, GoPay, Cash..."
            value={wName}
            onChange={(e) => setWName(e.target.value)}
            inputProps={{ maxLength: 50 }}
          />
          <FormRow cols={2}>
            <Field
              type="select"
              label="Jenis Dompet"
              value={wType}
              onChange={(e) => setWType(e.target.value as WalletType)}
              options={WALLET_TYPES}
            />
            <Field
              label="Saldo Awal (Opsional)"
              prefix="Rp"
              placeholder="0"
              value={wInitBalance}
              onChange={(e) => setWInitBalance(formatNumericInput(e.target.value))}
              inputProps={{ inputMode: 'numeric' }}
            />
          </FormRow>

          <Box>
            <Typography sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'var(--color-text-primary)', mb: 0.75 }}>
              Warna Identitas
            </Typography>
            <Stack direction="row" flexWrap="wrap" gap={1}>
              {CAT_COLORS.map((hex) => {
                const selected = wColor.toLowerCase() === hex.toLowerCase();
                return (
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
                      border: selected ? '3px solid var(--color-text-primary)' : '2px solid transparent',
                      cursor: 'pointer',
                      outline: selected ? '2px solid var(--color-background-primary)' : 'none',
                      outlineOffset: '-4px'
                    }}
                  />
                );
              })}
            </Stack>
          </Box>

          {walletError && <LippoAlert severity="error" title="Validasi" description={walletError} />}
        </Stack>
      </LippoDialog>

      {/* Konfirmasi Hapus Kategori */}
      <LippoAlertDialog
        open={Boolean(deleteCatTarget)}
        severity="error"
        destructive
        loading={deleting}
        title="Hapus / Arsipkan Kategori?"
        description={
          deleteCatTarget
            ? `Jika kategori "${deleteCatTarget.name}" sudah dipakai transaksi lama, kategori akan diarsipkan (disembunyikan dari form input) agar laporan lama tetap utuh. Jika belum pernah dipakai, kategori akan dihapus permanen.`
            : ''
        }
        cancelLabel="Batal"
        confirmLabel={deleting ? 'Memproses...' : 'Ya, Lanjutkan'}
        onCancel={() => !deleting && setDeleteCatTarget(null)}
        onConfirm={confirmDeleteCategory}
      />

      {/* Konfirmasi Hapus Dompet */}
      <LippoAlertDialog
        open={Boolean(deleteWalletTarget)}
        severity="error"
        destructive
        loading={deleting}
        title="Hapus / Arsipkan Dompet?"
        description={
          deleteWalletTarget
            ? `Jika dompet "${deleteWalletTarget.name}" sudah pernah dipakai transaksi, dompet akan diarsipkan agar histori aman. Jika belum pernah dipakai, dompet akan dihapus permanen.`
            : ''
        }
        cancelLabel="Batal"
        confirmLabel={deleting ? 'Memproses...' : 'Ya, Lanjutkan'}
        onCancel={() => !deleting && setDeleteWalletTarget(null)}
        onConfirm={confirmDeleteWallet}
      />
    </>
  );
}
