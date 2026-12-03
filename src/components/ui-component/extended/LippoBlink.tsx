'use client';

import Box from '@mui/material/Box';

// @deprecated 2026-11-20. Figma Field › "Text Caret (Blink) Guidelines v2.0" (2989:82014): Blink hanya aset prototipe Figma;
// di produksi kursor ketik ditangani native oleh browser dengan `caret-color: var(--color-text-primary)` (sudah di tema MuiInputBase).
// JANGAN dipakai di halaman baru. Dipertahankan sementara agar aplikasi turunan yang sudah memakainya tidak rusak; warna diganti Text Primary.
export interface LippoBlinkProps {
  /** Tampilkan hanya saat field fokus; false menyembunyikan indikator. */
  active?: boolean;
  height?: number;
}

/** @deprecated Pakai kursor native browser (caret-color Text Primary). */
export default function LippoBlink({ active = true, height = 20 }: LippoBlinkProps) {
  if (!active) return null;
  return (
    <Box
      aria-hidden="true"
      sx={{
        display: 'inline-block',
        width: 3,
        height,
        borderRadius: '1.5px',
        backgroundColor: 'var(--color-text-primary, #020617)',
        verticalAlign: 'middle',
        animation: 'lippoBlink 1s steps(1) infinite',
        '@keyframes lippoBlink': { '0%, 49%': { opacity: 1 }, '50%, 100%': { opacity: 0 } },
        '@media (prefers-reduced-motion: reduce)': { animation: 'none' }
      }}
    />
  );
}
