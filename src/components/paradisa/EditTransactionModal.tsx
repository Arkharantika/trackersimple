'use client';

import { useEffect, useState } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import CircularProgress from '@mui/material/CircularProgress';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';

import LippoDialog from 'ui-component/extended/LippoDialog';
import LippoAlert from 'ui-component/extended/LippoAlert';
import Field from 'ui-component/extended/Field';
import { FormRow } from 'ui-component/extended/FormLayout';
import {
  CATEGORIES,
  ROLES,
  RoleId,
  Transaction,
  TxType,
  WALLETS,
  formatNumericInput,
  normalizeRole,
  normalizeWallet,
  parseNumericInput
} from 'lib/constants';

interface EditTransactionModalProps {
  transaction: Transaction | null;
  onSave: (
    id: string,
    payload: {
      type: TxType;
      amount: number;
      category: string;
      date: string;
      note: string;
      role: RoleId;
      wallet: string;
      createdBy: string;
    }
  ) => Promise<void>;
  onClose: () => void;
}

export default function EditTransactionModal({ transaction, onSave, onClose }: EditTransactionModalProps) {
  const [type, setType] = useState<TxType>('expense');
  const [amountInput, setAmountInput] = useState('');
  const [category, setCategory] = useState(CATEGORIES.expense[0]);
  const [date, setDate] = useState('');
  const [role, setRole] = useState<RoleId>('Suami');
  const [wallet, setWallet] = useState(WALLETS[0]);
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!transaction) return;
    setType(transaction.type === 'income' ? 'income' : 'expense');
    setAmountInput(formatNumericInput(transaction.amount));
    setCategory(transaction.category || CATEGORIES.expense[0]);
    setDate(transaction.date || '');
    setRole(normalizeRole(transaction.role, 'Suami'));
    setWallet(normalizeWallet(transaction.wallet));
    setNote(transaction.note || '');
    setError('');
  }, [transaction]);

  const isDirty = Boolean(
    transaction &&
      (type !== transaction.type ||
        parseNumericInput(amountInput) !== transaction.amount ||
        category !== transaction.category ||
        date !== transaction.date ||
        role !== transaction.role ||
        wallet !== transaction.wallet ||
        note.trim() !== (transaction.note || '').trim())
  );

  function handleTypeChange(nextType: TxType) {
    setType(nextType);
    const list = CATEGORIES[nextType];
    if (!list.includes(category)) {
      setCategory(list[0]);
    }
  }

  async function handleSubmit() {
    if (!transaction || saving) return;
    const amount = parseNumericInput(amountInput);
    if (amount <= 0) {
      setError('Nominal harus lebih dari 0.');
      return;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      setError('Pilih tanggal yang valid.');
      return;
    }

    setError('');
    setSaving(true);
    try {
      await onSave(transaction.id, {
        type,
        amount,
        category,
        date,
        note: note.trim(),
        role,
        wallet,
        createdBy: role
      });
    } catch (err: any) {
      setError(err?.message || 'Gagal memperbarui transaksi.');
    } finally {
      setSaving(false);
    }
  }

  const categoryOptions = CATEGORIES[type].map((c) => ({ value: c, label: c }));
  if (category && !CATEGORIES[type].includes(category)) {
    categoryOptions.unshift({ value: category, label: category });
  }

  return (
    <LippoDialog
      open={Boolean(transaction)}
      onClose={onClose}
      title="Edit Transaksi"
      description="Ubah detail transaksi. Perubahan akan langsung disinkronkan ke MongoDB."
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
            {saving ? 'Menyimpan...' : 'Simpan Perubahan'}
          </Button>
        </>
      }
    >
      <Stack spacing={2}>
        {/* Tipe Transaksi */}
        <Box>
          <Typography sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'var(--color-text-primary)', mb: 0.75 }}>
            Tipe Transaksi
          </Typography>
          <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 1 }}>
            {(
              [
                ['expense', 'Pengeluaran', 'var(--color-accent-coral-background-fill)', 'var(--color-status-error-text)'],
                ['income', 'Pemasukan', 'var(--color-accent-green-background-fill)', 'var(--color-status-success-text)']
              ] as const
            ).map(([key, label, activeBg, activeFg]) => {
              const active = type === key;
              return (
                <Box
                  key={key}
                  component="button"
                  type="button"
                  onClick={() => handleTypeChange(key)}
                  sx={{
                    height: 40,
                    borderRadius: '8px',
                    cursor: 'pointer',
                    fontSize: '0.875rem',
                    fontWeight: 600,
                    border: `1px solid ${active ? activeFg : 'var(--color-black-400)'}`,
                    bgcolor: active ? activeBg : 'transparent',
                    color: active ? activeFg : 'var(--color-text-secondary)',
                    transition: 'all .15s ease'
                  }}
                >
                  {label}
                </Box>
              );
            })}
          </Box>
        </Box>

        {/* Role Pengisi */}
        <Box>
          <Typography sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'var(--color-text-primary)', mb: 0.75 }}>
            Diisi Oleh (Anggota Keluarga)
          </Typography>
          <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 1 }}>
            {ROLES.map((r) => {
              const active = role === r.id;
              return (
                <Box
                  key={r.id}
                  component="button"
                  type="button"
                  onClick={() => setRole(r.id)}
                  sx={{
                    height: 38,
                    borderRadius: '8px',
                    cursor: 'pointer',
                    fontSize: '0.875rem',
                    fontWeight: active ? 600 : 500,
                    border: `1px solid ${active ? r.border : 'var(--color-black-400)'}`,
                    bgcolor: active ? r.soft : 'transparent',
                    color: active ? r.color : 'var(--color-text-secondary)',
                    transition: 'all .15s ease'
                  }}
                >
                  {r.label}
                </Box>
              );
            })}
          </Box>
        </Box>

        <Field
          label="Nominal"
          required
          prefix="Rp"
          value={amountInput}
          onChange={(e) => setAmountInput(formatNumericInput(e.target.value))}
          inputProps={{ inputMode: 'numeric' }}
          placeholder="50.000"
        />

        <FormRow cols={2}>
          <Field
            type="select"
            label="Kategori"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            options={categoryOptions}
          />
          <Field
            type="select"
            label="Dompet / Metode"
            value={wallet}
            onChange={(e) => setWallet(e.target.value)}
            options={WALLETS.map((w) => ({ value: w, label: w }))}
          />
        </FormRow>

        <FormRow cols={2}>
          <Field
            label="Tanggal"
            required
            inputType="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
          />
          <Field
            label="Catatan"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Contoh: Belanja sayur, bensin..."
            inputProps={{ maxLength: 140 }}
          />
        </FormRow>

        {error && <LippoAlert severity="error" title="Validasi" description={error} />}
      </Stack>
    </LippoDialog>
  );
}
