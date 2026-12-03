'use client';

import { useMemo, useState } from 'react';
import dynamic from 'next/dynamic';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import CircularProgress from '@mui/material/CircularProgress';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import {
  ChartPieSlice as IconChart,
  DownloadSimple as IconDownload,
  Tag as IconTag,
  Wallet as IconWallet
} from '@phosphor-icons/react';

import PageHeader from 'ui-component/extended/PageHeader';
import { FormSection, FormStack } from 'ui-component/extended/FormLayout';
import StatusPill from 'ui-component/extended/StatusPill';
import EmptyState from 'ui-component/extended/EmptyState';
import { LippoLinearProgress } from 'ui-component/extended/LippoProgress';
import useConfig from 'hooks/useConfig';
import { useTracker } from 'contexts/TrackerContext';
import {
  CAT_COLORS,
  formatCompactRupiah,
  formatDateDisplay,
  formatRupiah,
  getMonthShortLabel
} from 'lib/constants';

import { ThemeMode } from 'types/config';

const Chart = dynamic(() => import('react-apexcharts'), { ssr: false });

function useThemeChartTokens(mode: ThemeMode) {
  const isDark = mode === ThemeMode.DARK;
  return useMemo(
    () => ({
      grid: isDark ? '#3C3837' : '#E6E9EC',
      label: isDark ? '#C4C4C4' : '#6C7583',
      surface: isDark ? '#1A1918' : '#FFFFFF',
      valueColor: isDark ? '#F1F1F1' : '#020617',
      income: isDark ? '#45A87D' : '#2E7D5B',
      expense: isDark ? '#EC7765' : '#F05A44',
      mahogany: isDark ? '#9B4646' : '#602626'
    }),
    [isDark]
  );
}

