import { ReactElement } from 'react';

import Tooltip from '@mui/material/Tooltip';

// ==============================|| MICRO-TOOLTIP (Figma Tooltip: Type=Micro) ||============================== //
// Pola utilitas untuk label ikon (sidebar collapsed, icon button, aksi tabel). Spesifikasi (Figma page Tooltip › Micro-Tooltips 2691:47399,
// Layout › "Layout Specs - Sidebar Hover Tooltip" 2696:48913, instance 2691:47306), dibaca 2026-10-22:
//  - teks murni 1–3 kata, tanpa shortcut/tombol; Inter 12 Medium; hug; tinggi 27 (padding 10/6), radius 6
//  - beak 8×10 menunjuk ke pemicu; pada sidebar collapsed ujung beak menempel (flush 0) ke garis tepi sidebar (x = 84)
//  - permukaan gelap (Dark Black/800 + teks Dark White; di dark mode dibalik jadi terang), TANPA bayangan
//  - 2026-11-24 (Tooltip guideline v2.0 + Layout 2901:135819): sidebar collapsed memakai Type Simple Left: tinggi 28 (padding 6/10), Regular 12/16;
//    muncul setelah 300ms, hilang 150ms; ikut muncul saat pemicu menerima focus-visible; tanpa backdrop
export interface LippoMicroTooltipProps {
  title: string;
  children: ReactElement;
  placement?: 'bottom' | 'left' | 'right' | 'top';
  /** jarak (px) dari tepi pemicu ke ujung beak; sidebar collapsed memakai 16 agar ujung beak tepat di tepi sidebar */
  gap?: number;
  disabled?: boolean;
}

const BEAK_W = 8;
const BEAK_H = 10;

// beak segitiga dibuat dengan border CSS pada ::before bubble
const beakSx = (placement: NonNullable<LippoMicroTooltipProps['placement']>) => {
  const bg = 'var(--lippo-micro-tip-bg, var(--color-dark-black-800))';
  switch (placement) {
    case 'right':
      return { left: -BEAK_W, top: '50%', transform: 'translateY(-50%)', borderWidth: `${BEAK_H / 2}px ${BEAK_W}px ${BEAK_H / 2}px 0`, borderColor: `transparent ${bg} transparent transparent` };
    case 'left':
      return { right: -BEAK_W, top: '50%', transform: 'translateY(-50%)', borderWidth: `${BEAK_H / 2}px 0 ${BEAK_H / 2}px ${BEAK_W}px`, borderColor: `transparent transparent transparent ${bg}` };
    case 'bottom':
      return { top: -BEAK_W, left: '50%', transform: 'translateX(-50%)', borderWidth: `0 ${BEAK_H / 2}px ${BEAK_W}px ${BEAK_H / 2}px`, borderColor: `transparent transparent ${bg} transparent` };
    default:
      return { bottom: -BEAK_W, left: '50%', transform: 'translateX(-50%)', borderWidth: `${BEAK_W}px ${BEAK_H / 2}px 0 ${BEAK_H / 2}px`, borderColor: `${bg} transparent transparent transparent` };
  }
};

export default function LippoMicroTooltip({ title, children, placement = 'right', gap = 4, disabled = false }: LippoMicroTooltipProps) {
  if (disabled) return children;
  return (
    <Tooltip
      title={title}
      placement={placement}
      enterDelay={300}
      leaveDelay={0}
      TransitionProps={{ timeout: { enter: 100, exit: 150 } }}
      slotProps={{
        popper: { modifiers: [{ name: 'offset', options: { offset: [0, gap + BEAK_W] } }] },
        tooltip: {
          sx: {
            position: 'relative',
            m: '0 !important', // tanpa margin bawaan MUI (14px) agar jarak pemicu → beak tepat
            px: '10px',
            py: '6px',
            borderRadius: '6px',
            bgcolor: 'var(--lippo-micro-tip-bg, var(--color-dark-black-800))',
            color: 'var(--lippo-micro-tip-text, var(--color-dark-primary-white))',
            fontSize: '0.75rem',
            fontWeight: 400,
            lineHeight: '16px',
            boxShadow: 'none',
            '&::before': { content: '""', position: 'absolute', width: 0, height: 0, borderStyle: 'solid', ...beakSx(placement) }
          }
        }
      }}
    >
      {children}
    </Tooltip>
  );
}
