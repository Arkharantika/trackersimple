'use client';

import { ArrowLeft as IconArrowLeft } from '@phosphor-icons/react';
import { ReactNode } from 'react';

// next
import { useRouter } from 'next/navigation';

// material-ui
import Box from '@mui/material/Box';
import ButtonBase from '@mui/material/ButtonBase';
import Typography from '@mui/material/Typography';

// project imports
import StatusPill, { StatusType } from './StatusPill';

// assets


// ==============================|| PAGE HEADER (Figma: Back) ||============================== //
// Kartu judul halaman (Figma 58:9668, 10 varian diaudit langsung 2026-10-19): putih, radius 10, padding 20, gap 16, garis bawah 1px #E6E9EC.
// Tombol back 46x46 (border #E6E9EC, radius 4, ikon 18). Title 16/24 Semi Bold #020617, Description 14/20 #6C7583, jarak keduanya 2.
// Kanan: Text 14 #6C7583, Badge (pill netral 12 Medium), atau 1–2 tombol (gap 8).
//
// Varian (Figma punya 10: Title Only Yes/No × Type Default / Text / Label-Text / Badge / Single Button / Double Button):
//   - title only      → jangan isi `description`
//   - Text / Label    → `text` (metadata singkat, tidak interaktif; bukan status)
//   - Badge           → `status` ({ label, type })
//   - Single / Double → `actions` (1–2 tombol; yang utama solid di paling kanan, pendukung outline di kiri). Jangan beri label "Back"/"Cancel".
//
// Perilaku Back (Figma Back Navigation 2849:87175, dibaca 2026-10-26): selalu ke halaman induk (parent route) lewat `backHref`, bukan riwayat
// browser, supaya pengguna yang masuk lewat tautan langsung tidak terlempar keluar dari hierarki modul. Back hanya untuk halaman penuh
// yang dibuka dari aksi di dalam halaman (Level 2/3); halaman dari Sidebar tanpa Back; modal/dialog memakai tombol Close (✕).
// Filter/pencarian/halaman daftar dipulihkan oleh halaman induk (mis. simpan di query URL dan sertakan di `backHref`).

interface Props {
  title: string;
  description?: string;
  /** metadata singkat di kanan (mis. "Updated 2 hours ago") */
  text?: string;
  /** status ringkas di kanan */
  status?: { label: string; type?: StatusType };
  /** 1–2 tombol aksi kontekstual (bukan navigasi) */
  actions?: ReactNode;
  /** rute halaman induk (boleh berisi query filter/pagination); bila kosong dan onBack kosong, tombol Back disembunyikan */
  backHref?: string;
  onBack?: () => void;
}

const PageHeader = ({ title, description, text, status, actions, backHref, onBack }: Props) => {
  const router = useRouter();
  const showBack = Boolean(backHref || onBack);

  const handleBack = () => {
    if (onBack) return onBack();
    if (backHref) router.push(backHref);
  };

  return (
    <Box
      sx={{
        display: 'flex',
        alignItems: 'center',
        gap: 2,
        p: 2.5,
        mb: 3,
        bgcolor: 'var(--color-background-primary)',
        borderRadius: 'var(--radius-md)' // v2.0 Back (58:9678): kartu tanpa garis
      }}
    >
      {showBack && (
        <ButtonBase
          aria-label="Back"
          onClick={handleBack}
          sx={{
            width: 46,
            height: 46,
            flexShrink: 0,
            borderRadius: 'calc(var(--radius-sm) / 2)',
            border: '1px solid var(--color-black-400)',
            color: 'var(--color-text-primary)',
            '&:hover': { bgcolor: 'var(--color-mahogany-300)', color: 'var(--color-mahogany-700)' },
            '&.Mui-focusVisible': { outline: '2px solid var(--color-mahogany-700)', outlineOffset: 2 }
          }}
        >
          <IconArrowLeft size={18} />
        </ButtonBase>
      )}
      <Box sx={{ flexGrow: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: '2px' }}>
        <Typography component="h1" sx={{ fontSize: '1rem', lineHeight: '24px', fontWeight: 600, color: 'var(--color-text-primary)' }}>
          {title}
        </Typography>
        {description && <Typography sx={{ fontSize: '0.875rem', lineHeight: '20px', color: 'var(--color-text-secondary)' }}>{description}</Typography>}
      </Box>
      {text && <Typography sx={{ fontSize: '0.875rem', lineHeight: '20px', color: 'var(--color-text-secondary)', whiteSpace: 'nowrap' }}>{text}</Typography>}
      {status && <StatusPill label={status.label} type={status.type} />}
      {actions && <Box sx={{ display: 'flex', gap: 1, flexShrink: 0 }}>{actions}</Box>}
    </Box>
  );
};

export default PageHeader;
