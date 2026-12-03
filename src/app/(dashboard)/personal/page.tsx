'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import Avatar from '@mui/material/Avatar';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import CircularProgress from '@mui/material/CircularProgress';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import {
  ArrowRight as IconArrowRight,
  CalendarBlank as IconCalendar,
  Handshake as IconDebt,
  PiggyBank as IconPiggy,
  Repeat as IconRepeat,
  UserCircle as IconUserCircle,
  Wallet as IconWallet
} from '@phosphor-icons/react';

import PageHeader from 'ui-component/extended/PageHeader';
import { FormSection, FormStack } from 'ui-component/extended/FormLayout';
import Field from 'ui-component/extended/Field';
import StatusPill from 'ui-component/extended/StatusPill';
import LippoAlert from 'ui-component/extended/LippoAlert';
import EmptyState from 'ui-component/extended/EmptyState';
import { LippoLinearProgress } from 'ui-component/extended/LippoProgress';
import { useTracker } from 'contexts/TrackerContext';
import {
  RangeMode,
  StatusPillType,
  formatCompactRupiah,
  formatDateDisplay,
  formatRupiah,
  getMonthFullLabel,
  getTodayDate,
  shiftDateDays
} from 'lib/constants';

type PersonalPreset = 'month' | '30d' | '90d' | 'all' | 'custom';

interface PersonCardItem {
  key: string;
  slug: string;
  userId: string;
  label: string;
  role: string;
  isAdmin: boolean;
  active: boolean;
  statusType: StatusPillType;
  income: number;
  expense: number;
  transfer: number;
  balance: number;
  savingRate: number;
  txCount: number;
  expenseCount: number;
  incomeCount: number;
  avgExpenseTx: number;
  expenseSharePct: number;
  topCategory: string;
  topCategoryAmount: number;
  favoriteWallet: string;
  totalTxAllTime: number;
  lastTxDate: string;
  goalsCount: number;
  goalsTotalSaved: number;
  openPayableCount: number;
  openPayableAmount: number;
  openReceivableCount: number;
  openReceivableAmount: number;
  recurringCount: number;
}

interface PersonalListPayload {
  month: string;
  cycleStartDay: number;
  cycleRange: { startDate: string; endDate: string };
  rangeMode: RangeMode;
  startDate: string;
  endDate: string;
  summary: {
    peopleCount: number;
    totalIncome: number;
    totalExpense: number;
    totalBalance: number;
    totalTxCount: number;
  };
  people: PersonCardItem[];
}

