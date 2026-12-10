'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Checkbox from '@mui/material/Checkbox';
import Chip from '@mui/material/Chip';
import CircularProgress from '@mui/material/CircularProgress';
import FormControlLabel from '@mui/material/FormControlLabel';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { ArrowSquareOut as IconExternal, Plus as IconPlus } from '@phosphor-icons/react';

import LippoDialog from 'ui-component/extended/LippoDialog';
import LippoAlert from 'ui-component/extended/LippoAlert';
import Field from 'ui-component/extended/Field';
import { FormRow } from 'ui-component/extended/FormLayout';
import StatusPill from 'ui-component/extended/StatusPill';
import ColorPickerField from 'components/paradisa/ColorPickerField';
import { useTracker } from 'contexts/TrackerContext';
import {
  CAT_COLORS,
  MasterItemGroup,
  STATUS_STYLE_MAP,
  StatusPillType,
  TransactionTypeDirection,
  formatNumericInput,
  parseNumericInput
} from 'lib/constants';

export type QuickMasterMode =
  | 'type'
  | 'category'
  | 'subCategory'
  | 'wallet'
  | MasterItemGroup;

export interface QuickMasterModalProps {
  mode: QuickMasterMode | null;
  defaultType?: string;
  defaultCategoryName?: string;
  onClose: () => void;
  onCreated?: (created: { key: string; name: string; type?: string }) => void;
}

const BADGE_OPTIONS: StatusPillType[] = ['info', 'error', 'waiting', 'success', 'additional', 'neutral'];

function getMasterTabLink(mode: QuickMasterMode | null): string {
  if (!mode) return '/master-data';
  if (mode === 'type') return '/master-data?tab=types';
  if (mode === 'category' || mode === 'subCategory') return '/master-data?tab=categories';
  if (mode === 'wallet' || mode === 'wallet_type') return '/master-data?tab=wallets';
  if (mode === 'saving_category' || mode === 'debt_category') return '/master-data?tab=saving-debt';
  return '/master-data?tab=presets';
}

function getModalMeta(mode: QuickMasterMode | null): { title: string; description: string; placeholder: string } {
  switch (mode) {
    case 'type':
      return {
        title: 'Tambah Jenis Transaksi Baru',
        description: 'Langsung tersedia di seluruh halaman (Ringkasan, Rutin, Tabungan, Hutang, Analitik).',
        placeholder: 'Contoh: Financial Goals, Usaha, Donasi...'
      };
    case 'category':
      return {
        title: 'Tambah Kategori Baru',
        description: 'Kategori baru akan tersimpan ke Master Data dan langsung terpilih di formulir.',
        placeholder: 'Contoh: Kopi & Nongkrong, Cicilan Rumah...'
      };
    case 'subCategory':
      return {
        title: 'Tambah Sub-Kategori Baru',
        description: 'Tambahkan sub-kategori baru ke kategori terpilih agar pencatatan lebih rinci.',
        placeholder: 'Contoh: Kopi Susu, Token Listrik, Parkir...'
      };
    case 'wallet':
      return {
        title: 'Tambah Dompet / Rekening Baru',
        description: 'Dompet baru langsung muncul di pilihan sumber dana & halaman Saldo Dompet.',
        placeholder: 'Contoh: Bank Mandiri, OVO, Deposito...'
      };
    case 'wallet_type':
      return {
        title: 'Tambah Tipe Dompet Baru',
        description: 'Contoh: Rekening Syariah, Investasi / RDN, Emas, PayLater.',
        placeholder: 'Contoh: Rekening Syariah / RDN'
      };
    case 'saving_category':
      return {
        title: 'Tambah Kategori Saving Baru',
        description: 'Kategori baru tersimpan di Master Data dan bisa dipakai di semua kantong tabungan.',
        placeholder: 'Contoh: Tabungan Nikah, DP Rumah, Umroh...'
      };
    case 'debt_category':
      return {
        title: 'Tambah Kategori Hutang / Piutang',
        description: 'Kelompokkan hutang dan piutang agar mudah difilter dan dipantau.',
        placeholder: 'Contoh: Cicilan Elektronik, Pinjaman Kantor...'
      };
    case 'tag':
      return {
        title: 'Tambah Tag / Event (#Tag)',
        description: 'Tag muncul sebagai pilihan cepat di transaksi, tagihan rutin, tabungan, dan hutang.',
        placeholder: 'Contoh: Nikah2026, Renovasi, Mudik...'
      };
    case 'role_preset':
      return {
        title: 'Tambah Preset Role Anggota',
        description: 'Preset role akan muncul di halaman Manajemen User.',
        placeholder: 'Contoh: Keluarga, Bisnis, Asisten...'
      };
    default:
      return { title: 'Tambah Master Item', description: '', placeholder: '' };
  }
}

