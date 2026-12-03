'use client';

import { User as IconUser, WarningCircle as IconWarningCircle } from '@phosphor-icons/react';
import { ReactNode, SyntheticEvent, useEffect, useState } from 'react';

import MuiAvatar, { AvatarProps } from '@mui/material/Avatar';
import MuiAvatarGroup, { AvatarGroupProps } from '@mui/material/AvatarGroup';
import Box from '@mui/material/Box';
import CircularProgress from '@mui/material/CircularProgress';
import { OverridableComponent } from '@mui/material/OverridableComponent';

import { LinkTarget } from 'types';

// Avatar v2.0 (set 2991:82509, guideline 2994:83710, dibaca 2026-11-24): Type Image/Initials/Icon × Size Large 48 / Medium 40 / Small 32 /
// XSmall 24; Initials dan Icon berisi Mahogany/600 #784747 (Dark #713333) dengan teks/ikon putih; status di kanan bawah 12/10/8/6
// bercincin 2/2/1.5/1.5. `shape="square"`, `treatment`, `loading`, `error` tidak ada lagi di Figma (dipertahankan untuk kompatibilitas).
export type LippoAvatarSize = 'xsmall' | 'small' | 'medium' | 'large';
export type LippoAvatarShape = 'rounded' | 'square';
/** `active` = alias lama untuk `online`. */
export type LippoAvatarStatus = 'default' | 'online' | 'busy' | 'away' | 'offline' | 'active';
export type LippoAvatarTreatment = 'filled' | 'outline' | 'selected';

type LegacyAvatarSize = 'badge' | 'xs' | 'sm' | 'md' | 'lg' | 'xl';

export interface LippoAvatarProps extends Omit<AvatarProps, 'variant'> {
  alt?: string;
  src?: string;
  className?: string;
  color?: string;
  component?: OverridableComponent<any>;
  target?: LinkTarget;
  href?: string;
  children?: ReactNode;
  /** @deprecated Gunakan treatment="outline". */
  outline?: boolean;
  size?: LippoAvatarSize | LegacyAvatarSize;
  shape?: LippoAvatarShape;
  status?: LippoAvatarStatus;
  treatment?: LippoAvatarTreatment;
  loading?: boolean;
  error?: boolean;
  fallbackIcon?: ReactNode;
}

const sizeMap: Record<NonNullable<LippoAvatarProps['size']>, number> = {
  xsmall: 24,
  small: 32,
  medium: 40,
  large: 48,
  // Alias lama dipertahankan untuk halaman Berry yang sudah ada.
  badge: 28,
  xs: 34,
  sm: 40,
  md: 60,
  lg: 72,
  xl: 82
};

const statusSize = (size: number) => (size <= 24 ? 6 : size <= 32 ? 8 : size <= 40 ? 10 : 12);
const statusRing = (size: number) => (size <= 32 ? 1.5 : 2);
const fontSizeFor = (size: number) => (size <= 24 ? '0.625rem' : size <= 32 ? '0.75rem' : size <= 40 ? '1rem' : '1.125rem');
const iconSizeFor = (size: number) => (size <= 24 ? 14 : size <= 32 ? 16 : 20);
// Warna status: padanan token terdekat (guideline menulis hex tanpa variabel, lihat designer-questions N)
const STATUS: Record<'online' | 'busy' | 'away' | 'offline', { color: string; label: string }> = {
  online: { color: 'var(--color-accent-green-solid)', label: 'Online' },
  busy: { color: 'var(--color-accent-coral-solid)', label: 'Sibuk' },
  away: { color: 'var(--color-accent-yellow-solid)', label: 'Tidak di tempat' },
  offline: { color: 'var(--color-black-600)', label: 'Offline' }
};

