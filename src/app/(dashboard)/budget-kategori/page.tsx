'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import CircularProgress from '@mui/material/CircularProgress';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { Copy as IconCopy, FloppyDisk as IconSave, Plus as IconPlus, Sliders as IconSliders } from '@phosphor-icons/react';

import PageHeader from 'ui-component/extended/PageHeader';
import { FormActions, FormSection, FormStack } from 'ui-component/extended/FormLayout';
import Field from 'ui-component/extended/Field';
import StatusPill from 'ui-component/extended/StatusPill';
import { LippoLinearProgress } from 'ui-component/extended/LippoProgress';
import QuickMasterModal from 'components/paradisa/QuickMasterModal';
import { useTracker } from 'contexts/TrackerContext';
import {
  formatNumericInput,
  formatRupiah,
  getMonthFullLabel,
  parseNumericInput,
  shiftMonth
} from 'lib/constants';

export default function BudgetKategoriPage() {
  const {
    currentUser,
    activeTransactionTypes,
    categories,
    getTypeInfo,
    month,
    monthTransactions,
    budgetLimit,
    categoryLimits,
    activeRole,
    fetchDashboard,
    notify
  } = useTracker();

  const isAdmin = Boolean(currentUser?.isAdmin);
  const [selectedTypeFilter, setSelectedTypeFilter] = useState<string>('all_non_saving');
  const [draftLimits, setDraftLimits] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [copying, setCopying] = useState(false);
  const [quickAddCatOpen, setQuickAddCatOpen] = useState(false);

  const outTypes = useMemo(
    () => activeTransactionTypes.filter((t) => t.direction === 'out'),
    [activeTransactionTypes]
  );

  // Hitung realisasi seluruh kategori keluar (termasuk bills & savings untuk target alokasi)
  const spentByCategory = useMemo(() => {
    const map: Record<string, number> = {};
    monthTransactions.forEach((tx) => {
      const ti = getTypeInfo(tx.type);
      if (!ti.isTransfer && ti.direction === 'out') {
        map[tx.category] = (map[tx.category] || 0) + tx.amount;
      }
    });
    return map;
  }, [monthTransactions, getTypeInfo]);

  const categoryTypeLookup = useMemo(() => {
    const map: Record<string, string> = {};
    categories.forEach((c) => {
      if (!map[c.name] || c.active !== false) {
        map[c.name] = c.type;
      }
    });
    return map;
  }, [categories]);

  // Gabungkan semua kategori keluar aktif + kategori lama yang memiliki limit/transaksi
  const allOutCategories = useMemo(() => {
    const names = categories
      .filter((c) => c.active !== false && getTypeInfo(c.type).direction === 'out')
      .map((c) => c.name);
    const set = new Set(names);
    Object.keys(categoryLimits || {}).forEach((k) => {
      if (!set.has(k)) {
        set.add(k);
        names.push(k);
      }
    });
    Object.keys(spentByCategory).forEach((k) => {
      if (!set.has(k)) {
        set.add(k);
        names.push(k);
      }
    });
    return names;
  }, [categories, getTypeInfo, categoryLimits, spentByCategory]);

  const displayedBudgetCategories = useMemo(() => {
    return allOutCategories.filter((cat) => {
      const tKey = categoryTypeLookup[cat] || 'expense';
      const ti = getTypeInfo(tKey);
      if (selectedTypeFilter === 'all_non_saving') {
        return !ti.isSaving || Boolean(categoryLimits?.[cat]);
      }
      if (selectedTypeFilter === 'all') return true;
      return tKey === selectedTypeFilter;
    });
  }, [allOutCategories, categoryTypeLookup, getTypeInfo, selectedTypeFilter, categoryLimits]);

  useEffect(() => {
    const initial: Record<string, string> = {};
    allOutCategories.forEach((cat) => {
      const val = Number(categoryLimits?.[cat] || 0);
      initial[cat] = val > 0 ? formatNumericInput(val) : '';
    });
    setDraftLimits(initial);
  }, [categoryLimits, month, allOutCategories]);

  const totalAllocated = useMemo(() => {
    return Object.entries(draftLimits).reduce((acc, [cat, v]) => {
      const ti = getTypeInfo(categoryTypeLookup[cat] || 'expense');
      if (ti.isSaving) return acc;
      return acc + parseNumericInput(v);
    }, 0);
  }, [draftLimits, categoryTypeLookup, getTypeInfo]);

  const prevMonth = shiftMonth(month, -1);

  async function handleCopyFromPrevMonth() {
    if (copying) return;
    setCopying(true);
    try {
      const res = await fetch('/api/budget', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          month,
          copyFromMonth: prevMonth,
          updatedBy: currentUser?.name || activeRole
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal menyalin budget bulan lalu.');
      await fetchDashboard({}, true);
      notify(
        `Target & amplop kategori dari ${getMonthFullLabel(prevMonth)} berhasil disalin ke ${getMonthFullLabel(month)}.`,
        'success',
        'Budget Disalin'
      );
    } catch (err: any) {
      notify(err?.message || 'Gagal menyalin budget bulan lalu.', 'warning');
    } finally {
      setCopying(false);
    }
  }

  async function handleSaveAll(e: React.FormEvent) {
    e.preventDefault();
    if (saving) return;

    const cleanMap: Record<string, number> = {};
    Object.entries(draftLimits).forEach(([cat, raw]) => {
      const num = parseNumericInput(raw);
      if (num > 0) cleanMap[cat] = num;
    });

    setSaving(true);
    try {
      const res = await fetch('/api/budget', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          month,
          categoryLimits: cleanMap,
          updatedBy: currentUser?.name || activeRole
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal menyimpan budget kategori.');
      await fetchDashboard({}, true);
      notify('Budget amplop per kategori berhasil disimpan.', 'success', 'Budget Disimpan');
    } catch (err: any) {
      notify(err?.message || 'Gagal menyimpan budget kategori.', 'error');
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <PageHeader
        title="Budget Kategori"
        description={`Atur batas pengeluaran & alokasi amplop per kategori untuk siklus ${getMonthFullLabel(month)}`}
        status={{
          label: `Total Alokasi: ${formatRupiah(totalAllocated)}${budgetLimit > 0 ? ` / ${formatRupiah(budgetLimit)}` : ''}`,
          type: budgetLimit > 0 && totalAllocated > budgetLimit ? 'waiting' : 'additional'
        }}
        actions={
          <Stack direction="row" spacing={1} flexWrap="wrap">
            {isAdmin && (
              <>
                <Button
                  size="small"
                  variant="outlined"
                  color="secondary"
                  startIcon={<IconPlus size={14} />}
                  onClick={() => setQuickAddCatOpen(true)}
                >
                  Kategori Baru
                </Button>
                <Button
                  component={Link}
                  href="/master-data?tab=categories"
                  size="small"
                  variant="outlined"
                  color="inherit"
                  startIcon={<IconSliders size={14} />}
                >
                  Kelola Master
                </Button>
              </>
            )}
            <Button
              size="small"
              variant="outlined"
              color="secondary"
              startIcon={copying ? <CircularProgress size={14} color="inherit" /> : <IconCopy size={15} />}
              onClick={handleCopyFromPrevMonth}
              disabled={copying}
            >
              {copying ? 'Menyalin...' : `Salin ${getMonthFullLabel(prevMonth)}`}
            </Button>
          </Stack>
        }
      />

      <Box component="form" onSubmit={handleSaveAll}>
        <FormStack>
          <FormSection
            title="Amplop Anggaran & Target Alokasi"
            subtitle="Daftar kategori mengikuti Master Data (dapat difilter per Jenis Transaksi, termasuk target alokasi Savings/Goals). Kosongkan nominal bila tidak dibatasi."
          >
            {/* Filter per Jenis Transaksi */}
            <Stack direction="row" flexWrap="wrap" gap={0.75} sx={{ mb: 2 }}>
              {[
                { key: 'all_non_saving', label: 'Konsumsi & Bills', color: 'var(--color-mahogany-700)' },
                { key: 'all', label: 'Semua Jenis Keluar', color: 'var(--color-mahogany-700)' },
                ...outTypes.map((t) => ({ key: t.key, label: t.name, color: t.color }))
              ].map((opt) => {
                const active = selectedTypeFilter === opt.key;
                return (
                  <Chip
                    key={opt.key}
                    size="small"
                    clickable
                    label={opt.label}
                    onClick={() => setSelectedTypeFilter(opt.key)}
                    sx={{
                      fontWeight: active ? 700 : 500,
                      fontSize: '0.76rem',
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

            <Box
              sx={{
                display: 'grid',
                gap: 2,
                gridTemplateColumns: { xs: '1fr', md: 'repeat(2, minmax(0, 1fr))' }
              }}
            >
              {displayedBudgetCategories.map((cat) => {
                const tInfo = getTypeInfo(categoryTypeLookup[cat] || 'expense');
                const limit = parseNumericInput(draftLimits[cat] || '');
                const spent = spentByCategory[cat] || 0;
                const pct = limit > 0 ? Math.round((spent / limit) * 100) : 0;
                const remaining = limit - spent;
                const isSavingCat = tInfo.isSaving;
                const statusType =
                  limit === 0
                    ? 'neutral'
                    : isSavingCat
                      ? pct >= 100
                        ? 'success'
                        : 'info'
                      : pct >= 100
                        ? 'error'
                        : pct >= 75
                          ? 'waiting'
                          : 'success';

                return (
                  <Box
                    key={cat}
                    sx={{
                      p: 2,
                      borderRadius: '8px',
                      border: '1px solid var(--color-black-400)',
                      bgcolor: 'var(--color-black-200)',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 1.5
                    }}
                  >
                    <Stack direction="row" justifyContent="space-between" alignItems="flex-start" gap={1}>
                      <Box sx={{ minWidth: 0 }}>
                        <Typography sx={{ fontSize: '0.9375rem', fontWeight: 600, color: 'var(--color-text-primary)' }}>
                          {cat}
                        </Typography>
                        <Stack direction="row" spacing={0.5} alignItems="center" sx={{ mt: 0.25 }}>
                          <Box sx={{ width: 7, height: 7, borderRadius: '50%', bgcolor: tInfo.color }} />
                          <Typography sx={{ fontSize: '0.7rem', color: 'var(--color-text-secondary)' }}>
                            {tInfo.name}
                          </Typography>
                        </Stack>
                      </Box>
                      {limit > 0 ? (
                        <StatusPill
                          label={
                            isSavingCat
                              ? `${pct >= 100 ? 'Tercapai' : 'Progres'} (${pct}%)`
                              : `${pct >= 100 ? 'Over' : pct >= 75 ? 'Waspada' : 'Aman'} (${pct}%)`
                          }
                          type={statusType}
                          size="small"
                        />
                      ) : (
                        <StatusPill label="Tanpa Batas" type="neutral" size="small" />
                      )}
                    </Stack>

                    <Field
                      size="small"
                      prefix="Rp"
                      placeholder={isSavingCat ? 'Target alokasi / bulan' : 'Tanpa batas'}
                      value={draftLimits[cat] || ''}
                      onChange={(e) =>
                        setDraftLimits((prev) => ({
                          ...prev,
                          [cat]: formatNumericInput(e.target.value)
                        }))
                      }
                      inputProps={{ inputMode: 'numeric', 'aria-label': `Target budget ${cat}` }}
                    />

                    <Stack direction="row" justifyContent="space-between" alignItems="center">
                      <Typography sx={{ fontSize: '0.8125rem', color: 'var(--color-text-secondary)' }}>
                        {isSavingCat ? 'Teralokasi' : 'Terpakai'}:{' '}
                        <strong style={{ color: 'var(--color-text-primary)' }}>{formatRupiah(spent)}</strong>
                      </Typography>
                      {limit > 0 && (
                        <Typography
                          sx={{
                            fontSize: '0.8125rem',
                            fontWeight: 600,
                            color: isSavingCat
                              ? remaining <= 0
                                ? 'var(--color-status-success-text)'
                                : 'var(--color-status-info-text)'
                              : remaining < 0
                                ? 'var(--color-status-error-text)'
                                : 'var(--color-status-success-text)'
                          }}
                        >
                          {isSavingCat
                            ? remaining <= 0
                              ? 'Target terpenuhi!'
                              : `Kurang ${formatRupiah(remaining)}`
                            : remaining >= 0
                              ? `Sisa ${formatRupiah(remaining)}`
                              : `Lebih ${formatRupiah(Math.abs(remaining))}`}
                        </Typography>
                      )}
                    </Stack>

                    {limit > 0 && (
                      <LippoLinearProgress
                        label={`Progres ${cat}`}
                        value={Math.min(100, pct)}
                        minimal
                        error={!isSavingCat && remaining < 0 ? `Melebihi amplop sebesar ${formatRupiah(Math.abs(remaining))}` : undefined}
                      />
                    )}
                  </Box>
                );
              })}
            </Box>
          </FormSection>
        </FormStack>

        <FormActions>
          <Button
            type="submit"
            variant="contained"
            color="secondary"
            disabled={saving}
            startIcon={saving ? <CircularProgress size={16} color="inherit" /> : <IconSave size={16} />}
          >
            {saving ? 'Menyimpan...' : 'Simpan Budget Kategori'}
          </Button>
        </FormActions>
      </Box>

      <QuickMasterModal
        mode={quickAddCatOpen ? 'category' : null}
        defaultType={
          selectedTypeFilter !== 'all' && selectedTypeFilter !== 'all_non_saving'
            ? selectedTypeFilter
            : outTypes[0]?.key || 'expense'
        }
        onClose={() => setQuickAddCatOpen(false)}
      />
    </>
  );
}
