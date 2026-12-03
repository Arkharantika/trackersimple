// material-ui
import { Megaphone as IconMegaphone } from '@phosphor-icons/react';
import Box from '@mui/material/Box';
import ButtonBase from '@mui/material/ButtonBase';
import Typography from '@mui/material/Typography';

import { SIDEBAR_VARIANT } from 'config';

// ==============================|| SIDEBAR - NOTICE CARD (Figma: Side Navigation > Side Menu > Notice) ||============================== //
// Expand  : 248×240, radius 16, padding 16/16/20/16, ikon 16 + judul 16/24 Medium + isi 12/16, tombol putih (border Mahogany, radius 8, 12/16 Semibold).
// Collapse: lingkaran 52 (sidebar 84 = 16 + 52 + 16) dengan ikon 24 dan titik koral 6.4 di kanan atas.
// Light: bg Mahogany/700, pola opacity 20%. Brand: expand bg Mahogany/600 (pola 25%), collapse bg Mahogany/200 (pola 10%).
// Pola: public/assets/images/layout/lippoland-pattern.png (diekspor dari Figma).

const PATTERN_SRC = '/assets/images/layout/lippoland-pattern.png';

interface Props {
  title?: string;
  message?: string;
  buttonLabel?: string;
  collapsed?: boolean;
  onClick?: () => void;
}

// Pola dekoratif: kotak berputar -90° dengan gambar terpotong, posisi persis Figma (left -75, top 0).
const Pattern = ({ collapsed, opacity }: { collapsed: boolean; opacity: number }) => {
  const outer = collapsed ? { w: 191, h: 413 } : { w: 390, h: 844 };
  const inner = collapsed ? { w: 413, h: 191 } : { w: 844, h: 390 };
  return (
    <Box
      aria-hidden
      sx={{
        position: 'absolute',
        left: -75,
        top: 0,
        width: outer.w,
        height: outer.h,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        overflow: 'hidden',
        pointerEvents: 'none'
      }}
    >
      <Box sx={{ position: 'relative', flex: 'none', width: inner.w, height: inner.h, transform: 'rotate(-90deg)' }}>
        <Box sx={{ position: 'absolute', inset: 0, opacity, overflow: 'hidden' }}>
          <Box
            component="img"
            src={PATTERN_SRC}
            alt=""
            sx={{ position: 'absolute', maxWidth: 'none', height: '182.95%', width: '130.37%', left: '-15.17%', top: '-40.78%' }}
          />
        </Box>
      </Box>
    </Box>
  );
};

const NoticeCard = ({
  title = 'Notice',
  message = 'Lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do eiusmod tempor incididunt ut labore et dolore magna aliqua.',
  buttonLabel = 'Button',
  collapsed = false,
  onClick
}: Props) => {
  const brand = SIDEBAR_VARIANT === 'brand';

  if (collapsed) {
    const bg = brand ? 'var(--color-mahogany-200)' : 'var(--lippo-solid-mahogany, var(--color-mahogany-700))';
    const fg = brand ? 'var(--color-mahogany-700)' : 'var(--color-primary-white)';
    return (
      <Box sx={{ position: 'relative', width: 52, height: 52, flexShrink: 0, mt: 'auto' }}>
        <ButtonBase
          onClick={onClick}
          aria-label={`${title}: ${message}`}
          sx={{
            position: 'relative',
            overflow: 'hidden',
            width: 52,
            height: 52,
            borderRadius: '1000px',
            bgcolor: bg,
            color: fg,
            '&.Mui-focusVisible': { outline: '2px solid var(--color-mahogany-700)', outlineOffset: 2 }
          }}
        >
          <Pattern collapsed opacity={brand ? 0.1 : 0.2} />
          <Box sx={{ position: 'relative', display: 'flex' }}>
            <IconMegaphone size={24} />
          </Box>
        </ButtonBase>
        <Box
          aria-hidden
          sx={{ position: 'absolute', left: 46.8, top: 0, width: 6.4, height: 6.4, borderRadius: '50%', bgcolor: 'var(--color-accent-coral-solid)' }}
        />
      </Box>
    );
  }

  // Dark (Side Menu 2285:32037): kartu #121212 (Dark Black/900), tombol bergaris Dark Mahogany/200 tanpa isi
  const bg = brand ? 'var(--color-mahogany-600)' : 'var(--lippo-notice-bg, var(--lippo-solid-mahogany, var(--color-mahogany-700)))';
  const fg = 'var(--color-primary-white)';
  return (
    <Box
      sx={{
        position: 'relative',
        overflow: 'hidden',
        borderRadius: 'calc(var(--radius-sm) * 2)',
        bgcolor: bg,
        color: fg,
        height: 240,
        whiteSpace: 'normal', // drawer memakai nowrap; isi Notice harus membungkus
        p: '16px 16px 20px',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        mt: 'auto'
      }}
    >
      <Pattern collapsed={false} opacity={brand ? 0.25 : 0.2} />
      <Box sx={{ position: 'relative', display: 'flex', flexDirection: 'column', gap: 1 }}>
        <IconMegaphone size={16} />
        <Typography sx={{ fontSize: '1rem', lineHeight: '24px', fontWeight: 500, color: fg }}>{title}</Typography>
        <Typography sx={{ fontSize: '0.75rem', lineHeight: '16px', color: fg }}>{message}</Typography>
      </Box>
      <ButtonBase
        onClick={onClick}
        sx={{
          position: 'relative',
          width: '100%',
          px: '12px',
          py: '10px',
          borderRadius: '8px',
          border: '1px solid var(--lippo-notice-btn, var(--color-mahogany-700))',
          bgcolor: 'var(--lippo-notice-btn-bg, var(--color-background-primary))',
          color: 'var(--lippo-notice-btn, var(--color-mahogany-700))',
          fontSize: '0.75rem',
          lineHeight: '16px',
          fontWeight: 600,
          '&:hover': { bgcolor: 'var(--color-mahogany-200)' },
          '&:active': { bgcolor: 'var(--color-mahogany-300)' },
          '&.Mui-focusVisible': { outline: '2px solid var(--color-primary-white)', outlineOffset: 2 }
        }}
      >
        {buttonLabel}
      </ButtonBase>
    </Box>
  );
};

export default NoticeCard;
