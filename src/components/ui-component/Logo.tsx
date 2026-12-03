'use client';

// material-ui
import { useTheme } from '@mui/material/styles';
import Box from '@mui/material/Box';

// types
import { ThemeMode } from 'types/config';

// ==============================|| LOGO - PARADISALAND ||============================== //
// Mengadopsi identitas tipografi geometris Mahogany / Ivory dari template, direbrand menjadi ParadisaLand.

export type LogoVariant = 'mahogany' | 'coral' | 'brass' | 'ivory' | 'black';

const VARIANT_COLORS: Record<LogoVariant, string> = {
  mahogany: '#602626',
  coral: '#F05A44',
  brass: '#8B794F',
  ivory: '#F1F1F1',
  black: '#020617'
};

const Logo = ({
  inverse = false,
  width = 160,
  variant
}: {
  inverse?: boolean;
  width?: number;
  variant?: LogoVariant;
}) => {
  const theme = useTheme();
  const isDark = theme.palette.mode === ThemeMode.DARK || inverse;
  const fill = variant ? VARIANT_COLORS[variant] : isDark ? '#F1F1F1' : '#602626';
  const accent = isDark ? '#D6B88C' : '#8B794F';

  return (
    <Box
      component="span"
      role="img"
      aria-label="ParadisaLand"
      sx={{
        display: 'inline-flex',
        alignItems: 'center',
        lineHeight: 1,
        userSelect: 'none',
        width,
        maxWidth: '100%'
      }}
    >
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 218 42"
        width={width}
        height={Math.round(width * (42 / 218))}
        style={{ display: 'block', width: '100%', height: 'auto' }}
        aria-hidden="true"
      >
        {/* Architectural P monogram */}
        <rect x="0" y="5" width="32" height="32" rx="7" fill={fill} />
        <path
          d="M10.5 29V13h6.4c3.4 0 5.6 2 5.6 5.1 0 3.1-2.2 5.1-5.6 5.1h-3.1V29h-3.3zm3.3-8.5h2.9c1.5 0 2.5-.9 2.5-2.4s-1-2.4-2.5-2.4h-2.9v4.8z"
          fill={isDark ? '#1A1918' : '#FFFFFF'}
        />
        <rect x="24" y="29" width="4" height="4" rx="1" fill={accent} />

        {/* Wordmark ParadisaLand */}
        <text
          x="42"
          y="29"
          fill={fill}
          fontFamily="var(--font-family-inter), Inter, system-ui, -apple-system, sans-serif"
          fontSize="24"
          fontWeight="700"
          letterSpacing="-0.8"
        >
          Paradisa<tspan fontWeight="500" fill={accent}>Land</tspan>
        </text>
      </svg>
    </Box>
  );
};

export default Logo;