export function LippoAvatar({
  alt,
  src,
  children,
  color,
  outline = false,
  size = 'medium',
  shape = 'rounded',
  status = 'default',
  treatment = 'filled',
  loading = false,
  error = false,
  fallbackIcon,
  imgProps,
  sx,
  ...others
}: LippoAvatarProps) {
  const [imageFailed, setImageFailed] = useState(false);
  const dimension = sizeMap[size];
  const resolvedTreatment = outline ? 'outline' : treatment;
  const isInitials = typeof children === 'string' && !color && !loading && !error && resolvedTreatment === 'filled';
  const showError = error || (imageFailed && !children && !fallbackIcon);

  useEffect(() => setImageFailed(false), [src]);

  const handleImageError = (event: SyntheticEvent<HTMLImageElement>) => {
    setImageFailed(true);
    imgProps?.onError?.(event);
  };

  let content = children;
  if (loading) content = <CircularProgress size={Math.min(24, dimension / 2)} thickness={2.5} aria-hidden="true" />;
  else if (showError) content = <IconWarningCircle size={Math.min(24, dimension * 0.44)} aria-hidden="true" />;
  else if (imageFailed && fallbackIcon) content = fallbackIcon;
  else if (!src && !children) content = fallbackIcon || <IconUser size={iconSizeFor(dimension)} aria-hidden="true" />;
  const isIcon = !src && !children && !fallbackIcon && !loading && !showError && !color;

  const avatar = (
    <MuiAvatar
      alt={alt}
      src={loading || imageFailed || showError ? undefined : src}
      imgProps={{ ...imgProps, onError: handleImageError }}
      variant={shape === 'square' ? 'rounded' : 'circular'}
      aria-busy={loading || undefined}
      aria-label={(loading && `${alt || 'Avatar'} loading`) || (showError && `${alt || 'Avatar'} unavailable`) || undefined}
      sx={{
        width: dimension,
        height: dimension,
        boxSizing: 'border-box',
        borderRadius: shape === 'square' ? '8px' : '50%',
        bgcolor: color && resolvedTreatment === 'filled' ? `${color}.main` : 'var(--lippo-avatar-bg, var(--color-mahogany-300, #F5EBEB))',
        color: color ? `${color}.main` : 'var(--lippo-avatar-text, var(--color-mahogany-700, #602626))',
        // v2.0: Initials dan Icon berisi Mahogany/600 (Dark #713333), teks/ikon putih Medium 18/16/12/10
        ...((isInitials || isIcon) && {
          bgcolor: 'var(--lippo-avatar-solid-bg, var(--color-mahogany-600, #784747))',
          color: '#FFFFFF'
        }),
        fontSize: fontSizeFor(dimension),
        fontWeight: 500,
        lineHeight: 1,
        ...(color && resolvedTreatment === 'filled' && { color: 'common.white' }),
        ...(resolvedTreatment === 'outline' && {
          bgcolor: 'background.paper',
          border: '1px solid var(--color-black-400, #E6E9EC)'
        }),
        ...(resolvedTreatment === 'selected' && { border: '2px solid var(--color-mahogany-700, #602626)' }),
        ...sx
      }}
      {...others}
    >
      {content}
    </MuiAvatar>
  );

  if (status === 'default') return avatar;

  const st = STATUS[status === 'active' ? 'online' : status];
  const dot = statusSize(dimension);
  return (
    <Box sx={{ position: 'relative', display: 'inline-flex', flexShrink: 0 }}>
      {avatar}
      <Box
        component="span"
        role="img"
        aria-label={`Status: ${st.label}`}
        sx={{
          position: 'absolute',
          right: 0,
          bottom: 0,
          width: dot,
          height: dot,
          boxSizing: 'border-box',
          border: `${statusRing(dimension)}px solid`,
          borderColor: 'background.paper',
          borderRadius: '50%',
          bgcolor: st.color
        }}
      />
    </Box>
  );
}

// v2.0 Group (2993:83324): avatar 40 tumpang 10, tiga avatar + penghitung "+N" (max 4); penghitung Mahogany/300 + teks Mahogany 12
// (Dark #3C3837 + #C98787).
export function LippoAvatarGroup({ max = 4, spacing = 10, sx, slotProps, ...props }: AvatarGroupProps) {
  return (
    <MuiAvatarGroup
      max={max}
      spacing={spacing}
      slotProps={{
        ...slotProps,
        additionalAvatar: {
          ...slotProps?.additionalAvatar,
          sx: {
            bgcolor: 'var(--lippo-avatar-counter-bg, var(--color-mahogany-300)) !important',
            color: 'var(--lippo-avatar-counter-text, var(--color-mahogany-700)) !important'
          }
        }
      }}
      sx={{
        justifyContent: 'flex-end',
        '& .MuiAvatar-root': {
          width: 40,
          height: 40,
          boxSizing: 'border-box',
          border: '2px solid',
          borderColor: 'background.paper',
          bgcolor: 'var(--lippo-avatar-solid-bg, var(--color-mahogany-600, #784747))',
          color: '#FFFFFF',
          fontSize: '0.75rem',
          fontWeight: 500
        },
        ...sx
      }}
      {...props}
    />
  );
}

export default LippoAvatar;
