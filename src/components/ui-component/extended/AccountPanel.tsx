'use client';

import { ReactNode, useState } from 'react';

import {
  DeviceMobile as IconDeviceMobile,
  Gear as IconGear,
  Info as IconInfo,
  Moon as IconMoon,
  Question as IconQuestion,
  SignOut as IconSignOut,
  Sun as IconSun,
  User as IconUser
} from '@phosphor-icons/react';
import Box from '@mui/material/Box';
import Stack from '@mui/material/Stack';
import Switch from '@mui/material/Switch';
import Typography from '@mui/material/Typography';

import StatusPanel from './StatusPanel';
import { accountInitials } from './accountInitials';
import useConfig from 'hooks/useConfig';
import { ThemeMode } from 'types/config';

// ==============================|| ACCOUNT PANEL ||============================== //
// Figma page Account Panel (2310:37800, component set 2310:40328): State=Default (193: avatar tanpa titik status, Tema, Keluar) dan
// State=Full Item (354; 390 dengan Mode Penjelasan: titik status, baris status, Tema, Profile/Pengaturan/Bantuan/Keluar), Theme Light/Dark lewat token.
// Figma Sample › Account Panel (2037:117082): panel 300 lebar — avatar 48 + nama 16/24 + peran, baris status,
// Tema Light/Dark (mengubah mode aplikasi lewat config; dark mode standar sejak 2026-10-20), Mode Penjelasan, menu Profile/Pengaturan/Bantuan/Keluar.

// Stroke digambar sebagai overlay (inset) agar tinggi panel sama dengan Figma (stroke inside): Default 193, Full Item 354 (390 dengan Mode Penjelasan).
const panelSx = {
  position: 'relative',
  bgcolor: 'var(--color-background-primary)',
  borderRadius: '8px',
  boxShadow: 'var(--shadow-elevation-4)',
  overflow: 'hidden',
  '&::after': { content: '""', position: 'absolute', inset: 0, border: '1px solid var(--lippo-panel-line, var(--color-black-400))', borderRadius: 'inherit', pointerEvents: 'none' }
} as const;

const sm = (extra?: object) => ({ fontSize: '0.875rem', lineHeight: '20px', ...extra });

const MenuRow = ({ icon, label, danger = false, onClick }: { icon: ReactNode; label: string; danger?: boolean; onClick?: () => void }) => (
  <Box
    component="button"
    onClick={onClick}
    sx={{
      display: 'flex',
      alignItems: 'center',
      gap: 1,
      width: '100%',
      height: 36,
      p: 1,
      border: 0,
      // v2.0 (Account Panel 2310:40328, Menu 1949:53430): baris menu radius 4, hover Mahogany/200, pressed Mahogany/400 (Dark #602626);
      // Keluar = Button Ghost Destructive Medium radius 8, hover Coral Tint #FEF2F0, pressed #FFE6E1
      borderRadius: danger ? '8px' : '4px',
      bgcolor: 'transparent',
      cursor: 'pointer',
      textAlign: 'left',
      ...sm({ fontWeight: danger ? 600 : 400, color: danger ? 'var(--color-accent-coral-solid)' : 'var(--color-primary-black)' }),
      '&:hover': { bgcolor: danger ? 'var(--color-accent-coral-background-fill)' : 'var(--color-mahogany-200)' },
      '&:active': { bgcolor: danger ? 'var(--lippo-btn-error-soft-press, #FFE6E1)' : 'var(--lippo-menu-pressed, var(--color-mahogany-400))' },
      '&:focus-visible': { outline: '2px solid var(--color-mahogany-700)', outlineOffset: -2 }
    }}
  >
    {icon}
    {label}
  </Box>
);

export interface AccountPanelProps {
  /** 'full' = State=Full Item (default; dipakai ProfileSection), 'default' = State=Default (Figma 2310:40324) */
  variant?: 'default' | 'full';
  name?: string;
  role?: string;
  /** teks baris status (default "Avaliable") */
  status?: string;
  /** tampilkan baris Mode Penjelasan (Figma 2019:114227 tidak memilikinya) */
  showExplain?: boolean;
  /** butir panel yang hanya tampil bila aplikasi punya fiturnya; default mengikuti `variant` ('full' = tampil, 'default' = disembunyikan). Tema dan Keluar selalu ada. */
  showStatus?: boolean;
  showProfile?: boolean;
  showSettings?: boolean;
  showHelp?: boolean;
  onProfile?: () => void;
  onSettings?: () => void;
  onHelp?: () => void;
  /** Mode Penjelasan terkendali (aplikasi menyambungkannya ke konteksnya sendiri); tanpa prop ini saklar memakai state lokal */
  explain?: boolean;
  onExplainChange?: (value: boolean) => void;
  onLogout?: () => void;
  extraContent?: ReactNode;
}