export function InlineCustomizeButton({
  label = 'Tambah',
  onClick,
  ariaLabel
}: {
  label?: string;
  onClick: () => void;
  ariaLabel?: string;
}) {
  return (
    <Button
      type="button"
      size="small"
      variant="text"
      color="secondary"
      aria-label={ariaLabel || label}
      onClick={onClick}
      startIcon={<IconPlus size={12} />}
      sx={{
        minHeight: 24,
        minWidth: 0,
        px: 0.75,
        py: 0,
        fontSize: '0.72rem',
        fontWeight: 600,
        lineHeight: 1.2,
        textTransform: 'none',
        flexShrink: 0
      }}
    >
      {label}
    </Button>
  );
}

export default function QuickMasterModal({
  mode,
  defaultType,
  defaultCategoryName,
  onClose,
  onCreated
}: QuickMasterModalProps) {
  const {
    activeTransactionTypes,
    categories,
    walletTypes,
    fetchDashboard,
    notify
  } = useTracker();

  const [name, setName] = useState('');
  const [color, setColor] = useState(CAT_COLORS[0]);
  const [direction, setDirection] = useState<TransactionTypeDirection>('out');
  const [includeDaily, setIncludeDaily] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [catType, setCatType] = useState(defaultType || 'expense');
  const [subList, setSubList] = useState<string[]>([]);
  const [subInput, setSubInput] = useState('');
  const [walletType, setWalletType] = useState('bank');
  const [initBalance, setInitBalance] = useState('');
  const [statusType, setStatusType] = useState<StatusPillType>('info');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!mode) return;
    setName('');
    setColor(CAT_COLORS[mode === 'wallet' ? 1 : mode === 'saving_category' ? 2 : 0]);
    setDirection('out');
    setIncludeDaily(false);
    setIsSaving(false);
    setCatType(defaultType && defaultType !== 'transfer' ? defaultType : activeTransactionTypes[0]?.key || 'expense');
    setSubList([]);
    setSubInput('');
    setWalletType(walletTypes[0]?.key || 'bank');
    setInitBalance('');
    setStatusType('info');
    setError('');
  }, [mode, defaultType, activeTransactionTypes, walletTypes]);

  const targetCategoryObj = useMemo(() => {
    if (mode !== 'subCategory') return null;
    const tKey = defaultType || catType;
    return (
      categories.find(
        (c) =>
          c.type === tKey &&
          c.name.toLowerCase() === String(defaultCategoryName || '').toLowerCase()
      ) || null
    );
  }, [mode, defaultType, catType, defaultCategoryName, categories]);

  const meta = getModalMeta(mode);

  function addSubChip() {
    const clean = subInput.trim().slice(0, 60);
    if (!clean) return;
    if (!subList.some((s) => s.toLowerCase() === clean.toLowerCase())) {
      setSubList((prev) => [...prev, clean]);
    }
    setSubInput('');
  }

  async function handleSave() {
    if (!mode || saving) return;
    const cleanName = mode === 'tag' ? name.trim().replace(/^#+/, '') : name.trim();
    if (!cleanName) {
      setError('Nama item wajib diisi.');
      return;
    }

    setSaving(true);
    setError('');
    try {
      if (mode === 'type') {
        const res = await fetch('/api/master/types', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            name: cleanName,
            direction,
            includeInDailyAvg: direction === 'in' ? false : includeDaily,
            isSaving: direction === 'in' ? false : isSaving,
            color
          })
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Gagal menambah jenis transaksi.');
        await fetchDashboard({}, true);
        notify(`Jenis "${cleanName}" ditambahkan.`, 'success');
        onCreated?.({ key: data.transactionType.key, name: data.transactionType.name });
        onClose();
        return;
      }

      if (mode === 'category') {
        const finalSubs = [...subList];
        const pending = subInput.trim().slice(0, 60);
        if (pending && !finalSubs.some((s) => s.toLowerCase() === pending.toLowerCase())) {
          finalSubs.push(pending);
        }
        const res = await fetch('/api/master/categories', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            type: catType,
            name: cleanName,
            color,
            subCategories: finalSubs
          })
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Gagal menambah kategori.');
        await fetchDashboard({}, true);
        notify(`Kategori "${cleanName}" ditambahkan.`, 'success');
        onCreated?.({ key: data.category.name, name: data.category.name, type: data.category.type });
        onClose();
        return;
      }

      if (mode === 'subCategory') {
        if (!targetCategoryObj) {
          throw new Error('Kategori induk belum ditemukan di Master Data.');
        }
        const res = await fetch(`/api/master/categories/${targetCategoryObj.id}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ addSubCategory: cleanName })
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Gagal menambah sub-kategori.');
        await fetchDashboard({}, true);
        notify(`Sub-kategori "${cleanName}" ditambahkan ke ${targetCategoryObj.name}.`, 'success');
        onCreated?.({ key: cleanName, name: cleanName, type: targetCategoryObj.type });
        onClose();
        return;
      }

      if (mode === 'wallet') {
        const res = await fetch('/api/master/wallets', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            name: cleanName,
            type: walletType,
            initialBalance: parseNumericInput(initBalance),
            color
          })
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Gagal menambah dompet.');
        await fetchDashboard({}, true);
        notify(`Dompet "${cleanName}" ditambahkan.`, 'success');
        onCreated?.({ key: data.wallet.name, name: data.wallet.name });
        onClose();
        return;
      }

      // MasterItemGroup: wallet_type | saving_category | debt_category | tag | role_preset
      const res = await fetch('/api/master/items', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          group: mode,
          name: cleanName,
          color,
          ...(mode === 'role_preset' ? { statusType } : {})
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal menambah item master.');
      await fetchDashboard({}, true);
      notify(`"${cleanName}" berhasil ditambahkan ke Master Data.`, 'success');
      onCreated?.({ key: data.item.key, name: data.item.name });
      onClose();
    } catch (err: any) {
      setError(err?.message || 'Gagal menyimpan item.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <LippoDialog
      open={Boolean(mode)}
      onClose={() => !saving && onClose()}
      title={meta.title}
      description={
        mode === 'subCategory' && targetCategoryObj
          ? `Menambahkan sub-kategori baru untuk kategori "${targetCategoryObj.name}".`
          : meta.description
      }
      loading={saving}
      actions={
        <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ width: '100%' }} spacing={1} flexWrap="wrap">
          <Button
            component={Link}
            href={getMasterTabLink(mode)}
            size="small"
            variant="text"
            color="inherit"
            endIcon={<IconExternal size={13} />}
            onClick={onClose}
            sx={{ fontSize: '0.75rem' }}
          >
            Kelola Semua di Master Data
          </Button>
          <Stack direction="row" spacing={1}>
            <Button size="small" variant="outlined" color="secondary" disabled={saving} onClick={onClose}>
              Batal
            </Button>
            <Button
              size="small"
              variant="contained"
              color="secondary"
              disabled={saving}
              startIcon={saving ? <CircularProgress size={14} color="inherit" /> : <IconPlus size={14} />}
              onClick={handleSave}
            >
              {saving ? 'Menyimpan...' : 'Simpan'}
            </Button>
          </Stack>
        </Stack>
      }
    >
      <Stack spacing={2}>
        {error && <LippoAlert severity="error" title="Validasi" description={error} />}

        {mode === 'type' && (
          <>
            <FormRow cols={2}>
              <Field
                label="Nama Jenis Transaksi"
                required
                placeholder={meta.placeholder}
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
              <Field
                type="select"
                label="Arah Dana Dompet"
                value={direction}
                onChange={(e) => {
                  const next = e.target.value as TransactionTypeDirection;
                  setDirection(next);
                  if (next === 'in') {
                    setIncludeDaily(false);
                    setIsSaving(false);
                  }
                }}
                options={[
                  { value: 'out', label: 'Uang Keluar (− Saldo Dompet)' },
                  { value: 'in', label: 'Uang Masuk (+ Saldo Dompet)' }
                ]}
              />
            </FormRow>
            {direction === 'out' && (
              <Box sx={{ p: 1.5, borderRadius: '8px', bgcolor: 'var(--color-black-200)', border: '1px solid var(--color-black-400)' }}>
                <FormControlLabel
                  control={
                    <Checkbox
                      size="small"
                      checked={includeDaily}
                      onChange={(e) => {
                        setIncludeDaily(e.target.checked);
                        if (e.target.checked) setIsSaving(false);
                      }}
                    />
                  }
                  label={<Typography sx={{ fontSize: '0.82rem' }}>Masuk Pengeluaran Operasional & Rata-rata / Hari</Typography>}
                />
                <FormControlLabel
                  control={
                    <Checkbox
                      size="small"
                      checked={isSaving}
                      onChange={(e) => {
                        setIsSaving(e.target.checked);
                        if (e.target.checked) setIncludeDaily(false);
                      }}
                    />
                  }
                  label={<Typography sx={{ fontSize: '0.82rem' }}>Hitung sebagai Savings / Investasi / Financial Goals</Typography>}
                />
              </Box>
            )}
            <ColorPickerField label="Warna Jenis" value={color} onChange={setColor} />
          </>
        )}

        {mode === 'category' && (
          <>
            <FormRow cols={2}>
              <Field
                type="select"
                label="Jenis Transaksi"
                value={catType}
                onChange={(e) => setCatType(e.target.value)}
                options={activeTransactionTypes.map((t) => ({ value: t.key, label: t.name }))}
              />
              <Field
                label="Nama Kategori"
                required
                placeholder={meta.placeholder}
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </FormRow>
            <Box>
              <Typography sx={{ fontSize: '0.8125rem', fontWeight: 600, color: 'var(--color-text-primary)', mb: 0.75 }}>
                Sub-Kategori Awal (opsional)
              </Typography>
              <Stack direction="row" spacing={1}>
                <Box sx={{ flex: 1 }}>
                  <Field
                    size="small"
                    placeholder="Ketik lalu tekan Enter / Tambah"
                    value={subInput}
                    onChange={(e) => setSubInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        addSubChip();
                      }
                    }}
                  />
                </Box>
                <Button size="small" variant="outlined" onClick={addSubChip}>
                  Tambah
                </Button>
              </Stack>
              {subList.length > 0 && (
                <Stack direction="row" flexWrap="wrap" gap={0.75} sx={{ mt: 1 }}>
                  {subList.map((s) => (
                    <Chip
                      key={s}
                      size="small"
                      label={s}
                      onDelete={() => setSubList((prev) => prev.filter((x) => x !== s))}
                      sx={{ bgcolor: 'var(--color-black-200)', border: '1px solid var(--color-black-400)' }}
                    />
                  ))}
                </Stack>
              )}
            </Box>
            <ColorPickerField label="Warna Kategori" value={color} onChange={setColor} />
          </>
        )}

        {mode === 'subCategory' && (
          <Field
            label="Nama Sub-Kategori Baru"
            required
            placeholder={meta.placeholder}
            value={name}
            onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                handleSave();
              }
            }}
          />
        )}

        {mode === 'wallet' && (
          <>
            <Field
              label="Nama Dompet / Rekening"
              required
              placeholder={meta.placeholder}
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
            <FormRow cols={2}>
              <Field
                type="select"
                label="Tipe Dompet"
                value={walletType}
                onChange={(e) => setWalletType(e.target.value)}
                options={walletTypes.map((wt) => ({ value: wt.key, label: wt.name }))}
              />
              <Field
                label="Saldo Awal"
                prefix="Rp"
                placeholder="0"
                value={initBalance}
                onChange={(e) => setInitBalance(formatNumericInput(e.target.value))}
                inputProps={{ inputMode: 'numeric' }}
              />
            </FormRow>
            <ColorPickerField label="Warna Dompet" value={color} onChange={setColor} />
          </>
        )}

        {(mode === 'wallet_type' || mode === 'saving_category' || mode === 'debt_category' || mode === 'tag' || mode === 'role_preset') && (
          <>
            <Field
              label={mode === 'tag' ? 'Nama Tag / Event' : 'Nama Item'}
              required
              prefix={mode === 'tag' ? '#' : undefined}
              placeholder={meta.placeholder}
              value={name}
              onChange={(e) => setName(mode === 'tag' ? e.target.value.replace(/^#+/, '') : e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleSave();
                }
              }}
            />
            {mode === 'role_preset' ? (
              <Box>
                <Typography sx={{ fontSize: '0.8125rem', fontWeight: 600, color: 'var(--color-text-primary)', mb: 0.75 }}>
                  Warna Badge Role
                </Typography>
                <Stack direction="row" flexWrap="wrap" gap={0.75}>
                  {BADGE_OPTIONS.map((opt) => (
                    <Box
                      key={opt}
                      component="button"
                      type="button"
                      onClick={() => setStatusType(opt)}
                      sx={{
                        p: '4px 6px',
                        borderRadius: '8px',
                        border: `1.5px solid ${statusType === opt ? 'var(--color-mahogany-700)' : 'transparent'}`,
                        bgcolor: statusType === opt ? 'var(--color-mahogany-200)' : 'transparent',
                        cursor: 'pointer'
                      }}
                    >
                      <StatusPill label={STATUS_STYLE_MAP[opt].label} type={opt} size="small" />
                    </Box>
                  ))}
                </Stack>
              </Box>
            ) : (
              <ColorPickerField label="Warna" value={color} onChange={setColor} />
            )}
          </>
        )}
      </Stack>
    </LippoDialog>
  );
}
