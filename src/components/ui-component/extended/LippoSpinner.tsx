'use client';

import { useEffect, useRef, useState } from 'react';

import Box from '@mui/material/Box';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { SxProps, Theme } from '@mui/material/styles';

// Inventaris guideline Figma: Loading 1, 2, 3, 12. loading-5 (tiga titik, Figma Loading 5 51:7777) bukan bagian guideline; dipertahankan
// dari versi sebelumnya (dulu salah diberi nama loading-12).
export type LippoSpinnerVariant = 'loading-1' | 'loading-2' | 'loading-3' | 'loading-5' | 'loading-12';
export type LippoSpinnerSize = 'small' | 'medium' | 'large';

export interface LippoSpinnerProps {
  /** Loading 2 adalah default produk. Loading 3 tidak bergerak untuk reduced motion. */
  variant?: LippoSpinnerVariant;
  size?: LippoSpinnerSize;
  /** Gunakan label ketika konteks proses tidak jelas. */
  label?: string;
  ariaLabel?: string;
  sx?: SxProps<Theme>;
}

const SIZE: Record<LippoSpinnerSize, number> = { small: 24, medium: 32, large: 48 };

const reducedMotion = {
  '@media (prefers-reduced-motion: reduce)': {
    animation: 'none !important'
  }
};

// Figma Loading 2 (51:7739, guideline v2.0 2901:130447, dibaca 2026-11-24): cincin track penuh (Black/400; Dark #525252) dengan ketebalan
// 15% jari-jari (inner radius .85) dan kepala busur TETAP 90° Mahogany (Dark #B96464) yang berputar. Saat reduced motion otomatis diganti
// Loading 3 statis (GradientRing), sesuai guideline.
function Ring({ pixels }: { pixels: number }) {
  const stroke = 3.6;
  const r = 24 - stroke / 2;
  const quarter = (Math.PI * 2 * r) / 4;
  return (
    <Box sx={{ flexShrink: 0, width: pixels, height: pixels }} aria-hidden="true">
      <Box
        component="svg"
        viewBox="0 0 48 48"
        width={pixels}
        height={pixels}
        sx={{
          display: 'block',
          animation: 'lippo-spinner-ring 0.9s linear infinite',
          '@keyframes lippo-spinner-ring': { to: { transform: 'rotate(360deg)' } },
          '@media (prefers-reduced-motion: reduce)': { display: 'none' }
        }}
      >
        <circle cx={24} cy={24} r={r} fill="none" stroke="var(--color-black-400, #E6E9EC)" strokeWidth={stroke} />
        <Box
          component="circle"
          cx={24}
          cy={24}
          r={r}
          fill="none"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={`${quarter} ${quarter * 3}`}
          sx={{ stroke: (theme) => theme.palette.secondary.main }}
        />
      </Box>
      <Box sx={{ display: 'none', '@media (prefers-reduced-motion: reduce)': { display: 'block' } }}>
        <GradientRing pixels={pixels} />
      </Box>
    </Box>
  );
}

// Figma Loading 3 (51:7753): cincin 48, ketebalan 15% jari-jari, gradien sudut Mahogany penuh ke transparan, tanpa track. Gradien [DERIVED]
// dari tangkapan (stop Figma 0 → 0.26 putaran tidak cocok dengan tangkapan, ekor dibuat 270°).
function GradientRing({ pixels }: { pixels: number }) {
  return (
    <Box
      aria-hidden="true"
      sx={{
        width: pixels,
        height: pixels,
        flexShrink: 0,
        borderRadius: '50%',
        color: 'secondary.main',
        background: 'conic-gradient(from 180deg, transparent 0deg, currentColor 270deg, transparent 270.1deg)',
        mask: 'radial-gradient(farthest-side, transparent calc(100% - 3.6px * var(--lippo-spinner-scale, 1)), #000 calc(100% - 3.6px * var(--lippo-spinner-scale, 1) + 0.5px))',
        '--lippo-spinner-scale': pixels / 48
      }}
    />
  );
}

// Figma Loading 12 (51:7981): busur luar 48 (inner radius .9, 180° dari bawah lewat kiri ke atas) dan busur dalam 26 (inner radius .8,
// 180° dari atas lewat kanan ke bawah), Mahogany; keduanya berputar berlawanan arah.
function ArcsMark({ pixels }: { pixels: number }) {
  const spin = (direction: 'normal' | 'reverse', duration: string) => ({
    transformOrigin: '24px 24px',
    animation: `lippo-spinner-arc ${duration} linear infinite ${direction}`,
    '@keyframes lippo-spinner-arc': { to: { transform: 'rotate(360deg)' } },
    ...reducedMotion
  });
  return (
    <Box component="svg" viewBox="0 0 48 48" width={pixels} height={pixels} aria-hidden="true" sx={{ flexShrink: 0, color: 'secondary.main' }}>
      <Box component="path" d="M24 46.8A22.8 22.8 0 0 1 24 1.2" fill="none" stroke="currentColor" strokeWidth={2.4} sx={spin('normal', '1.4s')} />
      <Box component="path" d="M24 12.3A11.7 11.7 0 0 1 24 35.7" fill="none" stroke="currentColor" strokeWidth={2.6} sx={spin('reverse', '1s')} />
    </Box>
  );
}

