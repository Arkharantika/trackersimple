'use client';

import { useEffect, useMemo, useState } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import CircularProgress from '@mui/material/CircularProgress';
import { CalendarBlank as IconCalendar } from '@phosphor-icons/react';

import LippoDialog from 'ui-component/extended/LippoDialog';
import LippoAlert from 'ui-component/extended/LippoAlert';
import {
  formatDateDisplay,
  getCurrentCycleMonth,
  getCycleDateRange,
  getMonthFullLabel,
  normalizeCycleStartDay
} from 'lib/constants';

const PRESET_DAYS = [
  { day: 1, label: 'Tgl 1', desc: 'Kalender normal' },
  { day: 25, label: 'Tgl 25', desc: 'Gajian tgl 25' },
  { day: 26, label: 'Tgl 26', desc: 'Gajian tgl 26' },
  { day: 28, label: 'Tgl 28', desc: 'Akhir bulan' }
];

interface SettingsModalProps {
  open: boolean;
  cycleStartDay: number;
  onSave: (day: number) => Promise<void>;
  onClose: () => void;
}

export default function SettingsModal({ open, cycleStartDay, onSave, onClose }: SettingsModalProps) {
  const [selectedDay, setSelectedDay] = useState<number>(normalizeCycleStartDay(cycleStartDay));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (open) {
      setSelectedDay(normalizeCycleStartDay(cycleStartDay));
      setError('');
    }
  }, [open, cycleStartDay]);

  const preview = useMemo(() => {
    const activeMonth = getCurrentCycleMonth(selectedDay);
    const activeRange = getCycleDateRange(activeMonth, selectedDay);
    const febRange = getCycleDateRange('2026-02', selectedDay);
    return {
      activeMonthLabel: getMonthFullLabel(activeMonth),
      activeRangeText: `${formatDateDisplay(activeRange.startDate)} – ${formatDateDisplay(activeRange.endDate)}`,
      febRangeText: `${formatDateDisplay(febRange.startDate)} – ${formatDateDisplay(febRange.endDate)}`
    };
  }, [selectedDay]);

  const isDirty = selectedDay !== normalizeCycleStartDay(cycleStartDay);

  async function handleSubmit() {
    if (saving) return;
    setSaving(true);
    setError('');
    try {
      await onSave(selectedDay);
      onClose();
    } catch (err: any) {
      setError(err?.message || 'Gagal menyimpan pengaturan.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <LippoDialog
      open={open}
      onClose={onClose}
      title="Pengaturan Awal Bulan"
      description="Tentukan tanggal mulai siklus keuangan bulanan keluarga (mis. tanggal gajian). Disinkronkan ke semua perangkat via MongoDB."
      dirty={isDirty}
      loading={saving}
      actions={
        <>
          <Button variant="outlined" color="secondary" onClick={onClose} disabled={saving}>
            Batal
          </Button>
          <Button
            variant="contained"
            color="secondary"
            onClick={handleSubmit}
            disabled={saving}
            startIcon={saving ? <CircularProgress size={14} color="inherit" /> : undefined}
          >
            {saving ? 'Menyimpan...' : `Simpan (Awal Tgl ${selectedDay})`}
          </Button>
        </>
      }
    >
      <Stack spacing={2.5}>
        {/* Preset Cepat */}
        <Box>
          <Typography sx={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--color-text-secondary)', mb: 1 }}>
            Pilihan Cepat
          </Typography>
          <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'repeat(2, 1fr)', sm: 'repeat(4, 1fr)' }, gap: 1 }}>
            {PRESET_DAYS.map((p) => {
              const active = selectedDay === p.day;
              return (
                <Box
                  key={p.day}
                  component="button"
                  type="button"
                  onClick={() => setSelectedDay(p.day)}
                  sx={{
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'flex-start',
                    gap: '2px',
                    p: '10px 12px',
                    borderRadius: '8px',
                    cursor: 'pointer',
                    textAlign: 'left',
                    border: `1px solid ${active ? 'var(--color-mahogany-700)' : 'var(--color-black-400)'}`,
                    bgcolor: active ? 'var(--color-mahogany-200)' : 'var(--color-background-primary)',
                    color: active ? 'var(--color-mahogany-700)' : 'var(--color-text-primary)',
                    transition: 'all .15s ease',
                    '&:hover': { borderColor: 'var(--color-mahogany-500)' }
                  }}
                >
                  <Typography sx={{ fontSize: '0.875rem', fontWeight: 600, color: 'inherit' }}>{p.label}</Typography>
                  <Typography sx={{ fontSize: '0.75rem', color: 'var(--color-text-secondary)' }}>{p.desc}</Typography>
                </Box>
              );
            })}
          </Box>
        </Box>

        {/* Grid Tanggal 1–31 */}
        <Box>
          <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 1 }}>
            <Typography sx={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--color-text-secondary)' }}>
              Atau Pilih Tanggal Spesifik (1 – 31)
            </Typography>
            <Chip
              size="small"
              icon={<IconCalendar size={14} />}
              label={`Mulai Tgl ${selectedDay}`}
              sx={{
                bgcolor: 'var(--color-mahogany-300)',
                color: 'var(--color-mahogany-700)',
                fontWeight: 600
              }}
            />
          </Stack>
          <Box
            role="radiogroup"
            aria-label="Pilih tanggal awal bulan"
            sx={{ display: 'grid', gridTemplateColumns: 'repeat(7, minmax(0, 1fr))', gap: '6px' }}
          >
            {Array.from({ length: 31 }, (_, i) => i + 1).map((d) => {
              const active = selectedDay === d;
              return (
                <Box
                  key={d}
                  component="button"
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => setSelectedDay(d)}
                  sx={{
                    height: 36,
                    borderRadius: '6px',
                    border: `1px solid ${active ? 'var(--color-mahogany-700)' : 'var(--color-black-400)'}`,
                    bgcolor: active ? 'var(--lippo-solid-mahogany, var(--color-mahogany-700))' : 'var(--color-background-primary)',
                    color: active ? 'var(--color-primary-white)' : 'var(--color-text-primary)',
                    fontSize: '0.8125rem',
                    fontWeight: active ? 600 : 500,
                    cursor: 'pointer',
                    transition: 'all .12s ease',
                    '&:hover': {
                      borderColor: 'var(--color-mahogany-500)',
                      bgcolor: active ? 'var(--lippo-solid-mahogany, var(--color-mahogany-700))' : 'var(--color-mahogany-200)'
                    }
                  }}
                >
                  {d}
                </Box>
              );
            })}
          </Box>
        </Box>

        {/* Preview Siklus */}
        <Box
          sx={{
            p: 2,
            borderRadius: '8px',
            bgcolor: 'var(--color-black-200)',
            border: '1px solid var(--color-black-400)'
          }}
        >
          <Stack spacing={1}>
            <Stack direction="row" justifyContent="space-between" alignItems="center" flexWrap="wrap" gap={1}>
              <Typography sx={{ fontSize: '0.75rem', color: 'var(--color-text-secondary)' }}>
                Periode Aktif ({preview.activeMonthLabel})
              </Typography>
              <Typography sx={{ fontSize: '0.875rem', fontWeight: 600, color: 'var(--color-mahogany-700)' }}>
                {preview.activeRangeText}
              </Typography>
            </Stack>
            {selectedDay >= 29 && (
              <Stack direction="row" justifyContent="space-between" alignItems="center" flexWrap="wrap" gap={1}>
                <Typography sx={{ fontSize: '0.75rem', color: 'var(--color-text-secondary)' }}>
                  Penyesuaian Bulan Pendek (Februari)
                </Typography>
                <Typography sx={{ fontSize: '0.8125rem', fontWeight: 500, color: 'var(--color-text-primary)' }}>
                  {preview.febRangeText}
                </Typography>
              </Stack>
            )}
            <Typography sx={{ fontSize: '0.75rem', color: 'var(--color-text-secondary)', pt: 0.5 }}>
              {selectedDay === 1
                ? 'Menggunakan bulan kalender standar (tanggal 1 s/d akhir bulan).'
                : selectedDay >= 15
                  ? `Siklus gajian akhir bulan: periode bulanan dimulai tgl ${selectedDay} bulan sebelumnya hingga H-1 tgl ${selectedDay} bulan berjalan.`
                  : `Periode bulanan dimulai tgl ${selectedDay} bulan berjalan hingga H-1 tgl ${selectedDay} bulan berikutnya.`}
            </Typography>
          </Stack>
        </Box>

        {error && <LippoAlert severity="error" title="Gagal menyimpan" description={error} />}
      </Stack>
    </LippoDialog>
  );
}
