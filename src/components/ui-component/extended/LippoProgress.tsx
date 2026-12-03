'use client';

import { useEffect, useId, useRef, useState } from 'react';

import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import { SxProps, Theme } from '@mui/material/styles';

// Progress v2.0 (Linear 3019:96928, Circular 3019:96969, guideline 3020:96970 / Dark 3020:97162, dibaca 2026-11-24):
// satu warna merek saja (Mahogany/700, Dark #9B4646); bar TIDAK berubah merah saat error, error = teks bantu Coral 11 di bawah bar.
// Linear: header (label kiri, persen kanan) 12/16 Regular di ATAS bar, gap 6, track 6 radius 999 Black/400 (Dark #525252).
// Indeterminate: bar 30%, 1.5 s cubic-bezier(.4,0,.2,1); reduced motion: denyut opacity 0.4 → 1 selama 0.8 s.
// Circular: 64/48/32 dengan stroke 5/4/3, angka 14/20 (64) / 12/16 (48) / tanpa angka (32); indeterminate busur ±108° berputar 1.4 s.
// Aksesibilitas: role progressbar, aria-valuetext, live region polite hanya di 25/50/75/100% dan saat error.
/** @deprecated v2.0 hanya satu warna; `success`/`error` tidak lagi mengubah warna bar. Pakai `error` (teks) untuk kegagalan. */
export type LippoProgressTone = 'default' | 'success' | 'error';

const FILL = 'var(--lippo-progress-fill, var(--color-mahogany-700, #602626))';
const TRACK = 'var(--color-black-400, #E6E9EC)';
const EASE = 'cubic-bezier(0.4, 0, 0.2, 1)';

const clamp = (v: number) => Math.min(100, Math.max(0, v));

/** Mengumumkan progres hanya di tonggak 25/50/75/100 dan saat error (guideline v2.0). */
function useMilestone(label: string, value: number | undefined, error?: string) {
  const [message, setMessage] = useState('');
  const last = useRef(-1);
  useEffect(() => {
    if (error) {
      setMessage(`${label}: ${error}`);
      return;
    }
    if (typeof value !== 'number') return;
    const milestone = [100, 75, 50, 25].find((m) => value >= m) ?? 0;
    if (milestone > last.current && milestone > 0) {
      last.current = milestone;
      setMessage(`${label} ${milestone}%`);
    }
  }, [label, value, error]);
  return message;
}

