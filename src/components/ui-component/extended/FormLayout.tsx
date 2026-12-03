'use client';

import { ReactNode } from 'react';

// material-ui
import Box from '@mui/material/Box';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';

// ==============================|| FORM LAYOUT (Figma: Sample › Long Forms 2275:14934, Short Form) ||============================== //
// Blok bangun halaman form, dipindahkan dari `views/examples/sample/parts.tsx` agar bisa dipakai aplikasi (sebelumnya hanya contoh).
// Anatomi Figma (diukur 2026-10-26 pada frame Long Forms): satu kartu per section, jangan satu kartu besar untuk seluruh form.
//   - FormStack   : tumpukan kartu, jarak 20
//   - FormSection : kartu putih radius 10, bayangan elevation-4, padding 16, gap 16, judul 14/20 Semibold (+ subjudul 12, aksi di kanan)
//   - FormRow     : baris field, kolom sama lebar, gap 12, rata bawah (field dan tombol sebaris sejajar)
//   - FieldWithActions : field + tombol kecil (36) di sisi kanan (Look Up, Generate, Upload); tombol sejajar kontainer input
//   - FormActions : bar aksi halaman di luar kartu, rata kanan, gap 8, jarak atas 20 (satu tombol solid)
// Komposisi [DERIVED] dari Sample; Figma tidak punya komponen "Form Section" tersendiri (docs/status-and-open-decisions.md).

export const FormStack = ({ children }: { children: ReactNode }) => (
  <Stack spacing="20px">{children}</Stack>
);

export const FormSection = ({
  title,
  subtitle,
  actions,
  half = false,
  children
}: {
  title?: string;
  subtitle?: string;
  actions?: ReactNode;
  /** dua kartu berdampingan (BAST I | II): kartu memuai sama lebar */
  half?: boolean;
  children: ReactNode;
}) => (
  <Box
    sx={{
      bgcolor: 'var(--color-background-primary)',
      borderRadius: '10px',
      boxShadow: 'var(--shadow-elevation-4)',
      p: { xs: 1.75, sm: 2 },
      display: 'flex',
      flexDirection: 'column',
      gap: 2,
      minWidth: 0,
      maxWidth: '100%',
      overflow: 'hidden',
      ...(half ? { flex: 1, minWidth: 0 } : null)
    }}
  >
    {title && (
      <Stack
        direction={{ xs: 'column', sm: 'row' }}
        justifyContent="space-between"
        alignItems={{ xs: 'flex-start', sm: 'center' }}
        spacing={{ xs: 1.25, sm: 2 }}
      >
        <Box sx={{ minWidth: 0 }}>
          <Typography component="h2" sx={{ fontSize: '0.875rem', lineHeight: '20px', fontWeight: 600, color: 'var(--color-primary-black)' }}>
            {title}
          </Typography>
          {subtitle && (
            <Typography sx={{ mt: '4px', fontSize: '0.75rem', lineHeight: '16px', color: 'var(--color-black-800)', wordBreak: 'break-word' }}>
              {subtitle}
            </Typography>
          )}
        </Box>
        {actions && (
          <Box sx={{ flexShrink: 0, width: { xs: '100%', sm: 'auto' }, maxWidth: '100%' }}>
            {actions}
          </Box>
        )}
      </Stack>
    )}
    {children}
  </Box>
);

/** `align`: 'end' (default) menyejajarkan field dan tombol sebaris; 'start' untuk dialog/form dengan teks bantu berbeda tinggi agar atas field sejajar */
export const FormRow = ({ cols = 2, align = 'end', children }: { cols?: 1 | 2 | 3 | 4; align?: 'end' | 'start'; children: ReactNode }) => (
  <Box sx={{ display: 'grid', gap: '12px', gridTemplateColumns: { xs: '1fr', md: `repeat(${cols}, minmax(0, 1fr))` }, alignItems: align === 'start' ? 'start' : 'end' }}>{children}</Box>
);

export const FieldWithActions = ({ children, actions }: { children: ReactNode; actions: ReactNode }) => (
  <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, alignItems: 'flex-end' }}>
    {/* di layar sempit field memakai satu baris penuh dan tombol turun ke bawahnya agar nilai tidak terpotong */}
    <Box sx={{ flex: '1 1 200px', minWidth: 0 }}>{children}</Box>
    <Box sx={{ display: 'flex', gap: 1 }}>{actions}</Box>
  </Box>
);

export const FormActions = ({ children }: { children: ReactNode }) => (
  <Box role="group" aria-label="Aksi halaman" sx={{ display: 'flex', justifyContent: 'flex-end', alignItems: 'center', gap: 1, mt: '20px' }}>
    {children}
  </Box>
);