export default function AccountPanel({ name = 'Keluarga ParadisaLand', role = 'Anggota', status, showExplain, variant = 'full', showStatus, showProfile, showSettings, showHelp, onProfile, onSettings, onHelp, onLogout, explain: explainProp, onExplainChange, extraContent }: AccountPanelProps) {
  const [explainLocal, setExplainLocal] = useState(false);
  const explain = explainProp ?? explainLocal;
  const setExplain = (v: boolean) => (onExplainChange ? onExplainChange(v) : setExplainLocal(v));
  const { mode, onChangeMode } = useConfig();
  const dark = mode === ThemeMode.DARK;
  const full = variant === 'full';
  const withStatus = showStatus ?? full;
  const withProfile = showProfile ?? full;
  const withSettings = showSettings ?? full;
  const withHelp = showHelp ?? full;
  return (
    <Box sx={{ ...panelSx, width: 300, maxWidth: 'calc(100vw - 24px)' }}>
      {/* Figma Account Panel 2310:40325/2310:40327: blok profil berpemisah bawah 1px (di dalam tinggi 80) */}
      <Stack direction="row" spacing={2} alignItems="center" sx={{ p: 2, boxShadow: 'inset 0 -1px 0 var(--lippo-panel-line, var(--color-black-400))' }}>
        <Box sx={{ position: 'relative', width: 48, height: 48, flexShrink: 0, borderRadius: '50%', bgcolor: 'var(--lippo-avatar-bg, var(--color-mahogany-600))', color: 'var(--lippo-avatar-text, var(--color-mahogany-300))', display: 'grid', placeItems: 'center', fontSize: '1rem' }}>
          {accountInitials(name)}
          {/* v2.0 (2310:40325): titik status 8×8 di x36 y39, Accent Green, garis 1px #FFFFFF di kedua mode */}
          {withStatus && <Box sx={{ position: 'absolute', left: 36, top: 39, width: 8, height: 8, boxSizing: 'border-box', borderRadius: '50%', bgcolor: 'var(--color-accent-green-solid)', border: '1px solid #FFFFFF' }} aria-hidden />}
        </Box>
        {/* minWidth 0 + pembungkus kata: nama panjang (mis. domain\nama.belakang) tidak boleh menyempitkan avatar menjadi oval */}
        <Stack spacing="4px" sx={{ minWidth: 0 }}>
          <Typography sx={{ fontSize: '1rem', lineHeight: '24px', fontWeight: 500, color: 'var(--color-primary-black)', overflowWrap: 'anywhere' }}>{name}</Typography>
          <Typography sx={sm({ color: 'var(--lippo-panel-muted, var(--color-black-800))' })}>{role}</Typography>
        </Stack>
      </Stack>
      {withStatus && <StatusPanel embedded label={status} />}
      <Stack spacing={2} sx={{ px: 2, py: '12px', borderBottom: '1px solid var(--lippo-panel-line, var(--color-black-400))' }}>
        <Stack direction="row" justifyContent="space-between" alignItems="center">
          <Stack direction="row" spacing={1} alignItems="center" sx={sm({ color: 'var(--color-primary-black)' })}>
            <IconDeviceMobile size={14} aria-hidden />
            <span>Tema</span>
          </Stack>
          <Box role="group" aria-label="Tema" sx={{ display: 'flex', alignItems: 'center', gap: '4px', width: 80, height: 34, p: '4px', borderRadius: '20px', bgcolor: 'var(--lippo-theme-track, var(--color-black-400))' }}>
            {[
              [false, <IconSun key="s" size={14} />, 'Light'],
              [true, <IconMoon key="m" size={14} />, 'Dark']
            ].map(([isDark, icon, name]) => (
              <Box
                key={String(name)}
                component="button"
                aria-label={`Tema ${name}`}
                aria-pressed={dark === isDark}
                onClick={() => onChangeMode(isDark ? ThemeMode.DARK : ThemeMode.LIGHT)}
                sx={{ flex: 1, height: 26, border: 0, borderRadius: '16px', display: 'grid', placeItems: 'center', cursor: 'pointer', bgcolor: dark === isDark ? 'var(--lippo-theme-bubble, var(--color-background-primary))' : 'transparent', color: dark === isDark ? 'var(--lippo-theme-bubble-text, var(--color-mahogany-700))' : 'var(--lippo-panel-muted, var(--color-black-800))' }}
              >
                {icon as ReactNode}
              </Box>
            ))}
          </Box>
        </Stack>
        {(showExplain ?? full) && (
        <Stack direction="row" justifyContent="space-between" alignItems="center">
          <Stack direction="row" spacing={1} alignItems="center" sx={sm({ color: 'var(--color-primary-black)' })}>
            <IconInfo size={14} aria-hidden />
            <span>Mode Penjelasan</span>
          </Stack>
          <Switch size="small" color="secondary" checked={explain} onChange={(e) => setExplain(e.target.checked)} inputProps={{ 'aria-label': 'Mode Penjelasan' }} />
        </Stack>
        )}
      </Stack>
      {extraContent && (
        <Box sx={{ px: 2, py: '12px', borderBottom: '1px solid var(--lippo-panel-line, var(--color-black-400))' }}>
          {extraContent}
        </Box>
      )}
      <Stack sx={{ p: '9px' }}>
        {withProfile && <MenuRow icon={<IconUser size={16} aria-hidden />} label="Profile" onClick={onProfile} />}
        {withSettings && <MenuRow icon={<IconGear size={16} aria-hidden />} label="Pengaturan Awal Bulan" onClick={onSettings} />}
        {withHelp && <MenuRow icon={<IconQuestion size={16} aria-hidden />} label="Bantuan" onClick={onHelp} />}
        {onLogout && <MenuRow icon={<IconSignOut size={14} aria-hidden />} label="Keluar" danger onClick={onLogout} />}
      </Stack>
    </Box>
  );
}