function getInitials(name: string): string {
  const parts = String(name || 'U')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return 'U';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

const PRESETS: { id: PersonalPreset; label: string }[] = [
  { id: 'month', label: 'Bulan Dipilih' },
  { id: '30d', label: '30 Hari' },
  { id: '90d', label: '90 Hari' },
  { id: 'all', label: 'Semua Waktu' }
];

export default function PersonalListPage() {
  const {
    currentUser,
    month: ctxMonth,
    cycleRange: ctxCycleRange,
    rangeMode: ctxRangeMode,
    rangeStart: ctxRangeStart,
    rangeEnd: ctxRangeEnd
  } = useTracker();

  const [preset, setPreset] = useState<PersonalPreset>(() =>
    ctxRangeMode === 'all' ? 'all' : ctxRangeMode === 'custom' ? 'custom' : 'month'
  );
  const [rangeMode, setRangeMode] = useState<RangeMode>(ctxRangeMode);
  const [startDate, setStartDate] = useState<string>(ctxRangeStart || ctxCycleRange.startDate);
  const [endDate, setEndDate] = useState<string>(ctxRangeEnd || ctxCycleRange.endDate);

  const [data, setData] = useState<PersonalListPayload | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string>('');
  const [reloadNonce, setReloadNonce] = useState<number>(0);

  const prevCtxMonthRef = useRef<string>(ctxMonth);
  useEffect(() => {
    if (prevCtxMonthRef.current !== ctxMonth) {
      prevCtxMonthRef.current = ctxMonth;
      setPreset('month');
      setRangeMode('month');
      setStartDate(ctxCycleRange.startDate);
      setEndDate(ctxCycleRange.endDate);
    }
  }, [ctxMonth, ctxCycleRange.startDate, ctxCycleRange.endDate]);

  useEffect(() => {
    if (rangeMode === 'month') {
      setStartDate(ctxCycleRange.startDate);
      setEndDate(ctxCycleRange.endDate);
    }
  }, [rangeMode, ctxCycleRange.startDate, ctxCycleRange.endDate]);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError('');

    const params = new URLSearchParams();
    params.set('month', ctxMonth);
    params.set('rangeMode', rangeMode);
    if (rangeMode === 'custom') {
      if (startDate) params.set('startDate', startDate);
      if (endDate) params.set('endDate', endDate);
    }

    fetch(`/api/personal?${params.toString()}`, {
      signal: controller.signal,
      cache: 'no-store'
    })
      .then(async (res) => {
        const json = await res.json();
        if (!res.ok) throw new Error(json?.error || 'Gagal memuat daftar data per person.');
        return json as PersonalListPayload;
      })
      .then((payload) => {
        setData(payload);
        setLoading(false);
      })
      .catch((err) => {
        if (err?.name === 'AbortError') return;
        setError(err?.message || 'Gagal memuat daftar data per person.');
        setLoading(false);
      });

    return () => controller.abort();
  }, [ctxMonth, rangeMode, startDate, endDate, reloadNonce]);

  const handleSelectPreset = useCallback(
    (nextPreset: PersonalPreset) => {
      setPreset(nextPreset);
      const today = getTodayDate();
      if (nextPreset === 'month') {
        setRangeMode('month');
        setStartDate(ctxCycleRange.startDate);
        setEndDate(ctxCycleRange.endDate);
      } else if (nextPreset === '30d') {
        setRangeMode('custom');
        setStartDate(shiftDateDays(today, -29));
        setEndDate(today);
      } else if (nextPreset === '90d') {
        setRangeMode('custom');
        setStartDate(shiftDateDays(today, -89));
        setEndDate(today);
      } else if (nextPreset === 'all') {
        setRangeMode('all');
        setStartDate('');
        setEndDate('');
      }
    },
    [ctxCycleRange.startDate, ctxCycleRange.endDate]
  );

  const handleStartDateChange = useCallback(
    (val: string) => {
      setPreset('custom');
      setRangeMode('custom');
      setStartDate(val);
      if (val && endDate && val > endDate) setEndDate(val);
      else if (val && !endDate) setEndDate(getTodayDate());
    },
    [endDate]
  );

  const handleEndDateChange = useCallback(
    (val: string) => {
      setPreset('custom');
      setRangeMode('custom');
      setEndDate(val);
      if (val && startDate && val < startDate) setStartDate(val);
      else if (val && !startDate) setStartDate(val);
    },
    [startDate]
  );

  const myProfile = useMemo(() => {
    if (!currentUser || !data?.people) return null;
    return data.people.find((p) => p.userId === currentUser.id) || null;
  }, [currentUser, data?.people]);

  const periodSubtitle = useMemo(() => {
    if (rangeMode === 'all') return 'Semua Waktu';
    if (rangeMode === 'custom' && startDate && endDate) {
      return `${formatDateDisplay(startDate)} – ${formatDateDisplay(endDate)}`;
    }
    return `${getMonthFullLabel(ctxMonth)} (${formatDateDisplay(ctxCycleRange.startDate)} – ${formatDateDisplay(ctxCycleRange.endDate)})`;
  }, [rangeMode, startDate, endDate, ctxMonth, ctxCycleRange]);

  return (
    <>
      <PageHeader
        title="Data Per Person"
        description={`Pilih anggota / user untuk melihat halaman khusus lengkap (transaksi, analitik, tabungan, hutang & rutin) — ${periodSubtitle}`}
        actions={
          myProfile ? (
            <Button
              component={Link}
              href={`/personal/${myProfile.slug}`}
              size="small"
              variant="contained"
              color="secondary"
              startIcon={<IconUserCircle size={16} />}
            >
              Buka Halaman Saya
            </Button>
          ) : undefined
        }
      />

      <FormStack>
        {/* Filter Periode */}
        <FormSection
          title="Periode Ringkasan"
          subtitle="Atur rentang waktu untuk membandingkan aktivitas keuangan tiap anggota."
          actions={
            loading && data ? (
              <Stack direction="row" spacing={0.75} alignItems="center">
                <CircularProgress size={14} />
                <Typography sx={{ fontSize: '0.75rem', color: 'var(--color-text-secondary)' }}>Memuat...</Typography>
              </Stack>
            ) : undefined
          }
        >
          <Box
            sx={{
              display: 'grid',
              gap: 1.5,
              gridTemplateColumns: { xs: '1fr', lg: '1fr auto' },
              alignItems: 'end'
            }}
          >
            <Box sx={{ minWidth: 0 }}>
              <Stack direction="row" spacing={0.75} alignItems="center" sx={{ mb: 0.75 }}>
                <IconCalendar size={14} color="var(--color-text-secondary)" />
                <Typography sx={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--color-text-secondary)' }}>
                  Preset Periode
                </Typography>
              </Stack>
              <Stack direction="row" flexWrap="wrap" gap={0.75}>
                {PRESETS.map((opt) => {
                  const active = preset === opt.id;
                  return (
                    <Chip
                      key={opt.id}
                      size="small"
                      label={opt.label}
                      clickable
                      onClick={() => handleSelectPreset(opt.id)}
                      sx={{
                        fontWeight: active ? 700 : 500,
                        fontSize: '0.75rem',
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
            </Box>

            <Box
              sx={{
                display: 'grid',
                gap: 1.25,
                gridTemplateColumns: { xs: 'repeat(2, minmax(0, 1fr))', sm: '165px 165px' },
                alignItems: 'end'
              }}
            >
              <Field
                size="small"
                label="Dari Tanggal"
                inputType="date"
                value={rangeMode === 'all' ? '' : startDate}
                onChange={(e) => handleStartDateChange(e.target.value)}
              />
              <Field
                size="small"
                label="Sampai Tanggal"
                inputType="date"
                value={rangeMode === 'all' ? '' : endDate}
                onChange={(e) => handleEndDateChange(e.target.value)}
              />
            </Box>
          </Box>
        </FormSection>

        {error && (
          <LippoAlert
            severity="error"
            title="Gagal memuat daftar person"
            description={error}
            action={
              <Button size="small" variant="outlined" onClick={() => setReloadNonce((n) => n + 1)}>
                Coba Lagi
              </Button>
            }
          />
        )}

        {loading && !data ? (
          <Box sx={{ py: 8, display: 'grid', placeItems: 'center', gap: 1.5 }}>
            <CircularProgress size={32} />
            <Typography sx={{ fontSize: '0.875rem', color: 'var(--color-text-secondary)' }}>
              Memuat profil keuangan anggota...
            </Typography>
          </Box>
        ) : data ? (
          <>
            {/* 4 Ringkasan Gabungan */}
            <Box
              sx={{
                display: 'grid',
                gap: { xs: 1.25, sm: 2 },
                gridTemplateColumns: { xs: 'repeat(2, minmax(0, 1fr))', md: 'repeat(4, minmax(0, 1fr))' }
              }}
            >
              <Box
                sx={{
                  p: { xs: 1.5, sm: 2 },
                  borderRadius: '10px',
                  bgcolor: 'var(--color-background-primary)',
                  border: '1px solid var(--color-black-400)',
                  minWidth: 0
                }}
              >
                <Typography sx={{ fontSize: '0.75rem', color: 'var(--color-text-secondary)' }}>
                  Total Anggota / Person
                </Typography>
                <Typography
                  sx={{
                    fontSize: { xs: '1.125rem', sm: '1.25rem' },
                    fontWeight: 700,
                    mt: 0.5,
                    color: 'var(--color-text-primary)'
                  }}
                >
                  {data.summary.peopleCount} Orang
                </Typography>
              </Box>
              <Box
                sx={{
                  p: { xs: 1.5, sm: 2 },
                  borderRadius: '10px',
                  bgcolor: 'var(--color-background-primary)',
                  border: '1px solid var(--color-black-400)',
                  minWidth: 0
                }}
              >
                <Typography sx={{ fontSize: '0.75rem', color: 'var(--color-text-secondary)' }}>
                  Pemasukan Gabungan
                </Typography>
                <Typography
                  sx={{
                    fontSize: { xs: '1rem', sm: '1.25rem' },
                    fontWeight: 700,
                    mt: 0.5,
                    color: 'var(--color-status-success-text)',
                    fontVariantNumeric: 'tabular-nums',
                    wordBreak: 'break-word'
                  }}
                >
                  {formatRupiah(data.summary.totalIncome)}
                </Typography>
              </Box>
              <Box
                sx={{
                  p: { xs: 1.5, sm: 2 },
                  borderRadius: '10px',
                  bgcolor: 'var(--color-background-primary)',
                  border: '1px solid var(--color-black-400)',
                  minWidth: 0
                }}
              >
                <Typography sx={{ fontSize: '0.75rem', color: 'var(--color-text-secondary)' }}>
                  Pengeluaran Gabungan
                </Typography>
                <Typography
                  sx={{
                    fontSize: { xs: '1rem', sm: '1.25rem' },
                    fontWeight: 700,
                    mt: 0.5,
                    color: 'var(--color-status-error-text)',
                    fontVariantNumeric: 'tabular-nums',
                    wordBreak: 'break-word'
                  }}
                >
                  {formatRupiah(data.summary.totalExpense)}
                </Typography>
              </Box>
              <Box
                sx={{
                  p: { xs: 1.5, sm: 2 },
                  borderRadius: '10px',
                  bgcolor: 'var(--color-background-primary)',
                  border: '1px solid var(--color-black-400)',
                  minWidth: 0
                }}
              >
                <Typography sx={{ fontSize: '0.75rem', color: 'var(--color-text-secondary)' }}>
                  Aktivitas Periode
                </Typography>
                <Typography
                  sx={{
                    fontSize: { xs: '1.125rem', sm: '1.25rem' },
                    fontWeight: 700,
                    mt: 0.5,
                    color: 'var(--color-text-primary)'
                  }}
                >
                  {data.summary.totalTxCount} Transaksi
                </Typography>
              </Box>
            </Box>

            {/* Daftar Kartu Person */}
            <FormSection
              title="Daftar User & Anggota Keluarga"
              subtitle="Klik salah satu kartu untuk membuka halaman khusus user beserta seluruh transaksi, analitik, saving, hutang, dan jadwal rutinnya."
            >
              {data.people.length === 0 ? (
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
                      <IconUserCircle size={28} />
                    </Box>
                  }
                  title="Belum ada data anggota"
                  description="Tambahkan user pada menu Manajemen User atau catat transaksi terlebih dahulu."
                />
              ) : (
                <Box
                  sx={{
                    display: 'grid',
                    gap: 2,
                    gridTemplateColumns: {
                      xs: '1fr',
                      md: 'repeat(2, minmax(0, 1fr))',
                      xl: 'repeat(3, minmax(0, 1fr))'
                    }
                  }}
                >
                  {data.people.map((person) => {
                    const isMe = Boolean(currentUser && person.userId === currentUser.id);
                    const detailHref = `/personal/${person.slug}`;

                    return (
                      <Box
                        key={person.key}
                        sx={{
                          p: 2,
                          borderRadius: '12px',
                          border: `1px solid ${isMe ? 'var(--color-mahogany-700)' : 'var(--color-black-400)'}`,
                          bgcolor: 'var(--color-black-200)',
                          display: 'flex',
                          flexDirection: 'column',
                          gap: 1.5,
                          minWidth: 0,
                          transition: 'border-color 0.15s ease, transform 0.15s ease',
                          '&:hover': {
                            borderColor: 'var(--color-mahogany-700)'
                          }
                        }}
                      >
                        {/* Identitas Person */}
                        <Stack direction="row" spacing={1.5} alignItems="center" sx={{ minWidth: 0 }}>
                          <Avatar
                            sx={{
                              width: 44,
                              height: 44,
                              bgcolor: isMe ? 'var(--color-mahogany-700)' : 'var(--color-mahogany-200)',
                              color: isMe ? '#FFFFFF' : 'var(--color-mahogany-800)',
                              fontWeight: 700,
                              fontSize: '0.9375rem',
                              flexShrink: 0
                            }}
                          >
                            {getInitials(person.label)}
                          </Avatar>
                          <Box sx={{ minWidth: 0, flex: 1 }}>
                            <Stack direction="row" spacing={0.75} alignItems="center" flexWrap="wrap">
                              <Typography
                                noWrap
                                sx={{
                                  fontSize: '0.95rem',
                                  fontWeight: 700,
                                  color: 'var(--color-text-primary)',
                                  maxWidth: '100%'
                                }}
                              >
                                {person.label}
                              </Typography>
                              {isMe && (
                                <Chip
                                  size="small"
                                  label="Anda"
                                  sx={{
                                    height: 20,
                                    fontSize: '0.68rem',
                                    fontWeight: 700,
                                    bgcolor: 'var(--color-mahogany-700)',
                                    color: '#FFFFFF'
                                  }}
                                />
                              )}
                            </Stack>
                            <Stack direction="row" spacing={0.75} alignItems="center" flexWrap="wrap" sx={{ mt: 0.5 }}>
                              <StatusPill label={person.role} type={person.statusType} />
                              <Typography sx={{ fontSize: '0.75rem', color: 'var(--color-text-secondary)' }}>
                                {person.txCount} tx periode • {person.totalTxAllTime} total
                              </Typography>
                            </Stack>
                          </Box>
                        </Stack>

                        {/* Angka Keuangan Periode */}
                        <Box
                          sx={{
                            p: 1.5,
                            borderRadius: '8px',
                            bgcolor: 'var(--color-background-primary)',
                            border: '1px solid var(--color-black-400)',
                            display: 'grid',
                            gap: 0.75
                          }}
                        >
                          <Stack direction="row" justifyContent="space-between" alignItems="center">
                            <Typography sx={{ fontSize: '0.8125rem', color: 'var(--color-text-secondary)' }}>
                              Pemasukan
                            </Typography>
                            <Typography
                              sx={{
                                fontSize: '0.875rem',
                                fontWeight: 700,
                                color: 'var(--color-status-success-text)',
                                fontVariantNumeric: 'tabular-nums'
                              }}
                            >
                              {formatRupiah(person.income)}
                            </Typography>
                          </Stack>
                          <Stack direction="row" justifyContent="space-between" alignItems="center">
                            <Typography sx={{ fontSize: '0.8125rem', color: 'var(--color-text-secondary)' }}>
                              Pengeluaran
                            </Typography>
                            <Typography
                              sx={{
                                fontSize: '0.9375rem',
                                fontWeight: 700,
                                color: 'var(--color-status-error-text)',
                                fontVariantNumeric: 'tabular-nums'
                              }}
                            >
                              {formatRupiah(person.expense)}
                            </Typography>
                          </Stack>
                          <Stack
                            direction="row"
                            justifyContent="space-between"
                            alignItems="center"
                            sx={{ pt: 0.75, borderTop: '1px dashed var(--color-black-400)' }}
                          >
                            <Typography sx={{ fontSize: '0.8125rem', fontWeight: 600, color: 'var(--color-text-primary)' }}>
                              Selisih Bersih
                            </Typography>
                            <Typography
                              sx={{
                                fontSize: '0.875rem',
                                fontWeight: 700,
                                color:
                                  person.balance < 0
                                    ? 'var(--color-status-error-text)'
                                    : 'var(--color-text-primary)',
                                fontVariantNumeric: 'tabular-nums'
                              }}
                            >
                              {formatRupiah(person.balance)}
                            </Typography>
                          </Stack>
                        </Box>

                        <LippoLinearProgress label="Porsi Pengeluaran Keluarga" value={person.expenseSharePct} />

                        {/* Info Tambahan & Modul Terkait */}
                        <Stack spacing={0.5}>
                          <Stack direction="row" justifyContent="space-between" spacing={1}>
                            <Typography sx={{ fontSize: '0.75rem', color: 'var(--color-text-secondary)' }}>
                              Kategori terbesar
                            </Typography>
                            <Typography
                              noWrap
                              sx={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--color-text-primary)' }}
                            >
                              {person.topCategory}
                              {person.topCategoryAmount > 0 ? ` (${formatCompactRupiah(person.topCategoryAmount)})` : ''}
                            </Typography>
                          </Stack>
                          <Stack direction="row" justifyContent="space-between" spacing={1}>
                            <Typography sx={{ fontSize: '0.75rem', color: 'var(--color-text-secondary)' }}>
                              Dompet favorit
                            </Typography>
                            <Stack direction="row" spacing={0.5} alignItems="center">
                              <IconWallet size={13} color="var(--color-text-secondary)" />
                              <Typography
                                noWrap
                                sx={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--color-text-primary)' }}
                              >
                                {person.favoriteWallet}
                              </Typography>
                            </Stack>
                          </Stack>
                          {person.lastTxDate && (
                            <Stack direction="row" justifyContent="space-between" spacing={1}>
                              <Typography sx={{ fontSize: '0.75rem', color: 'var(--color-text-secondary)' }}>
                                Transaksi terakhir
                              </Typography>
                              <Typography sx={{ fontSize: '0.75rem', color: 'var(--color-text-primary)' }}>
                                {formatDateDisplay(person.lastTxDate)}
                              </Typography>
                            </Stack>
                          )}
                        </Stack>

                        {/* Badges Modul Terkait (Saving / Hutang / Rutin) */}
                        {(person.goalsCount > 0 ||
                          person.openPayableCount > 0 ||
                          person.openReceivableCount > 0 ||
                          person.recurringCount > 0) && (
                          <Stack direction="row" flexWrap="wrap" gap={0.625}>
                            {person.goalsCount > 0 && (
                              <Chip
                                size="small"
                                icon={<IconPiggy size={13} />}
                                label={`${person.goalsCount} Saving (${formatCompactRupiah(person.goalsTotalSaved)})`}
                                sx={{
                                  height: 22,
                                  fontSize: '0.7rem',
                                  bgcolor: 'var(--color-background-primary)',
                                  border: '1px solid var(--color-black-400)',
                                  color: 'var(--color-text-primary)'
                                }}
                              />
                            )}
                            {person.openPayableCount > 0 && (
                              <Chip
                                size="small"
                                icon={<IconDebt size={13} />}
                                label={`${person.openPayableCount} Hutang (${formatCompactRupiah(person.openPayableAmount)})`}
                                sx={{
                                  height: 22,
                                  fontSize: '0.7rem',
                                  bgcolor: 'var(--color-background-primary)',
                                  border: '1px solid var(--color-black-400)',
                                  color: 'var(--color-status-error-text)'
                                }}
                              />
                            )}
                            {person.openReceivableCount > 0 && (
                              <Chip
                                size="small"
                                icon={<IconDebt size={13} />}
                                label={`${person.openReceivableCount} Piutang`}
                                sx={{
                                  height: 22,
                                  fontSize: '0.7rem',
                                  bgcolor: 'var(--color-background-primary)',
                                  border: '1px solid var(--color-black-400)',
                                  color: 'var(--color-status-success-text)'
                                }}
                              />
                            )}
                            {person.recurringCount > 0 && (
                              <Chip
                                size="small"
                                icon={<IconRepeat size={13} />}
                                label={`${person.recurringCount} Rutin`}
                                sx={{
                                  height: 22,
                                  fontSize: '0.7rem',
                                  bgcolor: 'var(--color-background-primary)',
                                  border: '1px solid var(--color-black-400)',
                                  color: 'var(--color-text-primary)'
                                }}
                              />
                            )}
                          </Stack>
                        )}

                        <Box sx={{ mt: 'auto', pt: 0.5 }}>
                          <Button
                            component={Link}
                            href={detailHref}
                            fullWidth
                            size="small"
                            variant="contained"
                            color="secondary"
                            endIcon={<IconArrowRight size={15} />}
                          >
                            Lihat Detail & Semua Data
                          </Button>
                        </Box>
                      </Box>
                    );
                  })}
                </Box>
              )}
            </FormSection>
          </>
        ) : null}
      </FormStack>
    </>
  );
}
