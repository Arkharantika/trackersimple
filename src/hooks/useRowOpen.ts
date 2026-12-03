import { KeyboardEvent, MouseEvent, useCallback } from 'react';

import { SxProps, Theme } from '@mui/material/styles';

// ==============================|| useRowOpen: baris tabel membuka detail ||============================== //
// Pola [DERIVED] (Figma Table v2.0 belum mengatur klik baris; dicatat di docs/status-and-open-decisions.md):
// - Jalan utama ke detail tetap TERLIHAT: tombol "Detail" (Outline Small) atau link pada kolom pengenal.
// - Baris menjadi jalan pintas: double click (bawaan) atau single click, plus Enter saat baris difokus (keyboard setara).
// - Klik pada elemen interaktif di dalam baris (checkbox, tombol, link, input) diabaikan.
// - Double click tidak memblok teks; single click diabaikan bila pengguna sedang memblok teks (salin tetap bisa).
// Pakai: const rowOpen = useRowOpen((id: number) => router.push(`/records/${id}`));
//        <TableRow hover {...rowOpen(r.id)}>…</TableRow>

export type RowOpenTrigger = 'double' | 'single';

const INTERACTIVE =
  'button, a, input, select, textarea, label, [role="button"], [role="checkbox"], [role="switch"], [role="menuitem"], [contenteditable="true"]';

const isInteractive = (target: EventTarget, row: HTMLElement) => {
  const hit = (target as HTMLElement).closest?.(INTERACTIVE);
  return Boolean(hit && hit !== row && row.contains(hit));
};

export const rowOpenSx: SxProps<Theme> = {
  cursor: 'pointer',
  '&:focus-visible': { outline: '2px solid var(--color-mahogany-700)', outlineOffset: -2 }
};

export interface RowOpenProps {
  tabIndex: number;
  'aria-keyshortcuts': string;
  onClick?: (e: MouseEvent<HTMLElement>) => void;
  onDoubleClick?: (e: MouseEvent<HTMLElement>) => void;
  onMouseDown?: (e: MouseEvent<HTMLElement>) => void;
  onKeyDown: (e: KeyboardEvent<HTMLElement>) => void;
  sx: SxProps<Theme>;
}

export default function useRowOpen<K>(onOpen: (key: K) => void, { trigger = 'double' }: { trigger?: RowOpenTrigger } = {}) {
  return useCallback(
    (key: K): RowOpenProps => {
      const open = (e: MouseEvent<HTMLElement>) => {
        if (isInteractive(e.target, e.currentTarget)) return;
        if (trigger === 'single' && window.getSelection()?.toString()) return; // sedang memblok teks
        onOpen(key);
      };
      return {
        tabIndex: 0,
        'aria-keyshortcuts': 'Enter',
        ...(trigger === 'double'
          ? {
              onDoubleClick: open,
              // cegah blok kata akibat double click tanpa mematikan pemilihan teks biasa
              onMouseDown: (e: MouseEvent<HTMLElement>) => {
                if (e.detail > 1 && !isInteractive(e.target, e.currentTarget)) e.preventDefault();
              }
            }
          : { onClick: open }),
        onKeyDown: (e: KeyboardEvent<HTMLElement>) => {
          if (e.key === 'Enter' && e.target === e.currentTarget) {
            e.preventDefault();
            onOpen(key);
          }
        },
        sx: rowOpenSx
      };
    },
    [onOpen, trigger]
  );
}
