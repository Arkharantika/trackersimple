'use client';

import { useEffect, useState } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import CircularProgress from '@mui/material/CircularProgress';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';

import LippoDialog from 'ui-component/extended/LippoDialog';
import LippoAlert from 'ui-component/extended/LippoAlert';
import Field from 'ui-component/extended/Field';
import { useTracker } from 'contexts/TrackerContext';
import { formatCompactRupiah, formatNumericInput, formatRupiah, parseNumericInput } from 'lib/constants';

interface BudgetTargetModalProps {
  open: boolean;
  month: string;
  currentLimit: number;
  currentExpense: number;
  onSave: (limit: number) => Promise<void>;
  onClose: () => void;
}

export default function BudgetTargetModal({
  open,
  month,
  currentLimit,
  currentExpense,
  onSave,
  onClose
}: BudgetTargetModalProps) {
  const { presets } = useTracker();
  const [inputVal, setInputVal] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (open) {
      setInputVal(currentLimit > 0 ? formatNumericInput(currentLimit) : '');
      setError('');
    }
  }, [open, currentLimit]);

  const parsed = parseNumericInput(inputVal);
  const isDirty = parsed !== currentLimit;

  async function handleSave(limitToSave: number) {
    if (saving) return;
    setError('');
    setSaving(true);
    try {
      await onSave(limitToSave);
      onClose();
    } catch (err: any) {
      setError(err?.message || 'Gagal menyimpan target budget.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <LippoDialog
      open={open}
      onClose={onClose}
      title="Target Pengeluaran Bulanan"
      description={`Atur batas total pengeluaran keluarga untuk siklus ${month}.`}
      dirty={isDirty}
      loading={saving}
      actions={
        <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ width: '100%' }} spacing={1}>
          <Box>
            {currentLimit > 0 && (
              <Button variant="text" color="error" size="small" onClick={() => handleSave(0)} disabled={saving}>
                Hapus Target
              </Button>
            )}
          </Box>
          <Stack direction="row" spacing={1}>
            <Button variant="outlined" color="secondary" onClick={onClose} disabled={saving}>
              Batal
            </Button>
            <Button
              variant="contained"
              color="secondary"
              onClick={() => handleSave(parsed)}
              disabled={saving}
              startIcon={saving ? <CircularProgress size={14} color="inherit" /> : undefined}
            >
              {saving ? 'Menyimpan...' : 'Simpan Target'}
            </Button>
          </Stack>
        </Stack>
      }
    >
      <Stack spacing={2}>
        <Box
          sx={{
            p: 1.75,
            borderRadius: '8px',
            bgcolor: 'var(--color-black-200)',
            border: '1px solid var(--color-black-400)'
          }}
        >
          <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 0.75 }}>
            <Typography sx={{ fontSize: '0.75rem', color: 'var(--color-text-secondary)' }}>
              Pengeluaran Terpakai Saat Ini
            </Typography>
            <Typography sx={{ fontSize: '0.875rem', fontWeight: 600, color: 'var(--color-status-error-text)' }}>
              {formatRupiah(currentExpense)}
            </Typography>
          </Stack>
          <Stack direction="row" justifyContent="space-between" alignItems="center">
            <Typography sx={{ fontSize: '0.75rem', color: 'var(--color-text-secondary)' }}>Target Saat Ini</Typography>
            <Typography sx={{ fontSize: '0.875rem', fontWeight: 600, color: 'var(--color-text-primary)' }}>
              {currentLimit > 0 ? formatRupiah(currentLimit) : 'Belum diatur'}
            </Typography>
          </Stack>
        </Box>

        <Field
          label="Batas Pengeluaran Bulanan"
          prefix="Rp"
          value={inputVal}
          onChange={(e) => setInputVal(formatNumericInput(e.target.value))}
          inputProps={{ inputMode: 'numeric' }}
          placeholder="Contoh: 5.000.000"
          helperText="Kosongkan atau masukkan 0 untuk menghapus target."
        />

        <Box>
          <Typography sx={{ fontSize: '0.75rem', fontWeight: 500, color: 'var(--color-text-secondary)', mb: 1 }}>
            Preset Cepat
          </Typography>
          <Stack direction="row" flexWrap="wrap" gap={0.75}>
            {presets.budgetPresets.map((val) => {
              const selected = parsed === val;
              return (
                <Chip
                  key={val}
                  label={`Rp ${formatCompactRupiah(val)}`}
                  clickable
                  onClick={() => setInputVal(formatNumericInput(val))}
                  sx={{
                    bgcolor: selected ? 'var(--color-mahogany-300)' : 'var(--color-black-300)',
                    color: selected ? 'var(--color-mahogany-700)' : 'var(--color-text-primary)',
                    fontWeight: selected ? 600 : 500,
                    border: selected ? '1px solid var(--color-mahogany-500)' : '1px solid transparent'
                  }}
                />
              );
            })}
          </Stack>
        </Box>

        {error && <LippoAlert severity="error" title="Gagal menyimpan" description={error} />}
      </Stack>
    </LippoDialog>
  );
}
