'use client';

import Tooltip, { TooltipProps } from '@mui/material/Tooltip';

// ==============================|| LIPPO TOOLTIP (Figma Tooltip 292:3518, guideline v2.0 2901:138054 / 2901:138193, dibaca 2026-11-24) ||============================== //
// Treatment default = DARK di kanvas terang (WAJIB, 2901:138068): Dark Mode Black/800 #1A1918 + teks Dark White, tanpa bayangan; di dark mode
// otomatis dibalik menjadi terang (lewat --lippo-tooltip-* di styles/lippoland-dark.css). `treatment="light"` memaksa versi terang.
// Type Simple (default): padding 6/10, radius 6, beak 10×8 di tengah, teks Regular 12/16. Type Corners (`corner`): padding 12, radius 8 dengan
// sudut dekat beak 0, beak 16×8 menempel di sudut; WAJIB bila pemicu < 120px dari tepi viewport (2901:138112).
// Muncul setelah 300 ms (hover dan focus), ESC menutup; isi murni teks (tanpa tombol/tautan/form: pakai Popover).
export type LippoTooltipTreatment = 'dark' | 'light';

export interface LippoTooltipProps extends TooltipProps {
  treatment?: LippoTooltipTreatment;
  /** Type=Corners: beak di sudut, untuk pemicu dekat tepi viewport (placement *-start / *-end) */
  corner?: boolean;
}

const CORNER_RADIUS: Record<string, string> = {
  'top-start': '8px 8px 8px 0',
  'top-end': '8px 8px 0 8px',
  'bottom-start': '0 8px 8px 8px',
  'bottom-end': '8px 0 8px 8px'
};

export default function LippoTooltip({ children, componentsProps, treatment = 'dark', corner = false, placement, ...others }: LippoTooltipProps) {
  const cornerPlacement = corner ? (placement && CORNER_RADIUS[placement] ? placement : 'top-start') : placement;
  const up = cornerPlacement?.startsWith('top');
  const atEnd = cornerPlacement?.endsWith('end');
  return (
    <Tooltip
      {...others}
      placement={cornerPlacement}
      arrow={!corner}
      componentsProps={{
        ...componentsProps,
        tooltip: {
          ...componentsProps?.tooltip,
          className: `${componentsProps?.tooltip?.className || ''} ${treatment === 'light' ? 'LippoTooltip-light' : ''} ${corner ? 'LippoTooltip-corner' : ''}`.trim(),
          ...(corner && {
            sx: {
              position: 'relative',
              padding: '12px',
              borderRadius: CORNER_RADIUS[cornerPlacement as string],
              // beak 16×8 menempel di sudut (rata dengan tepi badan tooltip)
              '&::before': {
                content: '""',
                position: 'absolute',
                [atEnd ? 'right' : 'left']: 0,
                [up ? 'bottom' : 'top']: -8,
                width: 0,
                height: 0,
                borderStyle: 'solid',
                borderWidth: up ? (atEnd ? '8px 0 0 16px' : '8px 16px 0 0') : atEnd ? '0 0 8px 16px' : '0 16px 8px 0',
                borderColor: up ? 'currentColor transparent transparent transparent' : 'transparent transparent currentColor transparent',
                color: 'var(--lippo-tip-bg)'
              }
            }
          })
        }
      }}
    >
      {children}
    </Tooltip>
  );
}
