'use client';

import { ReactNode } from 'react';

// material-ui
import Box from '@mui/material/Box';

// ==============================|| STATUS PILL (Figma: Badge, Chip, Pill > Status) ||============================== //
// Pill penanda tahap/hasil (Figma Status 58:9799, diaudit langsung 2026-10-19). Medium (default): tinggi 24, label 12/16 Medium. Small: tinggi 20, label 10/12 Medium.
// Solid = latar warna lembut + teks warna semantik; Outlined = latar putih + border 1px warna teks; Ghost = tanpa latar. Gunakan teks, jangan hanya warna.
// Makna warna sama dengan Alert/Toast: info biru, success hijau, waiting kuning, error merah, neutral abu. Brass = label umum/inventori.

export type StatusType = 'neutral' | 'info' | 'waiting' | 'error' | 'success' | 'additional';

// v2.0 (Status 58:9799, guideline 3011:92446, dibaca 2026-11-24): teks/garis memakai token Accent Text (#1D4ED8, #166534, #854D0E, #B91C1C;
// Dark = Accent Main lewat --color-status-*-text); Neutral Dark latar #3C3837; Additional Dark #4D4123 + #DACAAA; Ghost tanpa padding (tinggi 16/12).
const COLORS: Record<StatusType, { bg: string; fg: string }> = {
  neutral: { bg: 'var(--lippo-status-neutral-bg, var(--color-black-300))', fg: 'var(--color-text-secondary)' },
  info: { bg: 'var(--color-accent-blue-background-fill)', fg: 'var(--color-status-info-text, var(--color-accent-blue-text))' },
  waiting: { bg: 'var(--color-accent-yellow-background-fill)', fg: 'var(--color-status-warning-text, var(--color-accent-yellow-text))' },
  error: { bg: 'var(--color-accent-coral-background-fill)', fg: 'var(--color-status-error-text, var(--color-accent-coral-text))' },
  success: { bg: 'var(--color-accent-green-background-fill)', fg: 'var(--color-status-success-text, var(--color-accent-green-text))' },
  additional: { bg: 'var(--lippo-status-additional-bg, var(--color-brass-200))', fg: 'var(--lippo-status-additional-text, var(--color-brass-700))' }
};

interface Props {
  label: string;
  type?: StatusType;
  variant?: 'solid' | 'outlined' | 'ghost';
  size?: 'medium' | 'small';
  icon?: ReactNode;
}

const StatusPill = ({ label, type = 'neutral', variant = 'solid', size = 'medium', icon }: Props) => {
  const { bg, fg } = COLORS[type];
  const small = size === 'small';
  const ghost = variant === 'ghost';
  const outlined = variant === 'outlined';
  return (
    <Box
      component="span"
      sx={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: '6px',
        height: ghost ? (small ? 12 : 16) : small ? 20 : 24,
        boxSizing: 'border-box',
        px: ghost ? 0 : outlined ? '7px' : '8px',
        borderRadius: 1000,
        bgcolor: ghost || outlined ? 'transparent' : bg,
        border: outlined ? `1px solid ${fg}` : 'none',
        color: fg,
        fontSize: small ? '0.625rem' : '0.75rem',
        lineHeight: small ? '12px' : '16px',
        fontWeight: 500,
        whiteSpace: 'nowrap',
        maxWidth: '100%',
        overflow: 'hidden',
        textOverflow: 'ellipsis',
        '& svg': { width: 12, height: 12, flexShrink: 0 }
      }}
    >
      {icon}
      {label}
    </Box>
  );
};

export default StatusPill;
