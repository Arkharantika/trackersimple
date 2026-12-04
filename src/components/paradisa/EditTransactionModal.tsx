'use client';

import { useEffect, useMemo, useState } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import CircularProgress from '@mui/material/CircularProgress';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';

import LippoDialog from 'ui-component/extended/LippoDialog';
import LippoAlert from 'ui-component/extended/LippoAlert';
import Field from 'ui-component/extended/Field';
import { FormRow } from 'ui-component/extended/FormLayout';
import StatusPill from 'ui-component/extended/StatusPill';
import { useTracker } from 'contexts/TrackerContext';
import {
  TRANSFER_CATEGORY,
  Transaction,
  TxType,
  formatNumericInput,
  getRoleMeta,
  parseNumericInput
} from 'lib/constants';

export interface EditTransactionPayload {
  type: TxType;
  amount: number;
  category: string;
  subCategory: string;
  date: string;
  note: string;
  tag: string;
  wallet: string;
  toWallet: string;
}

interface EditTransactionModalProps {
  transaction: Transaction | null;
  onSave: (id: string, payload: EditTransactionPayload) => Promise<void>;
  onClose: () => void;
}

export default function EditTransactionModal({ transaction, onSave, onClose }: EditTransactionModalProps) {
  const {
    users,
    activeTransactionTypes,
    getCategoriesForType,
    activeWallets,
    getSubCategoriesFor
  } = useTracker();

  const [type, setType] = useState<TxType>('expense');
  const [amountInput, setAmountInput] = useState('');
  const [category, setCategory] = useState('');
  const [subCategory, setSubCategory] = useState('');
  const [date, setDate] = useState('');
  const [wallet, setWallet] = useState('');
  const [toWallet, setToWallet] = useState('');
  const [note, setNote] = useState('');
  const [tag, setTag] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!transaction) return;
    const t: TxType = String(transaction.type || 'expense').trim() || 'expense';
    setType(t);
    setAmountInput(formatNumericInput(transaction.amount));
    const cats = t === 'transfer' ? [] : getCategoriesForType(t);
    setCategory(
      t === 'transfer'
        ? TRANSFER_CATEGORY
        : transaction.category || cats[0]?.name || 'Lainnya'
    );
    setSubCategory(t === 'transfer' ? '' : transaction.subCategory || '');
    setDate(transaction.date || '');
    setWallet(transaction.wallet || activeWallets[0]?.name || '');
    setToWallet(transaction.toWallet || activeWallets.find((w) => w.name !== transaction.wallet)?.name || '');
    setNote(transaction.note || '');
    setTag(transaction.tag || '');
    setError('');
  }, [transaction, getCategoriesForType, activeWallets]);

  const activeCatsForType = useMemo(
    () => (type === 'transfer' ? [] : getCategoriesForType(type)),
    [type, getCategoriesForType]
  );

  const subCategories = useMemo(() => {
    if (type === 'transfer') return [];
    const subs = getSubCategoriesFor(type, category);
    if (subCategory && !subs.includes(subCategory)) {
      return [subCategory, ...subs];
    }
    return subs;
  }, [type, category, subCategory, getSubCategoriesFor]);

  const walletOptions = useMemo(() => {
    const names = activeWallets.map((w) => w.name);
    if (wallet && !names.includes(wallet)) names.unshift(wallet);
    if (toWallet && !names.includes(toWallet)) names.push(toWallet);
    return names.map((w) => ({ value: w, label: w }));
  }, [activeWallets, wallet, toWallet]);

  const categoryOptions = useMemo(() => {
    const opts = activeCatsForType.map((c) => ({ value: c.name, label: c.name }));
    if (category && type !== 'transfer' && !opts.some((o) => o.value === category)) {
      opts.unshift({ value: category, label: `${category} (Arsip)` });
    }
    return opts;
  }, [activeCatsForType, category, type]);

  const isDirty = Boolean(
    transaction &&
      (type !== transaction.type ||
        parseNumericInput(amountInput) !== transaction.amount ||
        category !== transaction.category ||
        subCategory !== (transaction.subCategory || '') ||
        date !== transaction.date ||
        wallet !== transaction.wallet ||
        toWallet !== (transaction.toWallet || '') ||
        note.trim() !== (transaction.note || '').trim() ||
        tag.trim() !== (transaction.tag || '').trim())
  );

  function handleTypeChange(nextType: TxType) {
    setType(nextType);
    if (nextType === 'transfer') {
      setCategory(TRANSFER_CATEGORY);
      setSubCategory('');
      if (!toWallet || toWallet === wallet) {
        const other = activeWallets.find((w) => w.name !== wallet);
        setToWallet(other?.name || '');
      }
      return;
    }
    const list = getCategoriesForType(nextType);
    const nextCat = list.some((c) => c.name === category) ? category : list[0]?.name || 'Lainnya';
    setCategory(nextCat);
    setSubCategory('');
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
    if (type === 'transfer') {
      if (!toWallet) {
        setError('Pilih dompet tujuan untuk transfer.');
        return;
      }
      if (toWallet === wallet) {
        setError('Dompet asal dan dompet tujuan tidak boleh sama.');
        return;
      }
    }

    setError('');
    setSaving(true);
    try {
      await onSave(transaction.id, {
        type,
        amount,
        category: type === 'transfer' ? TRANSFER_CATEGORY : category,
        subCategory: type === 'transfer' ? '' : subCategory,
        date,
        note: note.trim(),
        tag: tag.trim().replace(/^#+/, ''),
        wallet,
        toWallet: type === 'transfer' ? toWallet : ''
      });
    } catch (err: any) {
      setError(err?.message || 'Gagal memperbarui transaksi.');
    } finally {
      setSaving(false);
    }
  }

  const ownerMeta = transaction ? getRoleMeta(transaction.role, users) : null;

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
        {/* Info pencatat read-only */}
        {transaction && ownerMeta && (
          <Stack
            direction="row"
            justifyContent="space-between"
            alignItems="center"
            sx={{
              px: 1.5,
              py: 1,
              borderRadius: '8px',
              bgcolor: 'var(--color-black-200)',
              border: '1px solid var(--color-black-400)'
            }}
          >
            <Typography sx={{ fontSize: '0.75rem', color: 'var(--color-text-secondary)' }}>
              Dicatat oleh: <strong style={{ color: 'var(--color-text-primary)' }}>{transaction.createdBy || transaction.role}</strong>
            </Typography>
            <StatusPill label={ownerMeta.label} type={ownerMeta.statusType} size="small" />
          </Stack>
        )}

        {/* Jenis Transaksi (Dinamis dari Master Data + Transfer) */}
        <Box>
          <Typography sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'var(--color-text-primary)', mb: 0.75 }}>
            Jenis Transaksi
          </Typography>
          <Stack direction="row" flexWrap="wrap" gap={0.75}>
            {[
              ...activeTransactionTypes.map((t) => ({ key: t.key, label: t.name, color: t.color })),
              { key: 'transfer', label: 'Transfer', color: '#2563EB' }
            ].map((opt) => {
              const active = type === opt.key;
              return (
                <Box
                  key={opt.key}
                  component="button"
                  type="button"
                  onClick={() => handleTypeChange(opt.key)}
                  sx={{
                    minHeight: 34,
                    px: 1.5,
                    py: 0.5,
                    borderRadius: '8px',
                    cursor: 'pointer',
                    fontSize: '0.78rem',
                    fontWeight: active ? 700 : 500,
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 0.75,
                    border: `1px solid ${active ? opt.color : 'var(--color-black-400)'}`,
                    bgcolor: active ? opt.color : 'var(--color-black-200)',
                    color: active ? '#FFFFFF' : 'var(--color-text-primary)',
                    transition: 'all .15s ease'
                  }}
                >
                  <Box
                    sx={{
                      width: 7,
                      height: 7,
                      borderRadius: '50%',
                      bgcolor: active ? '#FFFFFF' : opt.color,
                      flexShrink: 0
                    }}
                  />
                  {opt.label}
                </Box>
              );
            })}
          </Stack>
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

        {type === 'transfer' ? (
          <FormRow cols={2}>
            <Field
              type="select"
              label="Dari Dompet"
              value={wallet}
              onChange={(e) => setWallet(e.target.value)}
              options={walletOptions}
            />
            <Field
              type="select"
              label="Ke Dompet"
              value={toWallet}
              onChange={(e) => setToWallet(e.target.value)}
              options={walletOptions}
            />
          </FormRow>
        ) : (
          <>
            <FormRow cols={2}>
              <Field
                type="select"
                label="Kategori"
                value={category}
                onChange={(e) => {
                  setCategory(e.target.value);
                  setSubCategory('');
                }}
                options={categoryOptions}
              />
              <Field
                type="select"
                label="Dompet / Sumber Dana"
                value={wallet}
                onChange={(e) => setWallet(e.target.value)}
                options={walletOptions}
              />
            </FormRow>

            {subCategories.length > 0 && (
              <Field
                type="select"
                label="Sub-Kategori (opsional)"
                value={subCategory}
                onChange={(e) => setSubCategory(e.target.value)}
                options={[
                  { value: '', label: '— Tanpa Sub-Kategori —' },
                  ...subCategories.map((s) => ({ value: s, label: s }))
                ]}
              />
            )}
          </>
        )}

        <FormRow cols={2}>
          <Field
            label="Tanggal"
            required
            inputType="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
          />
          <Field
            label="Tag / Event (opsional)"
            prefix="#"
            value={tag}
            onChange={(e) => setTag(e.target.value.replace(/^#+/, ''))}
            placeholder="Liburan, Renovasi..."
            inputProps={{ maxLength: 40 }}
          />
        </FormRow>

        <Field
          label="Catatan"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Contoh: Belanja sayur, bensin..."
          inputProps={{ maxLength: 140 }}
        />

        {error && <LippoAlert severity="error" title="Validasi" description={error} />}
      </Stack>
    </LippoDialog>
  );
}
