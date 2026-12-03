'use client';

import { useState } from 'react';

import { CaretDown as IconDown, CaretUp as IconUp, Check as IconCheck } from '@phosphor-icons/react';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';

// ==============================|| STATUS PANEL ||============================== //
// Figma Sample › Status panel (2009:113808, 8 state = 4 status × collapse/expand):
// baris 52 (padding 16, dot 8 + label 14/20 Medium + caret 14), daftar opsi saat terbuka (baris 32, dot 6 + label 12/16,
// terpilih: latar Mahogany/200, teks Mahogany/700, centang di kanan). Label status "Available" di baris atas
// tertulis "Avaliable" di Figma (typo asli dipertahankan sampai desainer memperbaikinya).

export type PresenceStatus = 'Available' | 'Away' | 'Busy' | 'Offline';

const STATUSES: { key: PresenceStatus; dot: string }[] = [
  { key: 'Available', dot: 'var(--color-accent-green-solid)' },
  { key: 'Away', dot: 'var(--color-accent-yellow-solid)' },
  { key: 'Busy', dot: 'var(--color-accent-coral-solid)' },
  { key: 'Offline', dot: 'var(--color-black-700)' }
];

const TOP_LABEL: Record<PresenceStatus, string> = { Available: 'Avaliable', Away: 'Away', Busy: 'Busy', Offline: 'Offline' };

// Figma: kartu mandiri 298 lebar; collapse 53 (padding 16 + baris 20 + garis bawah 1), expand 197 (daftar 128 di y=52, jarak 16, padding bawah 16, garis 1).
// Stroke kartu digambar sebagai overlay (inset) agar tidak menambah ukuran, sama seperti stroke inside di Figma.
const panelEmbeddedSx = { borderBottom: '1px solid var(--lippo-panel-line, var(--color-black-400))' } as const;
const panelSx = {
  position: 'relative',
  width: 298,
  bgcolor: 'var(--color-background-primary)',
  borderRadius: '8px',
  overflow: 'hidden',
  borderBottom: '1px solid var(--lippo-panel-line, var(--color-black-400))',
  '&::after': { content: '""', position: 'absolute', inset: 0, border: '1px solid var(--lippo-panel-line, var(--color-black-400))', borderRadius: 'inherit', pointerEvents: 'none' }
} as const;

interface Props {
  value?: PresenceStatus;
  onChange?: (v: PresenceStatus) => void;
  /** state awal terbuka (untuk dokumentasi) */
  defaultOpen?: boolean;
  /** tanpa kartu (dipakai di dalam Account Panel) */
  embedded?: boolean;
  /** ganti teks baris atas (Figma 2019:114227: "Meja 23 — Avaliable") */
  label?: string;
}

export default function StatusPanel({ value: controlled, onChange, defaultOpen = false, embedded = false, label }: Props) {
  const [inner, setInner] = useState<PresenceStatus>('Available');
  const [open, setOpen] = useState(defaultOpen);
  const value = controlled ?? inner;
  const current = STATUSES.find((s) => s.key === value) ?? STATUSES[0];
  const pick = (k: PresenceStatus) => {
    setInner(k);
    onChange?.(k);
    setOpen(false);
  };

  return (
    <Box sx={embedded ? panelEmbeddedSx : panelSx}>
      <Box
        component="button"
        type="button"
        aria-expanded={open}
        aria-haspopup="listbox"
        onClick={() => setOpen((o) => !o)}
        sx={{ display: 'flex', alignItems: 'center', gap: 1, width: '100%', p: 2, border: 0, bgcolor: 'transparent', cursor: 'pointer', fontSize: '0.875rem', lineHeight: '20px', fontWeight: 500, color: 'var(--color-primary-black)', '&:focus-visible': { outline: '2px solid var(--color-mahogany-700)', outlineOffset: -2 } }}
      >
        <Box aria-hidden sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: current.dot }} />
        <Box component="span" sx={{ flex: 1, textAlign: 'left' }}>
          {label ?? TOP_LABEL[value]}
        </Box>
        {open ? <IconUp size={14} aria-hidden /> : <IconDown size={14} aria-hidden />}
      </Box>
      {open && (
        <Box role="listbox" aria-label="Status" sx={{ px: 2, pt: 0, pb: 2 }}>
          {STATUSES.map((s) => {
            const selected = s.key === value;
            return (
              <Box
                key={s.key}
                role="option"
                aria-selected={selected}
                tabIndex={0}
                onClick={() => pick(s.key)}
                onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && pick(s.key)}
                sx={{ display: 'flex', alignItems: 'center', gap: 1, height: 32, px: 1.5, borderRadius: '8px', cursor: 'pointer', bgcolor: selected ? 'var(--lippo-status-option-selected-bg, var(--color-mahogany-300))' : 'transparent', '&:hover': { bgcolor: 'var(--color-mahogany-200)' }, '&:focus-visible': { outline: '2px solid var(--color-mahogany-700)', outlineOffset: -2 } }}
              >
                <Box aria-hidden sx={{ width: 6, height: 6, borderRadius: '50%', bgcolor: s.dot }} />
                {/* v2.0 (2009:113807): terpilih Mahogany/300 + teks Mahogany Medium (Dark #784747 + #F1F1F1) */}
                <Typography component="span" sx={{ flex: 1, fontSize: '0.75rem', lineHeight: '16px', fontWeight: selected ? 500 : 400, color: selected ? 'var(--lippo-status-option-selected-text, var(--color-mahogany-700))' : 'var(--color-primary-black)' }}>
                  {s.key}
                </Typography>
                {selected && <IconCheck size={12} weight="bold" color="var(--lippo-status-option-selected-text, var(--color-mahogany-700))" aria-hidden />}
              </Box>
            );
          })}
        </Box>
      )}
    </Box>
  );
}
