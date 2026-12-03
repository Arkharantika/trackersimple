import { CheckCircle as IconSuccess, Info as IconInfo, Warning as IconWarning, X as IconX } from '@phosphor-icons/react';
import { ReactNode } from 'react';

import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import IconButton from '@mui/material/IconButton';
import Paper, { PaperProps } from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';

export type LippoToastSeverity = 'error' | 'info' | 'secondary' | 'success' | 'warning';
export type LippoToastSize = 'medium' | 'small';
// Figma Toast & Snackbar v2.0 (set 2765:66570, guideline 2767:68690, dibaca 2026-11-24): hanya dua Variant.
//  - solid    = Floating Toast/Snackbar sementara (default): latar warna state, teks dan ikon warna Tint; Dark: judul #1A1918, deskripsi #3C3837.
//  - outlined = status inline yang menetap: latar Tint + stroke 0.5 (kiri 2), TANPA aksi dan tanpa tombol tutup.
// `primary`, `surface` (dulu Outlined) dan `soft` (dulu Solid Secondary) deprecated: dipetakan ke `outlined`.
export type LippoToastTreatment = 'solid' | 'outlined' | 'primary' | 'soft' | 'surface';

export interface LippoToastAction {
  label: string;
  onClick: () => void;
}

export interface LippoToastProps extends Omit<PaperProps, 'title'> {
  actions?: LippoToastAction[];
  description?: ReactNode;
  onClose?: () => void;
  severity?: LippoToastSeverity;
  size?: LippoToastSize;
  title: ReactNode;
  treatment?: LippoToastTreatment;
}

// Ikon per state (Figma 241:19535–241:19554, 263:21158): success check-circle-fill, info info-fill, error x-fill, warning dan neutral warning-fill.
// Lingkaran ikon: 10% untuk success/info/error, 15% untuk warning dan neutral.
const icons = { error: IconX, info: IconInfo, secondary: IconWarning, success: IconSuccess, warning: IconWarning } as const;
const iconTint = { error: 10, info: 10, secondary: 15, success: 10, warning: 15 } as const;

const colors = {
  error: { solid: 'var(--color-accent-coral-solid)', soft: 'var(--color-accent-coral-background-fill)' },
  info: { solid: 'var(--color-accent-blue-solid)', soft: 'var(--color-accent-blue-background-fill)' },
  secondary: { solid: 'var(--color-black-800)', soft: 'var(--color-black-300)' },
  success: { solid: 'var(--color-accent-green-solid)', soft: 'var(--color-accent-green-background-fill)' },
  warning: { solid: 'var(--color-accent-yellow-solid)', soft: 'var(--color-accent-yellow-background-fill)' }
} as const;

// Snackbar: aksi teks bergaris bawah 12/16 Semi Bold, jarak 12, maksimal 2 aksi (hanya Variant Solid).
export default function LippoToast({
  actions = [],
  description,
  onClose,
  severity = 'info',
  size = 'medium',
  sx,
  title,
  treatment = 'solid',
  ...others
}: LippoToastProps) {
  const palette = colors[severity];
  const SeverityIcon = icons[severity];
  const isSolid = treatment === 'solid';
  const compact = size === 'small';
  // Solid: judul, ikon, dan aksi memakai warna Tint state (Light); di Dark judul #1A1918 dan deskripsi #3C3837 (--lippo-toast-solid-* di lippoland-dark.css)
  const onSolid = `var(--lippo-toast-solid-title, ${palette.soft})`;
  const onSolidDesc = `var(--lippo-toast-solid-desc, ${palette.soft})`;
  const foreground = isSolid ? onSolid : severity === 'secondary' ? 'var(--color-black-800)' : palette.solid;
  // Outlined = status menetap: tanpa aksi dan tanpa tombol tutup (Accessory=Default)
  const shownActions = isSolid ? actions.slice(0, 2) : [];
  const closeHandler = isSolid ? onClose : undefined;

  return (
    <Paper
      {...others}
      elevation={0}
      role={severity === 'error' ? 'alert' : 'status'}
      aria-live={severity === 'error' ? 'assertive' : 'polite'}
      aria-atomic="true"
      sx={[
        {
          alignItems: 'center',
          bgcolor: isSolid ? palette.solid : palette.soft,
          border: isSolid ? 0 : `0.5px solid ${palette.solid}`,
          borderLeftWidth: isSolid ? 0 : 2,
          borderRadius: '8px',
          color: isSolid ? onSolid : 'var(--color-text-primary)',
          display: 'flex',
          gap: 'var(--spacing-md)',
          minHeight: compact ? 60 : 68,
          // Figma: stroke di dalam dan tidak mendorong isi. Solid padding 12; Outlined padding 12/12/12/16 dikurangi stroke 0.5 (kiri 2).
          p: isSolid ? 'var(--padding-md)' : '11.5px',
          pl: isSolid ? 'var(--padding-md)' : '14px',
          width: '100%'
        },
        ...(Array.isArray(sx) ? sx : [sx])
      ]}
    >
      <Box
        sx={{
          alignItems: 'center',
          bgcolor: isSolid
            ? `var(--lippo-toast-solid-icon-bg, color-mix(in srgb, ${palette.soft} 20%, transparent))`
            : `color-mix(in srgb, ${palette.solid} ${iconTint[severity]}%, transparent)`,
          borderRadius: '50%',
          color: foreground,
          display: 'flex',
          flex: '0 0 auto',
          justifyContent: 'center',
          height: 30,
          width: 30
        }}
      >
        <SeverityIcon aria-hidden size={14} weight="fill" />
      </Box>

      <Box sx={{ flex: 1, minWidth: 0 }}>
        <Typography color={foreground} fontSize={compact ? 12 : 14} fontWeight={600} lineHeight={compact ? '16px' : '20px'}>
          {title}
        </Typography>
        {description && (
          <Typography
            color={isSolid ? onSolidDesc : 'var(--color-black-800)'}
            fontSize={compact ? 12 : 14}
            lineHeight={compact ? '16px' : '20px'}
            mt="var(--spacing-xxs)"
          >
            {description}
          </Typography>
        )}
      </Box>

      {(shownActions.length > 0 || closeHandler) && (
        <Stack alignItems="center" direction="row" spacing="12px" sx={{ alignSelf: 'center', flex: '0 0 auto' }}>
          {shownActions.map((action) => (
            <Button
              key={action.label}
              onClick={action.onClick}
              size="small"
              sx={{ color: onSolid, minWidth: 0, minHeight: 0, p: 0, fontSize: '0.75rem', lineHeight: '16px', fontWeight: 600, textDecoration: 'underline' }}
            >
              {action.label}
            </Button>
          ))}
          {closeHandler && (
            <IconButton aria-label="Tutup notifikasi" onClick={closeHandler} size="small" sx={{ color: foreground }}>
              <IconX aria-hidden size={14} />
            </IconButton>
          )}
        </Stack>
      )}
    </Paper>
  );
}