// Figma Loading 1 (51:7677): 12 jari-jari 2×12 pada kanvas 48, abu-abu hitam → terang searah jarum jam. Warna memakai teks utama agar ikut mode.
function SpokesMark({ pixels }: { pixels: number }) {
  return (
    <Box
      component="svg"
      viewBox="0 0 48 48"
      width={pixels}
      height={pixels}
      aria-hidden="true"
      sx={{
        flexShrink: 0,
        color: 'text.primary',
        animation: 'lippo-spinner-spokes 1s steps(12) infinite',
        '@keyframes lippo-spinner-spokes': { to: { transform: 'rotate(360deg)' } },
        ...reducedMotion
      }}
    >
      {Array.from({ length: 12 }, (_, index) => (
        <rect key={index} x={23} y={0} width={2} height={12} fill="currentColor" opacity={Math.max(0.1, 1 - index * 0.085)} transform={`rotate(${-index * 30} 24 24)`} />
      ))}
    </Box>
  );
}

function SpinnerMark({ variant, pixels }: { variant: LippoSpinnerVariant; pixels: number }) {
  if (variant === 'loading-3') return <GradientRing pixels={pixels} />;
  if (variant === 'loading-12') return <ArcsMark pixels={pixels} />;
  if (variant === 'loading-1') return <SpokesMark pixels={pixels} />;

  // loading-5 (tiga titik) di luar inventaris guideline v2.0 (hanya Loading 2 lingkaran, Loading 9 horizontal; 1, 3, 12 sekunder): deprecated.
  if (variant === 'loading-5') {
    const dot = Math.max(4, Math.round(pixels / 7));
    return (
      <Stack
        direction="row"
        spacing={0.5}
        alignItems="center"
        sx={{ width: pixels, height: pixels, justifyContent: 'center' }}
        aria-hidden="true"
      >
        {[0, 1, 2].map((index) => (
          <Box
            key={index}
            sx={{
              width: dot,
              height: dot,
              borderRadius: '50%',
              bgcolor: 'secondary.main',
              animation: 'lippo-spinner-dot 900ms ease-in-out infinite',
              animationDelay: `${index * 120}ms`,
              '@keyframes lippo-spinner-dot': {
                '0%, 80%, 100%': { opacity: 0.35, transform: 'scale(0.75)' },
                '40%': { opacity: 1, transform: 'scale(1)' }
              },
              ...reducedMotion
            }}
          />
        ))}
      </Stack>
    );
  }

  return <Ring pixels={pixels} />;
}

export default function LippoSpinner({
  variant = 'loading-2',
  size = 'medium',
  label,
  ariaLabel = label || 'Memuat',
  sx
}: LippoSpinnerProps) {
  const pixels = SIZE[size];

  return (
    <Stack role="status" aria-live="polite" aria-busy="true" aria-label={ariaLabel} direction="row" alignItems="center" spacing={1} sx={sx}>
      <SpinnerMark variant={variant} pixels={pixels} />
      {label && (
        <Typography variant="body2" color="text.primary">
          {label}
        </Typography>
      )}
    </Stack>
  );
}

/**
 * Waktu tampil spinner (guideline v2.0 2901:130447): tunda 300 ms (respons lebih cepat tidak menampilkan spinner), bila sudah tampil minimal 500 ms.
 * Pakai `const show = useSpinnerTiming(loading)` lalu render LippoSpinner hanya saat `show`. Batas 10 s + "Coba Lagi" ditangani pemanggil.
 */
export function useSpinnerTiming(loading: boolean, delay = 300, minDuration = 500) {
  const [show, setShow] = useState(false);
  const shownAt = useRef(0);
  useEffect(() => {
    if (loading) {
      const timer = window.setTimeout(() => {
        shownAt.current = Date.now();
        setShow(true);
      }, delay);
      return () => window.clearTimeout(timer);
    }
    if (!show) return undefined;
    const rest = Math.max(0, minDuration - (Date.now() - shownAt.current));
    const timer = window.setTimeout(() => setShow(false), rest);
    return () => window.clearTimeout(timer);
  }, [loading, delay, minDuration, show]);
  return show;
}