const LiveRegion = ({ message }: { message: string }) => (
  <Box
    component="span"
    aria-live="polite"
    sx={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden', clip: 'rect(0 0 0 0)', whiteSpace: 'nowrap' }}
  >
    {message}
  </Box>
);

export interface LippoProgressProps {
  /** 0–100. Kosongkan untuk indeterminate (persentase belum diketahui). */
  value?: number;
  /** @deprecated Lihat `LippoProgressTone`. */
  tone?: LippoProgressTone;
  /** Wajib: nama proses yang diukur (juga dipakai sebagai nama aksesibel). */
  label: string;
  /** Pesan kegagalan di bawah bar (Coral 11). Bar tetap Mahogany. */
  error?: string;
  /** Sembunyikan header label dan angka (varian minimal); label tetap menjadi nama aksesibel. */
  minimal?: boolean;
  sx?: SxProps<Theme>;
}

/** Linear progress (Figma Progress / Linear). */
export function LippoLinearProgress({ value, label, error, minimal = false, sx }: LippoProgressProps) {
  const determinate = typeof value === 'number';
  const v = determinate ? clamp(value) : 0;
  const errorId = useId();
  const message = useMilestone(label, determinate ? v : undefined, error);

  return (
    <Box sx={{ position: 'relative', display: 'flex', flexDirection: 'column', gap: '6px', ...(sx as object) }}>
      {!minimal && (
        <Box sx={{ display: 'flex', justifyContent: 'space-between', gap: 1.5 }}>
          <Typography component="span" sx={{ minWidth: 0, font: 'var(--typography-inter-body-12-regular)', color: 'var(--color-text-primary)' }}>
            {label}
          </Typography>
          <Typography
            component="span"
            aria-hidden="true"
            sx={{ flexShrink: 0, textAlign: 'right', font: 'var(--typography-inter-body-12-regular)', color: 'var(--color-text-primary)' }}
          >
            {determinate ? `${Math.round(v)}%` : ''}
          </Typography>
        </Box>
      )}
      <Box
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={determinate ? Math.round(v) : undefined}
        aria-valuetext={determinate ? `${Math.round(v)}%` : 'Memuat'}
        aria-describedby={error ? errorId : undefined}
        sx={{ position: 'relative', height: 6, borderRadius: 999, overflow: 'hidden', bgcolor: TRACK }}
      >
        <Box
          sx={{
            height: 6,
            borderRadius: 999,
            bgcolor: FILL,
            ...(determinate
              ? { width: `${v}%`, transition: `width 300ms ${EASE}`, '@media (prefers-reduced-motion: reduce)': { transition: 'none' } }
              : {
                  width: '30%',
                  position: 'absolute',
                  left: 0,
                  animation: `lippoProgressSlide 1.5s ${EASE} infinite`,
                  '@keyframes lippoProgressSlide': { '0%': { left: '-30%' }, '100%': { left: '100%' } },
                  '@media (prefers-reduced-motion: reduce)': {
                    left: 0,
                    width: '100%',
                    animation: 'lippoProgressPulse 0.8s ease-in-out infinite alternate',
                    '@keyframes lippoProgressPulse': { '0%': { opacity: 0.4 }, '100%': { opacity: 1 } }
                  }
                })
          }}
        />
      </Box>
      {error && (
        <Typography id={errorId} component="span" sx={{ fontSize: '0.6875rem', lineHeight: '14px', color: 'var(--color-accent-coral-solid)' /* v2.0: Coral #F05A44 (Dark #EC7765) */ }}>
          {error}
        </Typography>
      )}
      <LiveRegion message={message} />
    </Box>
  );
}

export interface LippoCircularProgressProps {
  /** 0–100. Kosongkan untuk indeterminate. */
  value?: number;
  /** @deprecated Lihat `LippoProgressTone`. */
  tone?: LippoProgressTone;
  label: string;
  /** Tampilkan angka di tengah (hanya 64 dan 48). Default true. */
  showValue?: boolean;
  /** Figma v2.0: 64 (default), 48, 32. */
  size?: 64 | 48 | 32;
  sx?: SxProps<Theme>;
}

const STROKE: Record<number, number> = { 64: 5, 48: 4, 32: 3 };

/** Circular progress (Figma Progress / Circular). */
export function LippoCircularProgress({ value, label, showValue = true, size = 64, sx }: LippoCircularProgressProps) {
  const determinate = typeof value === 'number';
  const v = determinate ? clamp(value) : 0;
  const stroke = STROKE[size] ?? 5;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const message = useMilestone(label, determinate ? v : undefined);
  const withText = showValue && determinate && size !== 32;

  return (
    <Box
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={determinate ? Math.round(v) : undefined}
      aria-valuetext={determinate ? `${Math.round(v)}%` : 'Memuat'}
      sx={{ position: 'relative', width: size, height: size, flexShrink: 0, ...(sx as object) }}
    >
      <Box
        component="svg"
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        aria-hidden="true"
        sx={
          determinate
            ? undefined
            : {
                animation: 'lippoProgressSpin 1.4s linear infinite',
                '@keyframes lippoProgressSpin': { '100%': { transform: 'rotate(360deg)' } },
                '@media (prefers-reduced-motion: reduce)': {
                  animation: 'lippoProgressPulse 0.8s ease-in-out infinite alternate',
                  '@keyframes lippoProgressPulse': { '0%': { opacity: 0.4 }, '100%': { opacity: 1 } }
                }
              }
        }
      >
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={TRACK} strokeWidth={stroke} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={FILL}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={determinate ? c * (1 - v / 100) : c * (1 - 0.3)}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
          style={{ transition: `stroke-dashoffset 300ms ${EASE}` }}
        />
      </Box>
      {withText && (
        <Typography
          component="span"
          aria-hidden="true"
          sx={{
            position: 'absolute',
            inset: 0,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            font: size === 64 ? 'var(--typography-inter-body-14-regular)' : 'var(--typography-inter-body-12-regular)',
            color: 'var(--color-text-primary)'
          }}
        >
          {Math.round(v)}%
        </Typography>
      )}
      <LiveRegion message={message} />
    </Box>
  );
}
