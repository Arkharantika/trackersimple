'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import CircularProgress from '@mui/material/CircularProgress';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { Copy as IconCopy, FloppyDisk as IconSave } from '@phosphor-icons/react';

import PageHeader from 'ui-component/extended/PageHeader';
import { FormActions, FormSection, FormStack } from 'ui-component/extended/FormLayout';
import Field from 'ui-component/extended/Field';
import StatusPill from 'ui-component/extended/StatusPill';
import { LippoLinearProgress } from 'ui-component/extended/LippoProgress';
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

  const [draftLimits, setDraftLimits] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [copying, setCopying] = useState(false);

  const spentByCategory = useMemo(() => {
    const map: Record<string, number> = {};
    monthTransactions.forEach((tx) => {
      const ti = getTypeInfo(tx.type);
      if (!ti.isTransfer && ti.direction === 'out' && !ti.isSaving) {
        map[tx.category] = (map[tx.category] || 0) + tx.amount;
      }
    });
    return map;
  }, [monthTransactions, getTypeInfo]);

  // Gabungkan kategori aktif pengeluaran & bills (non-saving) + kategori lama yang masih punya limit/pengeluaran di siklus ini
  const budgetCategories = useMemo(() => {
    const names = categories
      .filter((c) => {
        if (c.active === false) return false;
        const ti = getTypeInfo(c.type);
        return ti.direction === 'out' && !ti.isSaving;
      })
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

  useEffect(() => {
    const initial: Record<string, string> = {};
    budgetCategories.forEach((cat) => {
      const val = Number(categoryLimits?.[cat] || 0);
      initial[cat] = val > 0 ? formatNumericInput(val) : '';
    });
    setDraftLimits(initial);
  }, [categoryLimits, month, budgetCategories]);

  const totalAllocated = useMemo(() => {
    return Object.values(draftLimits).reduce((acc, v) => acc + parseNumericInput(v), 0);
  }, [draftLimits]);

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
        description={`Atur batas pengeluaran amplop per kategori untuk siklus ${getMonthFullLabel(month)}`}
        status={{
          label: `Total Alokasi: ${formatRupiah(totalAllocated)}${budgetLimit > 0 ? ` / ${formatRupiah(budgetLimit)}` : ''}`,
          type: budgetLimit > 0 && totalAllocated > budgetLimit ? 'waiting' : 'additional'
        }}
        actions={
          <Button
            size="small"
            variant="outlined"
            color="secondary"
            startIcon={copying ? <CircularProgress size={14} color="inherit" /> : <IconCopy size={15} />}
            onClick={handleCopyFromPrevMonth}
            disabled={copying}
          >
            {copying ? 'Menyalin...' : `Salin dari ${getMonthFullLabel(prevMonth)}`}
          </Button>
        }
      />

      <Box component="form" onSubmit={handleSaveAll}>
        <FormStack>
          <FormSection
            title="Amplop Anggaran Pengeluaran"
            subtitle="Daftar kategori mengikuti Master Data. Kosongkan nominal jika kategori tidak dibatasi."
          >
            <Box
              sx={{
                display: 'grid',
                gap: 2,
                gridTemplateColumns: { xs: '1fr', md: 'repeat(2, minmax(0, 1fr))' }
              }}
            >
              {budgetCategories.map((cat) => {
                const limit = parseNumericInput(draftLimits[cat] || '');
                const spent = spentByCategory[cat] || 0;
                const pct = limit > 0 ? Math.round((spent / limit) * 100) : 0;
                const remaining = limit - spent;
                const statusType = limit === 0 ? 'neutral' : pct >= 100 ? 'error' : pct >= 75 ? 'waiting' : 'success';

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
                    <Stack direction="row" justifyContent="space-between" alignItems="center" gap={1}>
                      <Typography sx={{ fontSize: '0.9375rem', fontWeight: 600, color: 'var(--color-text-primary)' }}>
                        {cat}
                      </Typography>
                      {limit > 0 ? (
                        <StatusPill
                          label={`${pct >= 100 ? 'Over' : pct >= 75 ? 'Waspada' : 'Aman'} (${pct}%)`}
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
                      placeholder="Tanpa batas"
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
                        Terpakai: <strong style={{ color: 'var(--color-text-primary)' }}>{formatRupiah(spent)}</strong>
                      </Typography>
                      {limit > 0 && (
                        <Typography
                          sx={{
                            fontSize: '0.8125rem',
                            fontWeight: 600,
                            color: remaining < 0 ? 'var(--color-status-error-text)' : 'var(--color-status-success-text)'
                          }}
                        >
                          {remaining >= 0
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
                        error={remaining < 0 ? `Melebihi amplop sebesar ${formatRupiah(Math.abs(remaining))}` : undefined}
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
    </>
  );
}
