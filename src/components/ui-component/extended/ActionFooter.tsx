'use client';

import { ReactNode } from 'react';

import Box from '@mui/material/Box';
import Button from '@mui/material/Button';

// ==============================|| ACTION FOOTER (Figma: Layout › Page Hierarchy, Level 3) ||============================== //
// Bar aksi di paling bawah alur form pada halaman Level 3 / sub-page (Tambah User Mobile, Form Izin, Detail): frame 2691:46991 dan kartu
// "Layout Specs - Page Hierarchy & Navigation Levels" 2701:60547 (dibaca 2026-10-22). Tinggi 44 (tombol Medium), rata kanan, di LUAR kartu form
// dengan jarak 20 (gap grid), tombol: Batal (Secondary = outline Mahogany) di kiri dan Simpan (Primary solid Mahogany) di paling kanan, gap 8.
// Satu aksi utama saja; jangan memakai untuk Level 1 (Dashboard) dan Level 2 (tabel dengan pagination).
export interface ActionFooterProps {
  /** teks tombol utama (default "Simpan"; Figma kartu menulis "Simpan Data") */
  submitLabel?: ReactNode;
  /** teks tombol batal (default "Batal"); isi `null` bila tidak ada tombol batal (Figma Tambah User Mobile hanya menampilkan Simpan) */
  cancelLabel?: ReactNode | null;
  onSubmit?: () => void;
  onCancel?: () => void;
  /** `type="submit"` untuk tombol utama bila footer ada di dalam <form> */
  submitType?: 'button' | 'submit';
  disabled?: boolean;
  loading?: boolean;
  /** tempel di dasar viewport saat konten panjang */
  sticky?: boolean;
}

const ActionFooter = ({ submitLabel = 'Simpan', cancelLabel = 'Batal', onSubmit, onCancel, submitType = 'button', disabled = false, loading = false, sticky = false }: ActionFooterProps) => (
  <Box
    role="group"
    aria-label="Aksi form"
    sx={{
      display: 'flex',
      justifyContent: 'flex-end',
      alignItems: 'center',
      gap: '8px',
      minHeight: 44,
      mt: '20px',
      ...(sticky && { position: 'sticky', bottom: 0, zIndex: 1, py: '12px', bgcolor: 'var(--color-background-secondary)' })
    }}
  >
    {cancelLabel !== null && (
      <Button variant="outlined" color="secondary" size="medium" onClick={onCancel} disabled={loading} sx={{ minWidth: 120 }}>
        {cancelLabel}
      </Button>
    )}
    <Button variant="contained" color="secondary" size="medium" type={submitType} onClick={onSubmit} disabled={disabled || loading} sx={{ minWidth: 120 }}>
      {submitLabel}
    </Button>
  </Box>
);

export default ActionFooter;