export default function AnalitikPage() {
  const { mode } = useConfig();
  const chartTokens = useThemeChartTokens(mode);
  const { periodLabel, transactions, categories, activeWallets, walletBalances, trend, metrics, exporting, exportExcel } =
    useTracker();
  const [selectedCategory, setSelectedCategory] = useState<string>('');

  const colorByCategory = useMemo(() => {
    const map: Record<string, string> = {};
    categories.forEach((c) => {
      if (c.type === 'expense' && c.color) map[c.name] = c.color;
    });
    return map;
  }, [categories]);

  const categoryBreakdown = useMemo(() => {
    const map: Record<string, { amount: number; subs: Record<string, number> }> = {};
    let totalExp = 0;
    transactions.forEach((tx) => {
      if (tx.type === 'expense') {
        if (!map[tx.category]) map[tx.category] = { amount: 0, subs: {} };
        map[tx.category].amount += tx.amount;
        const subKey = tx.subCategory || 'Tanpa Sub-Kategori';
        map[tx.category].subs[subKey] = (map[tx.category].subs[subKey] || 0) + tx.amount;
        totalExp += tx.amount;
      }
    });
    const list = Object.entries(map)
      .map(([category, info], i) => {
        const subList = Object.entries(info.subs)
          .map(([sub, amount]) => ({
            sub,
            amount,
            pct: info.amount > 0 ? Math.round((amount / info.amount) * 100) : 0
          }))
          .sort((a, b) => b.amount - a.amount);
        return {
          category,
          amount: info.amount,
          pct: totalExp > 0 ? Math.round((info.amount / totalExp) * 100) : 0,
          color: colorByCategory[category] || CAT_COLORS[i % CAT_COLORS.length],
          subList
        };
      })
      .sort((a, b) => b.amount - a.amount);
    return { list, totalExp };
  }, [transactions, colorByCategory]);

  const activeCategoryDetail = useMemo(() => {
    if (categoryBreakdown.list.length === 0) return null;
    return categoryBreakdown.list.find((c) => c.category === selectedCategory) || categoryBreakdown.list[0];
  }, [categoryBreakdown.list, selectedCategory]);

  // Breakdown per Event / Tag
  const tagBreakdown = useMemo(() => {
    const map: Record<string, { tag: string; expense: number; income: number; count: number }> = {};
    transactions.forEach((tx) => {
      if (!tx.tag) return;
      const key = tx.tag.toLowerCase();
      if (!map[key]) map[key] = { tag: tx.tag, expense: 0, income: 0, count: 0 };
      map[key].count += 1;
      if (tx.type === 'expense') map[key].expense += tx.amount;
      else if (tx.type === 'income') map[key].income += tx.amount;
    });
    return Object.values(map).sort((a, b) => b.expense - a.expense);
  }, [transactions]);

  const dailyExpense = useMemo(() => {
    const byDate: Record<string, number> = {};
    transactions.forEach((tx) => {
      if (tx.type === 'expense' && tx.date) {
        byDate[tx.date] = (byDate[tx.date] || 0) + tx.amount;
      }
    });
    const sortedDates = Object.keys(byDate).sort();
    return {
      labels: sortedDates.map((d) => {
        const [, m, day] = d.split('-');
        return `${day}/${m}`;
      }),
      fullDates: sortedDates,
      values: sortedDates.map((d) => byDate[d])
    };
  }, [transactions]);

  const walletBreakdown = useMemo(() => {
    const balanceMap = Object.fromEntries(walletBalances.map((wb) => [wb.wallet, wb]));
    const map: Record<
      string,
      { wallet: string; color: string; income: number; expense: number; count: number; actualBalance: number }
    > = {};

    activeWallets.forEach((w) => {
      map[w.name] = {
        wallet: w.name,
        color: w.color,
        income: 0,
        expense: 0,
        count: 0,
        actualBalance: balanceMap[w.name]?.balance ?? w.initialBalance
      };
    });

    transactions.forEach((tx) => {
      if (!map[tx.wallet]) {
        map[tx.wallet] = {
          wallet: tx.wallet,
          color: balanceMap[tx.wallet]?.color || '#64748B',
          income: 0,
          expense: 0,
          count: 0,
          actualBalance: balanceMap[tx.wallet]?.balance ?? 0
        };
      }
      map[tx.wallet].count += 1;
      if (tx.type === 'income') {
        map[tx.wallet].income += tx.amount;
      } else if (tx.type === 'expense') {
        map[tx.wallet].expense += tx.amount;
      } else if (tx.type === 'transfer' && tx.toWallet) {
        if (!map[tx.toWallet]) {
          map[tx.toWallet] = {
            wallet: tx.toWallet,
            color: balanceMap[tx.toWallet]?.color || '#64748B',
            income: 0,
            expense: 0,
            count: 0,
            actualBalance: balanceMap[tx.toWallet]?.balance ?? 0
          };
        }
        map[tx.toWallet].count += 1;
      }
    });

    const totalExp = Object.values(map).reduce((acc, item) => acc + item.expense, 0);
    return Object.values(map).map((item) => ({
      ...item,
      pct: totalExp > 0 ? Math.round((item.expense / totalExp) * 100) : 0
    }));
  }, [transactions, activeWallets, walletBalances]);

  const totalFamilyExpense = metrics.expense;
  const savingRatePct = Math.max(0, Math.min(100, metrics.savingRate));

  return (
    <>
      <PageHeader
        title="Analitik & Grafik"
        description={`Kesehatan arus kas, tren 6 siklus, kategori & sub-kategori, event/tag, dan saldo dompet — ${periodLabel}`}
        actions={
          <Button
            size="small"
            variant="contained"
            color="secondary"
            startIcon={exporting ? <CircularProgress size={14} color="inherit" /> : <IconDownload size={15} />}
            onClick={exportExcel}
            disabled={exporting}
          >
            {exporting ? 'Menyiapkan...' : 'Export Excel'}
          </Button>
        }
      />

      <FormStack>
        {/* Kesehatan Keuangan & Net Worth Ringkas */}
        <FormSection
          title="Kesehatan Arus Kas & Kekayaan Bersih"
          subtitle="Benchmark rasio menabung (Saving Rate) sehat minimal 20% dari total pemasukan periode."
          actions={
            <StatusPill
              label={
                metrics.income === 0
                  ? 'Belum ada pemasukan'
                  : metrics.savingRate >= 20
                    ? `Sehat (${metrics.savingRate}%)`
                    : metrics.savingRate >= 10
                      ? `Cukup (${metrics.savingRate}%)`
                      : `Perhatian (${metrics.savingRate}%)`
              }
              type={
                metrics.income === 0
                  ? 'neutral'
                  : metrics.savingRate >= 20
                    ? 'success'
                    : metrics.savingRate >= 10
                      ? 'waiting'
                      : 'error'
              }
            />
          }
        >
          <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', md: 'repeat(4, minmax(0, 1fr))' } }}>
            <Box sx={{ p: 1.75, borderRadius: '8px', bgcolor: 'var(--color-black-200)', border: '1px solid var(--color-black-400)' }}>
              <Typography sx={{ fontSize: '0.75rem', color: 'var(--color-text-secondary)' }}>Kekayaan Bersih (Net Worth)</Typography>
              <Typography sx={{ fontSize: '1.125rem', fontWeight: 700, color: 'var(--color-text-primary)', mt: 0.5 }}>
                {formatRupiah(metrics.netWorth)}
              </Typography>
            </Box>
            <Box sx={{ p: 1.75, borderRadius: '8px', bgcolor: 'var(--color-black-200)', border: '1px solid var(--color-black-400)' }}>
              <Typography sx={{ fontSize: '0.75rem', color: 'var(--color-text-secondary)' }}>Total Saldo Dompet</Typography>
              <Typography sx={{ fontSize: '1.125rem', fontWeight: 700, color: 'var(--color-text-primary)', mt: 0.5 }}>
                {formatRupiah(metrics.totalWalletBalance)}
              </Typography>
            </Box>
            <Box sx={{ p: 1.75, borderRadius: '8px', bgcolor: 'var(--color-black-200)', border: '1px solid var(--color-black-400)' }}>
              <Typography sx={{ fontSize: '0.75rem', color: 'var(--color-text-secondary)' }}>Total Dana Saving</Typography>
              <Typography sx={{ fontSize: '1.125rem', fontWeight: 700, color: 'var(--color-status-success-text)', mt: 0.5 }}>
                {formatRupiah(metrics.totalSavingBalance)}
              </Typography>
            </Box>
            <Box sx={{ p: 1.75, borderRadius: '8px', bgcolor: 'var(--color-black-200)', border: '1px solid var(--color-black-400)' }}>
              <Typography sx={{ fontSize: '0.75rem', color: 'var(--color-text-secondary)' }}>Hutang Aktif</Typography>
              <Typography sx={{ fontSize: '1.125rem', fontWeight: 700, color: 'var(--color-status-error-text)', mt: 0.5 }}>
                {formatRupiah(metrics.totalPayableOpen)}
              </Typography>
            </Box>
          </Box>
          {metrics.income > 0 && (
            <Box sx={{ mt: 1.5 }}>
              <LippoLinearProgress
                label={`Saving Rate Periode (${metrics.savingRate}%)`}
                value={savingRatePct}
                error={metrics.savingRate < 0 ? 'Pengeluaran melebihi pemasukan pada periode ini.' : undefined}
              />
            </Box>
          )}
        </FormSection>

        {/* Pengeluaran & Pemasukan per Anggota */}
        {metrics.roleSummary.length > 0 && (
          <FormSection title="Kontribusi per Anggota / Role" subtitle={`Periode: ${periodLabel}`}>
            <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', md: 'repeat(3, minmax(0, 1fr))' } }}>
              {metrics.roleSummary.map((r) => {
                const sharePct = totalFamilyExpense > 0 ? Math.round((r.expense / totalFamilyExpense) * 100) : 0;
                return (
                  <Box
                    key={r.id}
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
                    <Stack direction="row" justifyContent="space-between" alignItems="center">
                      <StatusPill label={r.label} type={r.statusType} />
                      <Typography sx={{ fontSize: '0.75rem', color: 'var(--color-text-secondary)' }}>
                        {r.count} transaksi
                      </Typography>
                    </Stack>

                    <Stack spacing={0.5}>
                      <Stack direction="row" justifyContent="space-between">
                        <Typography sx={{ fontSize: '0.8125rem', color: 'var(--color-text-secondary)' }}>Pengeluaran</Typography>
                        <Typography sx={{ fontSize: '0.9375rem', fontWeight: 700, color: 'var(--color-status-error-text)' }}>
                          {formatRupiah(r.expense)}
                        </Typography>
                      </Stack>
                      <Stack direction="row" justifyContent="space-between">
                        <Typography sx={{ fontSize: '0.8125rem', color: 'var(--color-text-secondary)' }}>Pemasukan</Typography>
                        <Typography sx={{ fontSize: '0.875rem', fontWeight: 600, color: 'var(--color-status-success-text)' }}>
                          {formatRupiah(r.income)}
                        </Typography>
                      </Stack>
                    </Stack>

                    <LippoLinearProgress label="Porsi Pengeluaran Keluarga" value={sharePct} />
                  </Box>
                );
              })}
            </Box>
          </FormSection>
        )}

        {/* Grafik 6 Bulan + Donut Kategori & Sub-Kategori */}
        <Box sx={{ display: 'grid', gap: '20px', gridTemplateColumns: { xs: '1fr', lg: '1.35fr 1fr' } }}>
          <FormSection
            title="Tren 6 Siklus Terakhir"
            subtitle="Perbandingan total pemasukan dan pengeluaran per siklus bulanan (tidak termasuk transfer)"
          >
            {trend.length === 0 ? (
              <EmptyState
                headingLevel="h3"
                illustration={<Box sx={{ width: 56, height: 56, borderRadius: '50%', bgcolor: 'var(--color-black-300)', color: 'var(--color-text-secondary)', display: 'grid', placeItems: 'center' }}><IconChart size={28} /></Box>}
                title="Belum ada data tren"
                description="Tambahkan transaksi untuk melihat tren 6 bulan."
              />
            ) : (
              <Chart
                key={`trend-${mode}`}
                type="bar"
                height={320}
                series={[
                  { name: 'Pemasukan', data: trend.map((t) => t.income) },
                  { name: 'Pengeluaran', data: trend.map((t) => t.expense) }
                ]}
                options={{
                  chart: { background: 'transparent', toolbar: { show: false }, fontFamily: 'Inter, sans-serif', animations: { enabled: false } },
                  theme: { mode: mode === ThemeMode.DARK ? 'dark' : 'light' },
                  colors: [chartTokens.income, chartTokens.expense],
                  plotOptions: { bar: { columnWidth: '52%', borderRadius: 4 } },
                  dataLabels: { enabled: false },
                  xaxis: {
                    categories: trend.map((t) => getMonthShortLabel(t.month)),
                    labels: { style: { colors: chartTokens.label, fontSize: '12px' } },
                    axisBorder: { color: chartTokens.grid },
                    axisTicks: { color: chartTokens.grid }
                  },
                  yaxis: {
                    labels: {
                      style: { colors: chartTokens.label, fontSize: '12px' },
                      formatter: (val: number) => `Rp ${formatCompactRupiah(val)}`
                    }
                  },
                  grid: { borderColor: chartTokens.grid, strokeDashArray: 4 },
                  legend: { position: 'bottom', fontSize: '12px', labels: { colors: chartTokens.label } },
                  tooltip: {
                    shared: true,
                    intersect: false,
                    y: { formatter: (val: number) => formatRupiah(val) }
                  }
                }}
              />
            )}
          </FormSection>

          <FormSection
            title="Distribusi Kategori & Sub-Kategori"
            subtitle={`Total pengeluaran: ${formatRupiah(categoryBreakdown.totalExp)} • Klik kategori untuk rincian sub-kategori`}
          >
            {categoryBreakdown.list.length === 0 ? (
              <EmptyState
                headingLevel="h3"
                illustration={<Box sx={{ width: 56, height: 56, borderRadius: '50%', bgcolor: 'var(--color-black-300)', color: 'var(--color-text-secondary)', display: 'grid', placeItems: 'center' }}><IconChart size={28} /></Box>}
                title="Belum ada pengeluaran"
                description="Belum ada transaksi pengeluaran pada periode ini."
              />
            ) : (
              <Stack spacing={2}>
                <Box sx={{ display: 'grid', placeItems: 'center', minHeight: 210 }}>
                  <Chart
                    key={`donut-${mode}-${categoryBreakdown.totalExp}`}
                    type="donut"
                    width={220}
                    height={220}
                    series={categoryBreakdown.list.map((c) => c.amount)}
                    options={{
                      chart: { background: 'transparent', animations: { enabled: false }, fontFamily: 'Inter, sans-serif' },
                      theme: { mode: mode === ThemeMode.DARK ? 'dark' : 'light' },
                      labels: categoryBreakdown.list.map((c) => c.category),
                      colors: categoryBreakdown.list.map((c) => c.color),
                      legend: { show: false },
                      dataLabels: { enabled: false },
                      stroke: { width: 2, colors: [chartTokens.surface] },
                      tooltip: { y: { formatter: (val: number) => formatRupiah(val) } },
                      plotOptions: {
                        pie: {
                          donut: {
                            size: '74%',
                            labels: {
                              show: true,
                              name: { show: true, fontSize: '12px', color: chartTokens.label, offsetY: -6 },
                              value: {
                                show: true,
                                fontSize: '16px',
                                fontWeight: 700,
                                offsetY: 4,
                                color: chartTokens.valueColor,
                                formatter: (val: string) => `Rp ${formatCompactRupiah(Number(val))}`
                              },
                              total: {
                                show: true,
                                label: 'Total Keluar',
                                fontSize: '11px',
                                color: chartTokens.label,
                                formatter: () => `Rp ${formatCompactRupiah(categoryBreakdown.totalExp)}`
                              }
                            }
                          }
                        }
                      }
                    }}
                  />
                </Box>

                <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 1 }}>
                  {categoryBreakdown.list.map((item) => {
                    const isSelected = activeCategoryDetail?.category === item.category;
                    return (
                      <Stack
                        key={item.category}
                        component="button"
                        type="button"
                        onClick={() => setSelectedCategory(item.category)}
                        direction="row"
                        spacing={1.25}
                        alignItems="center"
                        sx={{
                          textAlign: 'left',
                          cursor: 'pointer',
                          bgcolor: isSelected ? 'var(--color-mahogany-200)' : 'var(--color-black-300)',
                          border: `1px solid ${isSelected ? 'var(--color-mahogany-700)' : 'transparent'}`,
                          borderRadius: '8px',
                          p: '10px 12px',
                          minWidth: 0
                        }}
                      >
                        <Box sx={{ width: 10, height: 10, borderRadius: '50%', bgcolor: item.color, flexShrink: 0 }} />
                        <Box sx={{ minWidth: 0 }}>
                          <Typography noWrap sx={{ fontSize: '0.8125rem', fontWeight: 600, color: 'var(--color-text-primary)' }}>
                            {item.category}
                          </Typography>
                          <Typography sx={{ fontSize: '0.75rem', color: 'var(--color-text-secondary)' }}>
                            {formatRupiah(item.amount)} ({item.pct}%)
                          </Typography>
                        </Box>
                      </Stack>
                    );
                  })}
                </Box>

                {activeCategoryDetail && activeCategoryDetail.subList.length > 0 && (
                  <Box
                    sx={{
                      p: 1.5,
                      borderRadius: '8px',
                      bgcolor: 'var(--color-black-200)',
                      border: '1px solid var(--color-black-400)'
                    }}
                  >
                    <Typography sx={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--color-text-secondary)', mb: 1 }}>
                      Rincian Sub-Kategori: {activeCategoryDetail.category}
                    </Typography>
                    <Stack direction="row" flexWrap="wrap" gap={0.75}>
                      {activeCategoryDetail.subList.map((s) => (
                        <Chip
                          key={s.sub}
                          size="small"
                          label={`${s.sub}: ${formatRupiah(s.amount)} (${s.pct}%)`}
                          sx={{
                            bgcolor: 'var(--color-background-primary)',
                            border: '1px solid var(--color-black-400)',
                            color: 'var(--color-text-primary)',
                            fontSize: '0.75rem',
                            fontWeight: 500
                          }}
                        />
                      ))}
                    </Stack>
                  </Box>
                )}
              </Stack>
            )}
          </FormSection>
        </Box>

        {/* Rekap Event / Tag (jika ada transaksi bertag) */}
        {tagBreakdown.length > 0 && (
          <FormSection
            title="Rekap per Event / Tag"
            subtitle="Pantau total pengeluaran proyek khusus, liburan, atau acara bertag (#Tag)"
          >
            <Box sx={{ display: 'grid', gap: 1.5, gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, 1fr)', md: 'repeat(3, 1fr)' } }}>
              {tagBreakdown.map((item) => (
                <Box
                  key={item.tag}
                  sx={{
                    p: 1.75,
                    borderRadius: '8px',
                    border: '1px solid var(--color-black-400)',
                    bgcolor: 'var(--color-black-200)'
                  }}
                >
                  <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 0.75 }}>
                    <Stack direction="row" spacing={0.75} alignItems="center">
                      <IconTag size={15} color="var(--color-mahogany-700)" />
                      <Typography sx={{ fontSize: '0.875rem', fontWeight: 700, color: 'var(--color-text-primary)' }}>
                        #{item.tag}
                      </Typography>
                    </Stack>
                    <Typography sx={{ fontSize: '0.75rem', color: 'var(--color-text-secondary)' }}>
                      {item.count} tx
                    </Typography>
                  </Stack>
                  <Typography sx={{ fontSize: '0.9375rem', fontWeight: 700, color: 'var(--color-status-error-text)' }}>
                    Keluar: {formatRupiah(item.expense)}
                  </Typography>
                  {item.income > 0 && (
                    <Typography sx={{ fontSize: '0.75rem', color: 'var(--color-status-success-text)' }}>
                      Masuk: {formatRupiah(item.income)}
                    </Typography>
                  )}
                </Box>
              ))}
            </Box>
          </FormSection>
        )}

        {/* Pengeluaran Harian + Breakdown & Saldo Dompet */}
        <Box sx={{ display: 'grid', gap: '20px', gridTemplateColumns: { xs: '1fr', lg: '1.35fr 1fr' } }}>
          <FormSection
            title="Pengeluaran Harian"
            subtitle={`Pola belanja harian pada periode ${periodLabel}`}
          >
            {dailyExpense.values.length === 0 ? (
              <EmptyState
                headingLevel="h3"
                illustration={<Box sx={{ width: 56, height: 56, borderRadius: '50%', bgcolor: 'var(--color-black-300)', color: 'var(--color-text-secondary)', display: 'grid', placeItems: 'center' }}><IconChart size={28} /></Box>}
                title="Belum ada data harian"
                description="Catat pengeluaran untuk melihat pola harian."
              />
            ) : (
              <Chart
                key={`daily-${mode}-${dailyExpense.values.length}`}
                type="bar"
                height={280}
                series={[{ name: 'Pengeluaran', data: dailyExpense.values }]}
                options={{
                  chart: { background: 'transparent', toolbar: { show: false }, fontFamily: 'Inter, sans-serif', animations: { enabled: false } },
                  theme: { mode: mode === ThemeMode.DARK ? 'dark' : 'light' },
                  colors: [chartTokens.mahogany],
                  plotOptions: { bar: { columnWidth: '48%', borderRadius: 4 } },
                  dataLabels: { enabled: false },
                  xaxis: {
                    categories: dailyExpense.labels,
                    labels: { style: { colors: chartTokens.label, fontSize: '11px' } },
                    axisBorder: { color: chartTokens.grid },
                    axisTicks: { color: chartTokens.grid }
                  },
                  yaxis: {
                    labels: {
                      style: { colors: chartTokens.label, fontSize: '12px' },
                      formatter: (val: number) => `Rp ${formatCompactRupiah(val)}`
                    }
                  },
                  grid: { borderColor: chartTokens.grid, strokeDashArray: 4 },
                  tooltip: {
                    x: {
                      formatter: (_val: number, opts?: any) => {
                        const idx = opts?.dataPointIndex ?? 0;
                        return formatDateDisplay(dailyExpense.fullDates[idx] || '');
                      }
                    },
                    y: { formatter: (val: number) => formatRupiah(val) }
                  }
                }}
              />
            )}
          </FormSection>

          <FormSection
            title="Ringkasan & Saldo Dompet"
            subtitle={`Total saldo aktual gabungan: ${formatRupiah(metrics.totalWalletBalance)}`}
          >
            <Stack spacing={1.5}>
              {walletBreakdown.map((w) => (
                <Box
                  key={w.wallet}
                  sx={{
                    p: 1.5,
                    borderRadius: '8px',
                    border: '1px solid var(--color-black-400)',
                    bgcolor: 'var(--color-black-200)'
                  }}
                >
                  <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 0.75 }}>
                    <Stack direction="row" spacing={1} alignItems="center">
                      <IconWallet size={16} color={w.color || 'var(--color-mahogany-700)'} />
                      <Typography sx={{ fontSize: '0.875rem', fontWeight: 600, color: 'var(--color-text-primary)' }}>
                        {w.wallet}
                      </Typography>
                    </Stack>
                    <Typography
                      sx={{
                        fontSize: '0.875rem',
                        fontWeight: 700,
                        fontVariantNumeric: 'tabular-nums',
                        color: w.actualBalance < 0 ? 'var(--color-status-error-text)' : 'var(--color-text-primary)'
                      }}
                    >
                      Saldo: {formatRupiah(w.actualBalance)}
                    </Typography>
                  </Stack>
                  <Stack direction="row" justifyContent="space-between" sx={{ mb: 1 }}>
                    <Typography sx={{ fontSize: '0.75rem', color: 'var(--color-status-success-text)' }}>
                      Masuk: {formatRupiah(w.income)}
                    </Typography>
                    <Typography sx={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--color-status-error-text)' }}>
                      Keluar: {formatRupiah(w.expense)} ({w.count} tx)
                    </Typography>
                  </Stack>
                  <LippoLinearProgress label="Porsi Pengeluaran Periode" value={w.pct} minimal />
                </Box>
              ))}
            </Stack>
          </FormSection>
        </Box>
      </FormStack>
    </>
  );
}
