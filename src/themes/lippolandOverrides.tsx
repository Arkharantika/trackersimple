// LippoLand Global Design System — override komponen MUI (sumber: Figma F0h3AEYG4RbZHPFmJYWaSw)
// Diterapkan di mode light dan dark (dark mode standar sejak 2026-10-20). Warna memakai CSS variable dari
// styles/lippoland-tokens.css; di dark, nilainya dipetakan oleh styles/lippoland-dark.css (html[data-theme=dark]).
// Fallback hex hanya dipakai bila CSS belum termuat.
// Nilai bertanda [FIGMA-COMPONENT] diambil dari komponen Figma, bukan dari token (belum ada tokennya).
// Nilai bertanda [DERIVED] belum didefinisikan di Figma (mis. state focus/hover field) — konfirmasi desainer.

import { CaretDown as IconCaretDown } from '@phosphor-icons/react';
import TableSortIcon from 'components/ui-component/extended/TableSortIcon';
import { Theme } from '@mui/material/styles';

// Varian Separator Figma: Dashed (lihat MuiDivider di bawah)
declare module '@mui/material/Divider' {
  interface DividerPropsVariantOverrides {
    dashed: true;
  }
}


const SelectCaret = (props: any) => <IconCaretDown {...props} />; // Figma: ph:caret-down 16px

const t = (name: string, fallback: string) => `var(--${name}, ${fallback})`;

const C = {
  white: t('color-primary-white', '#FFFFFF'),
  surface: t('color-background-primary', '#FFFFFF'), // permukaan (field, menu, kartu); di dark = Dark Black/800
  black900: t('color-black-900', '#020617'), // text primary
  black800: t('color-black-800', '#6C7583'), // text secondary
  black700: t('color-black-700', '#9BA4B1'), // text tertiary / placeholder
  black600: t('color-black-600', '#C3CBD5'),
  black500: t('color-black-500', '#D1D6DB'),
  black400: t('color-black-400', '#E6E9EC'), // border komponen (= token semantik border-primary sejak Figma 2026-10-20)
  black300: t('color-black-300', '#F1F5F9'),
  black200: t('color-black-200', '#F9FAFB'),
  m700: t('color-mahogany-700', '#602626'),
  m600: t('color-mahogany-600', '#784747'),
  m500: t('color-mahogany-500', '#987272'),
  m400: t('color-mahogany-400', '#D7C9C9'),
  m300: t('color-mahogany-300', '#F5EBEB'),
  m200: t('color-mahogany-200', '#F9F6F6'),
  b700: t('color-brass-700', '#8B794F'),
  b600: t('color-brass-600', '#A49572'),
  b500: t('color-brass-500', '#BDB295'),
  b400: t('color-brass-400', '#D6CEB8'),
  b300: t('color-brass-300', '#EFEBDB'),
  b200: t('color-brass-200', '#FBF9ED'),
  coral: t('color-accent-coral-solid', '#F05A44'),
  coralBg: t('color-accent-coral-background-fill', '#FEF2F0'),
  green: t('color-accent-green-solid', '#22BB68'),
  greenBg: t('color-accent-green-background-fill', '#EDF6F2'),
  blue: t('color-accent-blue-solid', '#4294FA'),
  blueBg: t('color-accent-blue-background-fill', '#EFF4FF'),
  yellow: t('color-accent-yellow-solid', '#F0B51D'),
  yellowBg: t('color-accent-yellow-background-fill', '#FDF7E9')
};

// ---- Button: Type (Solid/Outline/Ghost) x Variant (Primary/Secondary/Destructive) ----
// MUI contained = Solid, outlined = Outline, text = Ghost.
// color="secondary" = Primary Mahogany (default) | color="primary" = Primary Brass ("Button 2" di Figma)
// color="error" = Destructive | color="inherit" = Variant "Secondary" di Figma
// Permukaan solid Mahogany dengan teks putih (tombol Solid, hari terpilih, halaman aktif, avatar grup, tooltip gelap).
const SOLID_M = t('lippo-solid-mahogany', C.m700);

// solid/hover/press = latar tombol Solid, onSolid = teksnya. Di dark diganti lewat --lippo-* (styles/lippoland-dark.css);
// nilai fallback = Light, jadi Light tidak berubah. Dark: Solid Mahogany = Dark Primary/Mahogany #9B4646 sejak sinkron Figma 2026-10-21 [Sample 2105:128186 "Tampilkan"].
const accent = {
  secondary: {
    main: C.m700,
    solid: SOLID_M,
    hover: t('lippo-solid-mahogany-hover', C.m500),
    press: t('lippo-solid-mahogany-press', C.m600),
    onSolid: C.white,
    softHover: C.m200, // Figma 2026-10-21: hover Outline/Ghost Mahogany = Mahogany/200 (28:7331, 28:7343)
    softPress: C.m400
  },
  primary: {
    main: C.b700,
    solid: t('lippo-solid-brass', C.b700),
    hover: t('lippo-solid-brass-hover', C.b500),
    press: t('lippo-solid-brass-press', C.b600),
    onSolid: C.white,
    softHover: C.b300,
    softPress: C.b400 /* [DERIVED] */
  },
  // [FIGMA-COMPONENT] hover/press Light #F28272 / #FA6954 / #FFE6E1; Dark #F7988A / #FA6954 / #5B433F (28:7209, dibaca 2026-10-26; belum terikat variabel di Figma)
  error: {
    main: C.coral,
    solid: C.coral,
    hover: t('lippo-btn-error-hover', '#F28272'),
    press: t('lippo-btn-error-press', '#FA6954'),
    onSolid: t('lippo-on-accent', C.white),
    softHover: C.coralBg,
    softPress: t('lippo-btn-error-soft-press', '#FFE6E1')
  }
} as const;

const buttonColors = (variant: string, color: string) => {
  if (color === 'inherit') {
    if (variant === 'contained')
      return {
        // Figma Button Secondary Solid (2026-10-26): Light default Brass/200, hover Brass/300 #EFEBDB, pressed Brass/400 #D6CEB8, teks #020617;
        // Dark default #715E33, hover #9B8147, pressed #4D4123, teks #F1F1F1 (--lippo-btn-neutral-* di styles/lippoland-dark.css)
        backgroundColor: t('lippo-btn-neutral', C.b200),
        color: C.black900,
        '&:hover': { backgroundColor: t('lippo-btn-neutral-hover', C.b300) },
        '&:active': { backgroundColor: t('lippo-btn-neutral-press', C.b400) }
      };
    return {
      color: C.black900,
      backgroundColor: variant === 'outlined' ? C.surface : 'transparent',
      ...(variant === 'outlined' && { border: `1px solid ${C.black500}` }),
      '&:hover': { backgroundColor: C.b200 }, // Figma 2026-10-21: Secondary Outline/Ghost hover Brass/200, pressed Brass/300 (28:7291, 28:7371)
      '&:active': { backgroundColor: C.b300 }
    };
  }
  const a = accent[color as keyof typeof accent];
  if (!a) return {};
  if (variant === 'contained')
    return {
      backgroundColor: a.solid,
      color: a.onSolid,
      '&:hover': { backgroundColor: a.hover },
      '&:active': { backgroundColor: a.press }
    };
  if (variant === 'outlined')
    return {
      backgroundColor: C.surface,
      color: a.main,
      border: `1px solid ${a.main}`,
      '&:hover': { backgroundColor: a.softHover, border: `1px solid ${a.main}` },
      '&:active': { backgroundColor: a.softPress }
    };
  return {
    color: a.main,
    '&:hover': { backgroundColor: a.softHover },
    '&:active': { backgroundColor: a.softPress }
  };
};

// Figma 2026-10-21: semua Disabled (Solid/Outline/Ghost) berlatar Black/500; teks Solid Black/800, Outline/Ghost Black/700 (28:7363, 28:7455, 28:7479)
const buttonDisabled = (variant: string) => ({
  '&.Mui-disabled':
    variant === 'contained'
      ? { backgroundColor: C.black500, color: C.black800 }
      : variant === 'outlined'
        ? { backgroundColor: C.black500, color: C.black700, borderColor: C.black500 }
        : { backgroundColor: C.black500, color: C.black700 }
});

// Checkbox & Radio v2.0 (set 127:15317, guideline 2788:71749 / 2788:71957, dibaca 2026-11-24): glyph 16×16 di kedua ukuran, state hanya
// Default / Focus / Disabled (tanpa Hover). Dark lewat --lippo-check-*: off #949494, on #9B4646, disabled #949494, ring fokus #525252.
const selectionControl = (focusRadius: string) => ({
  padding: 4,
  color: t('lippo-check-off', C.black800), // unchecked
  '&:hover': { backgroundColor: 'transparent' },
  '&.Mui-checked, &.MuiCheckbox-indeterminate': { color: t('lippo-check-on', C.m700) },
  '&.Mui-disabled': { color: t('lippo-check-disabled', C.black500) },
  '&.Mui-focusVisible': { outline: `2px solid ${t('lippo-check-focus', C.black500)}`, outlineOffset: 0, borderRadius: focusRadius },
  '& .MuiSvgIcon-root': { fontSize: 16 }
});

export default function lippolandOverrides(theme: Theme): Record<string, any> {
  return {
    // ================= Button =================
    MuiButton: {
      defaultProps: { disableElevation: true, disableRipple: true, color: 'secondary' },
      styleOverrides: {
        root: ({ ownerState }: any) => ({
          fontWeight: 600,
          textTransform: 'none',
          borderRadius: 8,
          padding: '12px 16px',
          gap: 8,
          boxShadow: 'none',
          '& .MuiButton-startIcon, & .MuiButton-endIcon': { margin: 0 },
          ...buttonColors(ownerState.variant, ownerState.color),
          ...buttonDisabled(ownerState.variant)
        }),
        // Figma: Large 48 / Medium 44 / Small 36; label Semibold 16 / 14 / 12
        sizeLarge: { fontSize: '1rem', lineHeight: '24px', minHeight: 48 },
        sizeMedium: { fontSize: '0.875rem', lineHeight: '20px', minHeight: 44 },
        sizeSmall: { fontSize: '0.75rem', lineHeight: '16px', minHeight: 36, padding: '10px 12px' },
        // Figma: garis tombol outline berada di dalam ukuran (36/44/48), jadi padding dikurangi 1px agar tinggi tidak bertambah 2px
        outlinedSizeSmall: { padding: '9px 11px' },
        outlinedSizeMedium: { padding: '11px 15px' },
        outlinedSizeLarge: { padding: '11px 15px' }
      }
    },

    // ================= Field (Input / Select / Text Area) =================
    // Figma: label statis di atas field, container putih, border 1px, radius 6,
    // tinggi Large 44 (MUI medium) / Small 36 (MUI small); helper 12px di bawah. v2.0 (2026-11-24): Dark latar field #272423, Read-Only #3C3837.
    MuiInputBase: {
      styleOverrides: {
        root: { fontSize: '0.875rem', lineHeight: '20px', color: C.black900 },
        sizeSmall: { fontSize: '0.75rem', lineHeight: '16px' },
        input: {
          color: C.black900,
          '&::placeholder': { color: C.black700, opacity: 1, fontSize: 'inherit' },
          '&.Mui-disabled': { WebkitTextFillColor: C.black700, color: C.black700 }
        }
      }
    },
    MuiOutlinedInput: {
      styleOverrides: {
        root: {
          backgroundColor: t('lippo-field-bg', C.surface),
          borderRadius: 6,
          '& .MuiOutlinedInput-notchedOutline': {
            top: 0,
            borderColor: C.black400,
            borderWidth: 1,
            '& legend': { display: 'none' } // label tidak "mengambang" di border (Figma: label di atas)
          },
          '&:hover .MuiOutlinedInput-notchedOutline': { borderColor: C.black600 }, // [DERIVED]
          '&.Mui-focused .MuiOutlinedInput-notchedOutline': { borderColor: C.black800, borderWidth: 1 }, // Figma: state Active border #6C7583
          '&.Mui-error .MuiOutlinedInput-notchedOutline': { borderColor: C.coral },
          '&.Mui-disabled': { backgroundColor: C.black400, '& .MuiOutlinedInput-notchedOutline': { borderColor: C.black500 } },
          // Figma 2026-10-21: View Only = bg Black/200, border Black/400, teks gelap (1441:12738); tanpa hover/fokus
          '&.MuiInputBase-readOnly:not(.Mui-disabled)': {
            backgroundColor: t('lippo-field-readonly-bg', C.black200),
            '& .MuiOutlinedInput-notchedOutline, &:hover .MuiOutlinedInput-notchedOutline, &.Mui-focused .MuiOutlinedInput-notchedOutline': { borderColor: C.black400 }
          },
          '& .MuiInputAdornment-root': { marginRight: 8 },
          '& .MuiInputAdornment-positionEnd': { marginRight: 0, marginLeft: 8 },
          '& .MuiInputAdornment-root svg': { width: 16, height: 16 },
          '&.MuiInputBase-sizeSmall .MuiInputAdornment-root svg': { width: 14, height: 14 }, // v2.0: ikon Small 14
          '&.MuiInputBase-adornedStart': { paddingLeft: 12 },
          '&.MuiInputBase-adornedEnd': { paddingRight: 12 },
          '&.MuiInputBase-sizeSmall.MuiInputBase-adornedStart': { paddingLeft: 10 },
          '&.MuiInputBase-sizeSmall.MuiInputBase-adornedEnd': { paddingRight: 10 },
          // Text Area v2.0: Large 80 (padding 12), Small 64 (padding 10)
          '&.MuiInputBase-multiline': { padding: '12px', minHeight: 80, alignItems: 'flex-start', '&.MuiInputBase-sizeSmall': { padding: '10px', minHeight: 64 } }
        },
        input: {
          // Figma Field › Text Caret (Blink) Guidelines v2.0 (2989:82014, 2026-11-20): kursor ketik native browser berwarna Text Primary (bukan Coral)
          caretColor: 'var(--color-text-primary, #020617)',
          // Isi otomatis browser (autofill) mewarnai <input> saja (biru), sehingga pada field berprefix/suffix tampak celah putih antara segmen dan input.
          // Warna autofill diganti permukaan field agar sama dengan latar kontainer (light dan dark); teks mengikuti token.
          '&:-webkit-autofill, &:-webkit-autofill:hover, &:-webkit-autofill:focus': {
            WebkitBoxShadow: `0 0 0 100px ${t('lippo-field-bg', C.surface)} inset`,
            WebkitTextFillColor: 'var(--color-text-primary, #020617)',
            caretColor: 'var(--color-text-primary, #020617)',
            transition: 'background-color 9999s ease-in-out 0s'
          },
          height: 20,
          padding: '12px',
          '&.MuiInputBase-inputSizeSmall': { height: 16, padding: '10px' },
          '&.MuiInputBase-inputAdornedStart': { paddingLeft: 0 },
          '&.MuiInputBase-inputAdornedEnd': { paddingRight: 0 },
          '&.MuiInputBase-inputMultiline': { height: 'auto', padding: 0 }
        },
        notchedOutline: { borderRadius: 6 }
      }
    },
    MuiInputLabel: {
      styleOverrides: {
        root: {
          position: 'relative',
          transform: 'none',
          maxWidth: '100%',
          whiteSpace: 'normal',
          marginBottom: 4,
          fontSize: '0.875rem',
          lineHeight: '20px',
          color: C.black900,
          pointerEvents: 'auto',
          '&.MuiInputLabel-shrink, &.MuiInputLabel-outlined': { transform: 'none' },
          '&.Mui-focused, &.Mui-error, &.Mui-disabled': { color: C.black900 },
          '&.MuiInputLabel-sizeSmall': { fontSize: '0.75rem', lineHeight: '16px' },
          '& .MuiFormLabel-asterisk': { color: C.coral }
        }
      }
    },
    MuiFormHelperText: {
      styleOverrides: {
        root: {
          margin: '4px 0 0',
          fontSize: '0.75rem',
          lineHeight: '16px',
          color: C.black700,
          '&.Mui-error': { color: 'var(--color-status-error-text, #B91C1C)' }, // Field v2.0: pesan error #B91C1C (Dark #EC7765)
          '&.Mui-disabled': { color: C.black700 }
        }
      }
    },
    MuiSelect: {
      defaultProps: { IconComponent: SelectCaret, displayEmpty: true },
      styleOverrides: {
        select: { minHeight: 'unset', paddingRight: '36px !important', '&:focus': { backgroundColor: 'transparent' } },
        icon: {
          right: 12,
          top: 'calc(50% - 8px)',
          width: 16,
          height: 16,
          color: C.black900,
          '&.Mui-disabled': { color: C.black700 },
          '.MuiInputBase-sizeSmall &': { width: 14, height: 14, top: 'calc(50% - 7px)', right: 10 }
        }
      }
    },
    MuiAutocomplete: {
      styleOverrides: {
        root: {
          '& .MuiOutlinedInput-root': { padding: '12px', '&.MuiInputBase-sizeSmall': { padding: '8px' } },
          '& .MuiOutlinedInput-root .MuiAutocomplete-input': { padding: 0, height: 20 },
          '& .MuiOutlinedInput-root.MuiInputBase-sizeSmall .MuiAutocomplete-input': { height: 16 },
          '&.MuiAutocomplete-hasPopupIcon .MuiOutlinedInput-root': { paddingRight: 36 },
          '& .MuiAutocomplete-tag': { backgroundColor: C.m300, color: C.black900, borderRadius: 4 }
        },
        paper: { borderRadius: 8 }
      }
    },

    // ================= Checkbox & Radio =================
    MuiCheckbox: {
      defaultProps: { color: 'secondary', disableRipple: true },
      styleOverrides: { root: selectionControl('3px') }
    },
    MuiRadio: {
      defaultProps: { color: 'secondary', disableRipple: true },
      styleOverrides: { root: selectionControl('50%') }
    },
    MuiFormControlLabel: {
      styleOverrides: {
        root: { marginLeft: -4, gap: 2, '&:has(.MuiCheckbox-sizeSmall, .MuiRadio-sizeSmall) .MuiFormControlLabel-label': { fontSize: '0.75rem', lineHeight: '16px' } },
        // label Medium 14/20, Small 12/16 (v2.0); disabled Black/800 (Dark #949494)
        label: { fontSize: '0.875rem', lineHeight: '20px', color: C.black900, '&.Mui-disabled': { color: t('lippo-check-disabled-label', C.black800) } }
      }
    },

    // ================= Toggle / Switch =================
    // Figma: Medium 36x20 (thumb 14, padding 3), Small 32x16 (thumb 10); off #9BA4B1, on Mahogany; disabled track #D1D6DB thumb #6C7583
    MuiSwitch: {
      defaultProps: { disableRipple: true },
      styleOverrides: {
        root: {
          width: 36,
          height: 20,
          padding: 0,
          '& .MuiSwitch-switchBase': {
            padding: 3,
            color: C.white,
            '&.Mui-checked': {
              transform: 'translateX(16px)',
              color: C.white,
              '& + .MuiSwitch-track': { backgroundColor: `var(--lippo-switch-on, ${C.m700})`, opacity: 1 }
            },
            // Dark v2.0 (2881:123386): disabled track #525252, thumb #3C3837; garis fokus #525252
            '&.Mui-disabled': {
              color: t('lippo-switch-disabled-thumb', C.black800),
              '& + .MuiSwitch-track': { backgroundColor: t('lippo-switch-disabled-track', C.black500), opacity: 1 },
              '&.Mui-checked': { color: t('lippo-switch-disabled-thumb', C.black800) }
            },
            '&.Mui-focusVisible + .MuiSwitch-track': { outline: `1px solid ${t('lippo-switch-focus-stroke', C.white)}`, boxShadow: `0 0 0 2px ${C.blue}` } // Figma 2026-10-21: ring Accent/Blue (127:15476)
          },
          '& .MuiSwitch-thumb': { width: 14, height: 14, boxShadow: 'none', backgroundColor: 'currentColor' },
          '& .MuiSwitch-track': { borderRadius: 12, backgroundColor: `var(--lippo-switch-off, ${C.black700})`, opacity: 1 },
          '&.MuiSwitch-sizeSmall': {
            width: 32,
            height: 16,
            '& .MuiSwitch-switchBase': { padding: 3, '&.Mui-checked': { transform: 'translateX(16px)' } },
            '& .MuiSwitch-thumb': { width: 10, height: 10 }
          }
        }
      }
    },

    // Alert v2.0 (set 2765:66269, guideline 2988:24086 Light / 2988:24207 Dark, dibaca 2026-11-24): Type hanya Solid (standard) dan Ghost
    // (diatur di LippoAlert). Solid: latar Status tint, stroke 0.5 (kiri 2) dan judul/ikon warna Status text (Light Accent */Text, Dark Accent Main),
    // deskripsi Black/800 (Dark Black/200). Outlined lama deprecated (dipetakan ke tampilan Solid di LippoAlert).
    MuiAlert: {
      defaultProps: { variant: 'standard' },
      styleOverrides: {
        root: {
          alignItems: 'flex-start',
          gap: 8,
          // Figma: padding 12 dari tepi luar (stroke di dalam), jadi dikurangi lebar border: 11.5 (atas/kanan/bawah) dan 10 (kiri, border 2). Tinggi 68/52.
          padding: '11.5px 11.5px 11.5px 10px',
          borderWidth: '0.5px 0.5px 0.5px 2px',
          borderStyle: 'solid',
          borderRadius: 8,
          color: C.black800,
          fontSize: '0.875rem',
          lineHeight: '20px',
          '&.MuiAlert-sizeSmall': { padding: '7.5px 11.5px 7.5px 10px', fontSize: '0.75rem', lineHeight: '16px' },
          // State Neutral/Secondary (3239:49971): Black/300 + garis/judul Black/800; Dark #272423 / #3C3837 / #C4C4C4
          '&.LippoAlert-neutral': {
            backgroundColor: 'var(--color-background-secondary)',
            borderColor: t('lippo-alert-neutral-border', C.black800),
            '& .MuiAlert-icon, & .MuiAlertTitle-root': { color: 'var(--color-text-secondary)' }
          }
        },
        icon: { margin: 0, padding: '3px 0', fontSize: 14, opacity: 1 },
        message: { flex: 1, minWidth: 0, padding: 0 },
        action: { alignItems: 'flex-start', margin: 0, padding: 0 },
        standardInfo: {
          color: C.black800,
          backgroundColor: 'var(--color-status-info-tint)',
          borderColor: 'var(--color-status-info-text)',
          '& .MuiAlert-icon, & .MuiAlertTitle-root': { color: 'var(--color-status-info-text)' }
        },
        standardSuccess: {
          color: C.black800,
          backgroundColor: 'var(--color-status-success-tint)',
          borderColor: 'var(--color-status-success-text)',
          '& .MuiAlert-icon, & .MuiAlertTitle-root': { color: 'var(--color-status-success-text)' }
        },
        standardError: {
          color: C.black800,
          backgroundColor: 'var(--color-status-error-tint)',
          borderColor: 'var(--color-status-error-text)',
          '& .MuiAlert-icon, & .MuiAlertTitle-root': { color: 'var(--color-status-error-text)' }
        },
        standardWarning: {
          color: C.black800,
          backgroundColor: 'var(--color-status-warning-tint)',
          borderColor: 'var(--color-status-warning-text)',
          '& .MuiAlert-icon, & .MuiAlertTitle-root': { color: 'var(--color-status-warning-text)' }
        },
      }
    },
    MuiAlertTitle: {
      styleOverrides: { root: { margin: '0 0 4px', fontSize: 'inherit', fontWeight: 600, lineHeight: 'inherit' } }
    },

    // ================= Loading: Skeleton & Spinner =================
    // Skeleton Figma memakai Black/300 tanpa radius agar bentuk placeholder mengikuti layout akhir.
    MuiSkeleton: {
      // Skeleton guideline v2.0 (2990:82130, 2026-11-24): pulse default (opacity 0.4 → 1, 1.5–2 s ease-in-out); shimmer (wave) opsional untuk dashboard
      defaultProps: { animation: 'pulse' },
      styleOverrides: {
        root: {
          backgroundColor: C.black400,
          borderRadius: 0,
          transform: 'none',
          '&::after': {
            background: `linear-gradient(90deg, transparent, ${C.black300}, transparent)`
          },
          '@media (prefers-reduced-motion: reduce)': {
            animation: 'none',
            '&::after': { animation: 'none', display: 'none' }
          }
        }
      }
    },
    MuiCircularProgress: {
      defaultProps: { color: 'secondary' },
      styleOverrides: {
        root: {
          color: C.m700,
          '@media (prefers-reduced-motion: reduce)': { animation: 'none' }
        },
        circle: {
          strokeLinecap: 'round',
          '@media (prefers-reduced-motion: reduce)': { animation: 'none' }
        }
      }
    },

    // ================= Tooltip =================
    // Figma Tooltip guideline v2.0 (2901:138054 Light / 2901:138193 Dark, dibaca 2026-11-24): default DARK di kanvas terang (WAJIB):
    // Dark Mode Black/800 #1A1918 + teks Dark White, tanpa bayangan; di dark mode dibalik terang (--lippo-tooltip-* di lippoland-dark.css).
    // Type Simple: padding 6/10, radius 6, beak 10×8, Regular 12/16. `.LippoTooltip-light` memaksa versi terang; Corners diatur di LippoTooltip.
    MuiTooltip: {
      defaultProps: { arrow: true, enterDelay: 300, enterNextDelay: 300 },
      styleOverrides: {
        tooltip: {
          '--lippo-tip-bg': t('lippo-tooltip-bg', 'var(--color-dark-black-800, #1A1918)'),
          backgroundColor: 'var(--lippo-tip-bg)',
          borderRadius: 6,
          boxShadow: 'none',
          color: t('lippo-tooltip-text', 'var(--color-dark-primary-white, #F1F1F1)'),
          fontSize: '0.75rem',
          fontWeight: 400,
          lineHeight: '16px',
          maxWidth: 269, // [DERIVED] Figma contoh lebar teks 130 (tooltip 150) tanpa batas maksimum
          padding: '6px 10px',
          '&.LippoTooltip-light': {
            '--lippo-tip-bg': t('lippo-tooltip-light-bg', 'var(--color-dark-primary-white, #F1F1F1)'),
            color: t('lippo-tooltip-light-text', '#020617')
          }
        },
        arrow: {
          fontSize: 11, // beak ≈ 10×8
          color: 'var(--lippo-tip-bg)',
          '.MuiTooltip-popper:has(.LippoTooltip-light) &': { color: t('lippo-tooltip-light-bg', 'var(--color-dark-primary-white, #F1F1F1)') }
        }
      }
    },

    // ================= Date Picker =================
    // Figma Date Picker v2.0 (3094:111917, guideline 2793:73119, dibaca 2026-11-24): overlay 300 px, 4 px di bawah field, radius 12, padding 16,
    // jarak antarbagian 12, bayangan 0 8 20 rgba(0,0,0,.08); header panah di kedua sisi judul (13 Bold); label hari 11 Semi Bold redup;
    // sel hari 35x27 radius 14 jarak 4; terpilih Mahogany/400 + teks Mahogany 12 Semi Bold (Dark #713333 + putih);
    // Year Grid 3 kolom, sel 84x31 radius 6, jarak baris 8.
    MuiPickersPopper: {
      defaultProps: { placement: 'bottom-start' },
      styleOverrides: {
        root: { '& .MuiPaper-root': { marginTop: 4 } },
        paper: {
          border: `1px solid ${C.black400}`,
          borderRadius: 12,
          boxShadow: '0 8px 20px rgba(0, 0, 0, 0.08)',
          width: 300,
          padding: 16,
          overflow: 'hidden'
        }
      }
    },
    MuiDateCalendar: {
      styleOverrides: { root: { height: 'auto', maxHeight: 'none', width: '100%', margin: 0 } }
    },
    MuiPickersCalendarHeader: {
      styleOverrides: {
        root: { position: 'relative', margin: '0 0 12px', minHeight: 24, padding: 0, justifyContent: 'center' },
        labelContainer: { margin: '0 auto', zIndex: 1 },
        label: { color: C.black900, fontSize: '0.8125rem', fontWeight: 700, lineHeight: '20px', marginRight: 4 },
        switchViewButton: { color: C.black800, height: 24, width: 24, padding: 0 }
      }
    },
    MuiPickersArrowSwitcher: {
      styleOverrides: {
        // panah kiri dan kanan mengapit judul
        root: { position: 'absolute', inset: 0, display: 'flex', justifyContent: 'space-between', alignItems: 'center', pointerEvents: 'none' },
        spacer: { width: 0 },
        button: { pointerEvents: 'auto', color: C.black800, padding: 2, '& svg': { fontSize: 14 } }
      }
    },
    MuiDayCalendar: {
      styleOverrides: {
        header: { justifyContent: 'flex-start', gap: 4, padding: 0 },
        weekContainer: { justifyContent: 'flex-start', gap: 4, margin: '4px 0 0' },
        weekDayLabel: { color: C.black800, fontSize: '0.6875rem', fontWeight: 600, height: 27, lineHeight: '27px', margin: 0, width: 35 },
        slideTransition: { minHeight: 186 }
      }
    },
    MuiPickersDay: {
      styleOverrides: {
        root: {
          borderRadius: 14,
          color: C.black900,
          fontSize: '0.75rem',
          height: 27,
          lineHeight: '16px',
          margin: 0,
          width: 35,
          '&:hover': { backgroundColor: C.m300 },
          '&.Mui-selected': {
            backgroundColor: t('lippo-picker-selected-bg', C.m400),
            color: t('lippo-picker-selected-text', C.m700),
            fontWeight: 600,
            '&:hover, &:focus': { backgroundColor: t('lippo-picker-selected-bg', C.m400) }
          },
          '&.MuiPickersDay-today': { borderColor: C.m400 }, // [DERIVED] guideline menyebut garis/underline tanpa komponen
          '&.MuiPickersDay-dayOutsideMonth': { color: C.black700 },
          '&.Mui-disabled': { color: C.black600 }
        }
      }
    },
    MuiYearCalendar: {
      styleOverrides: { root: { width: '100%', maxHeight: 232, rowGap: 8, columnGap: 4, padding: 0, justifyContent: 'space-between' } }
    },
    MuiPickersYear: {
      styleOverrides: {
        root: { flexBasis: 'auto' },
        yearButton: {
          width: 84,
          height: 31,
          margin: 0,
          borderRadius: 6,
          fontSize: '0.75rem',
          fontWeight: 500,
          color: C.black900,
          '&.Mui-selected': {
            backgroundColor: t('lippo-picker-selected-bg', C.m400),
            color: t('lippo-picker-selected-text', C.m700),
            fontWeight: 600,
            '&:hover, &:focus': { backgroundColor: t('lippo-picker-selected-bg', C.m400) }
          }
        }
      }
    },
    MuiPickersLayout: {
      styleOverrides: {
        root: { color: C.black900 },
        contentWrapper: { width: '100%' },
        actionBar: { gap: 8, justifyContent: 'space-between', padding: '12px 0 0' }
      }
    },

    // Backdrop baku 40% untuk semua modal/overlay (Layout Specs - Overlay & Z-Index 2689:10163: rgba(0,0,0,.40)); popover header tanpa overlay.
    MuiBackdrop: {
      styleOverrides: { root: { backgroundColor: 'rgba(0, 0, 0, 0.4)', '&.MuiBackdrop-invisible': { backgroundColor: 'transparent' } } }
    },

    // Dialog / Modal: desktop centered 600px; mobile bottom sheet. Alert Dialog is a compact decision prompt.
    MuiDialog: {
      styleOverrides: {
        root: {
          '&.LippoAlertDialog .MuiDialog-paper': {
            width: 450,
            maxWidth: 450,
            alignItems: 'center',
            gap: 32,
            padding: '40px 32px',
            borderRadius: 12
          },
          '& .LippoAlertDialog-icon': {
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            width: 80,
            height: 80,
            padding: 8,
            borderRadius: '50%',
            '& svg': { width: 40, height: 40 }
          },
          '& .LippoAlertDialog-copy': { width: '100%', alignItems: 'center', gap: 16, textAlign: 'center' },
          '& .LippoAlertDialog-copy .MuiTypography-h4': { fontSize: '1rem', lineHeight: '24px' },
          '& .LippoAlertDialog-copy .MuiTypography-root:not(.MuiTypography-h4)': { fontSize: '0.875rem', lineHeight: '20px' },
          '& .LippoAlertDialog-actions': { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 12, width: '100%' },
          '& .LippoAlertDialog-actions .MuiButton-root': { width: 120 },
          [theme.breakpoints.down('sm')]: {
            '&.LippoAlertDialog .MuiDialog-paper': {
              width: 'calc(100% - 40px)',
              maxWidth: 350,
              margin: 20,
              gap: 24,
              padding: 24,
              borderRadius: 8
            },
            '& .LippoAlertDialog-icon': { width: 64, height: 64, '& svg': { width: 32, height: 32 } },
            '& .LippoAlertDialog-copy': { gap: 12, paddingBottom: 4 },
            '& .LippoAlertDialog-copy .MuiTypography-h4': { fontSize: '0.875rem', lineHeight: '20px' },
            '& .LippoAlertDialog-copy .MuiTypography-root:not(.MuiTypography-h4)': { fontSize: '0.75rem', lineHeight: '16px' },
            '& .LippoAlertDialog-actions': { gap: 8 },
            '& .LippoAlertDialog-actions .MuiButton-root': { width: 114 }
          }
        },
        container: { [theme.breakpoints.down('sm')]: { alignItems: 'flex-end' } },
        paper: {
          width: '100%',
          maxWidth: 600,
          margin: 24,
          overflow: 'hidden',
          borderRadius: 8,
          backgroundColor: C.surface,
          backgroundImage: 'none',
          boxShadow: '0 4px 24px rgba(96, 38, 38, 0.04)',
          [theme.breakpoints.down('sm')]: {
            width: '100%',
            maxWidth: '100%',
            maxHeight: 'calc(100% - 24px)',
            margin: 0,
            borderRadius: '20px 20px 0 0'
          }
        }
      }
    },
    MuiDialogTitle: {
      styleOverrides: {
        root: {
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 16,
          // Figma: header 82 dengan garis bawah di dalam; border CSS 1px menambah tinggi, jadi padding bawah 15 (mobile 78 + separator 1 terpisah = 16).
          padding: '16px 16px 15px',
          borderBottom: `1px solid ${C.black400}`,
          '& .LippoDialog-title': { color: C.black900 },
          '& .LippoDialog-description': { marginTop: 2, fontSize: '0.875rem', lineHeight: '20px', fontWeight: 400 },
          '& .LippoDialog-close': { flexShrink: 0, padding: 6, color: C.black900, backgroundColor: t('color-black-300', '#F1F5F9') },
          [theme.breakpoints.down('sm')]: {
            padding: 16,
            '& .LippoDialog-title': { fontSize: '1.125rem', lineHeight: '26px', fontWeight: 600 },
            '& .LippoDialog-description': { marginTop: 4, fontSize: '0.75rem', lineHeight: '16px' },
            '& .LippoDialog-close svg': { width: 14, height: 14 }
          }
        }
      }
    },
    MuiDialogContent: {
      // Figma Modal (292:3211): body padding 20/16/20/16 desktop, 16/16/20/16 mobile.
      styleOverrides: {
        root: {
          width: '100%',
          padding: '20px 16px',
          color: C.black900,
          fontSize: '0.875rem',
          lineHeight: '20px',
          // MUI mengosongkan padding-top konten setelah judul; Figma tetap 20 (mobile 16).
          '.MuiDialogTitle-root + &': { paddingTop: 20 },
          [theme.breakpoints.down('sm')]: { padding: '16px 16px 20px', '.MuiDialogTitle-root + &': { paddingTop: 16 } }
        }
      }
    },
    MuiDialogActions: {
      styleOverrides: {
        root: {
          width: '100%',
          gap: 8,
          padding: 16,
          '& > :not(style) ~ :not(style)': { marginLeft: 0 },
          '& .MuiButton-root': { minWidth: 121 },
          [theme.breakpoints.down('sm')]: { '& .MuiButton-root': { flex: 1, minWidth: 0 } }
        }
      }
    },

    // ================= Tabs =================
    // v2.0 (2986:22160): Underline (.LippoTabs-underline) = navigasi tingkat halaman; Pill (.LippoTabs-pill) = di dalam Card/Modal/Drawer/Toolbar.
    MuiTabs: {
      styleOverrides: {
        root: {
          minHeight: 52,
          backgroundColor: C.surface,
          // v2.0 (Tab - Pill 58:12690, guideline 2986:22160): container radius 8 tanpa garis bawah; Dark #121212
          '&.LippoTabs-pill': {
            padding: 8,
            borderRadius: 8,
            backgroundColor: t('lippo-tabs-pill-bg', C.surface),
            '& .MuiTabs-indicator': { display: 'none' }
          },
          '&.LippoTabs-pill.LippoTabs-small': { minHeight: 44, padding: 8 },
          // v2.0 (Tab - Underline 838:19375): tab selebar konten; garis bawah per tab
          '&.LippoTabs-underline': {
            minHeight: 44,
            borderBottom: `1px solid ${t('lippo-tabs-line', C.black400)}`,
            '& .MuiTabs-indicator': { height: 2, backgroundColor: C.m700 }
          }
        },
        flexContainer: { width: '100%' },
        indicator: { borderRadius: 0 }
      }
    },
    MuiTab: {
      defaultProps: { disableRipple: true },
      styleOverrides: {
        root: {
          flex: '1 1 0',
          maxWidth: 'none',
          minWidth: 0,
          minHeight: 36,
          padding: '8px 12px', // Figma Tab Large: padding 8/12, gap 8 (58:12691)
          color: t('lippo-tabs-inactive', C.black800), // Dark #949494
          fontSize: '0.875rem',
          fontWeight: 400,
          lineHeight: '20px',
          textTransform: 'none',
          whiteSpace: 'nowrap',
          '&.Mui-selected': { color: C.m700, fontWeight: 600 },
          '&.Mui-focusVisible': { outline: `2px solid ${C.black500}`, outlineOffset: -2 },
          // Ikon di depan label: ph 14 (Large) / 12 (Small), gap 8. Hitungan: kotak 20 tinggi, radius 4, padding 2/4, 10/12 Medium.
          '& .MuiTab-iconWrapper': { width: 14, height: 14, marginRight: 8, marginBottom: 0, '& svg': { width: '100%', height: '100%' } },
          '& .LippoTabs-label': { display: 'inline-flex', alignItems: 'center', gap: 8 },
          '& .LippoTabs-count': {
            boxSizing: 'border-box',
            minWidth: 15,
            height: 20,
            padding: '2px 4px',
            borderRadius: 4,
            backgroundColor: C.black300,
            color: C.black800,
            fontSize: '0.625rem',
            fontWeight: 500,
            lineHeight: '12px',
            textAlign: 'center'
          },
          '.LippoTabs-pill &': {
            borderRadius: 6,
            '&.Mui-selected': { backgroundColor: C.m300, color: t('lippo-tabs-pill-active-text', C.m700) }, // Dark #F1F1F1
            '&.Mui-selected .LippoTabs-count': { backgroundColor: C.m400, color: C.m700 }
          },
          '.LippoTabs-pill.LippoTabs-small &': {
            minHeight: 28,
            padding: '6px 12px',
            fontSize: '0.75rem',
            lineHeight: '16px',
            '& .MuiTab-iconWrapper': { width: 12, height: 12 }
          },
          '.LippoTabs-underline &': {
            flex: '0 0 auto',
            minHeight: 44,
            padding: '12px 16px',
            color: t('lippo-tabs-inactive', C.black800),
            '&.Mui-selected': { color: C.m700 },
            '& .LippoTabs-count': { backgroundColor: C.m300, color: C.m700 } // Tab 2: aktif dan non-aktif sama (#F5EBEB / #602626)
          }
        }
      }
    },

    // ================= Stepper =================
    // Figma: Stepper Horizontal/Vertical — symbol 32px, label 12/16, gap 10px, trail 2px (80 horizontal / 50 vertical; +16 bila Spacing).
    MuiStepper: {
      styleOverrides: { root: { margin: 0, padding: 0, listStyle: 'none' } }
    },
    MuiStepLabel: {
      styleOverrides: {
        root: { '&.MuiStepLabel-vertical': { padding: 0 } }, // vertical: tinggi step = simbol 32 (MUI memberi padding 8 atas/bawah)
        iconContainer: {
          '&.MuiStepLabel-alternativeLabel': { paddingRight: 0 },
          paddingRight: 10 // vertical: simbol ke label 10 (Step Text - Vertical, 58:13397)
        },
        label: {
          '&.MuiStepLabel-alternativeLabel': {
            marginTop: 10,
            color: C.black800,
            fontSize: '0.75rem',
            fontWeight: 400,
            lineHeight: '16px',
            whiteSpace: 'nowrap'
          },
          color: C.black800,
          fontSize: '0.75rem',
          fontWeight: 400,
          lineHeight: '16px',
          '&.Mui-active, &.Mui-completed': { color: C.m700, fontWeight: 600 },
          '&.Mui-error': { color: C.m700, fontWeight: 600 } // v2.0 Error (2979:19733): label Mahogany Semi Bold, simbol bergaris Coral
        }
      }
    },
    MuiStepConnector: {
      styleOverrides: {
        alternativeLabel: { top: 15, left: 'calc(-50% + 16px)', right: 'calc(50% + 16px)' },
        line: { borderColor: t('lippo-step-muted', C.black500), borderTopWidth: 2 }, // v2.0: trail Black/500 (Dark #525252)
        root: {
          '&.Mui-active .MuiStepConnector-line, &.Mui-completed .MuiStepConnector-line': { borderColor: C.m700 },
          // Vertical: garis 2px di tengah simbol 32 (x=15), panjang 50 (Spacing: 66).
          '&.MuiStepConnector-vertical': {
            marginLeft: 15,
            padding: 0,
            '& .MuiStepConnector-line': { minHeight: 50, borderTopWidth: 0, borderLeftWidth: 2 }
          },
          '.LippoStepper-spacing &.MuiStepConnector-vertical .MuiStepConnector-line': { minHeight: 66 }
        }
      }
    },

    // ================= Accordion =================
    // Figma Accordion 296:10663 (komponen 2713:64262, dibaca 2026-10-26): header 52 (padding 16, gap 16, label Inter 14/20 Semi Bold #020617,
    // caret dalam lingkaran 20 abu + ikon 12), pemisah 1px #E6E9EC, isi padding 16 (14/20 Regular #6C7583), kontainer radius 10 berborder.
    // Kontainer (Stacked: satu kartu gap 0 / Single: kartu terpisah) diatur di LippoAccordion.
    MuiAccordion: {
      defaultProps: { elevation: 0, square: true },
      styleOverrides: {
        root: {
          color: C.black900,
          backgroundColor: C.surface,
          borderBottom: `1px solid ${C.black400}`,
          boxShadow: 'none',
          '&::before': { display: 'none' },
          '&.Mui-expanded': { margin: 0 },
          '&.Mui-disabled': { backgroundColor: C.black300, color: C.black700, opacity: 1 }
        }
      }
    },
    MuiAccordionSummary: {
      styleOverrides: {
        root: {
          minHeight: 52,
          gap: 16,
          padding: '0 16px',
          '&:hover': { backgroundColor: C.black200 },
          '&.Mui-expanded': { minHeight: 52, boxShadow: `inset 0 -1px 0 ${C.black400}` }, // pemisah header-isi di dalam tinggi 52
          '&.Mui-focusVisible': { backgroundColor: C.surface, outline: `2px solid ${C.m700}`, outlineOffset: -2 },
          '&.Mui-disabled': { opacity: 1, pointerEvents: 'none' },
          '@media (prefers-reduced-motion: reduce)': {
            '& .MuiAccordionSummary-expandIconWrapper': { transition: 'none' }
          }
        },
        content: {
          alignItems: 'center',
          gap: 16,
          margin: '16px 0',
          color: C.black900,
          fontSize: '0.875rem',
          fontWeight: 600,
          lineHeight: '20px',
          '&.Mui-expanded': { margin: '16px 0' },
          '.Mui-disabled &': { color: C.black700 }
        },
        expandIconWrapper: {
          width: 20,
          height: 20,
          borderRadius: '50%',
          alignItems: 'center',
          justifyContent: 'center',
          // v2.0: lingkaran Black/300 (Dark #525252), caret Black/900 (Dark #F1F1F1)
          backgroundColor: t('lippo-accordion-caret-bg', C.black300),
          color: C.black900,
          flexShrink: 0,
          '.Mui-disabled &': { color: C.black700 }
        }
      }
    },
    MuiAccordionDetails: {
      styleOverrides: {
        root: {
          padding: 16,
          color: C.black800,
          fontSize: '0.875rem',
          fontWeight: 400,
          lineHeight: '20px'
        }
      }
    },

    // ================= Avatar =================
    // Figma: default circle, Mahogany/300 fallback + Mahogany/700 icon/text.
    // Ukuran dan treatment spesifik dikendalikan oleh LippoAvatar.
    MuiAvatar: {
      styleOverrides: {
        root: {
          boxSizing: 'border-box',
          backgroundColor: t('lippo-avatar-bg', C.m300), // dark: mockup header 2112:129574
          color: t('lippo-avatar-text', C.m700),
          fontWeight: 500
        },
        rounded: { borderRadius: 8 }
      }
    },
    MuiAvatarGroup: {
      styleOverrides: {
        root: { justifyContent: 'flex-end' },
        avatar: {
          boxSizing: 'border-box',
          width: 40,
          height: 40,
          border: `2px solid ${C.surface}`,
          backgroundColor: SOLID_M,
          color: C.white,
          fontSize: '0.75rem',
          fontWeight: 500
        }
      }
    },

    // ================= Timeline =================
    // Guideline Figma v2: vertical only, marker 16px, connector 2px, gap marker-content 16px.
    MuiTimeline: {
      styleOverrides: { root: { margin: 0, padding: 0 } }
    },
    MuiTimelineItem: {
      styleOverrides: {
        root: {
          minHeight: 0,
          '&::before': { display: 'none' }
        }
      }
    },
    MuiTimelineSeparator: {
      styleOverrides: { root: { alignItems: 'center', flex: '0 0 20px', marginRight: 16, width: 20 } }
    },
    MuiTimelineDot: {
      styleOverrides: {
        root: {
          boxSizing: 'border-box',
          width: 16,
          height: 16,
          minHeight: 16,
          margin: 0,
          padding: 0,
          borderWidth: 2,
          boxShadow: 'none'
        }
      }
    },
    MuiTimelineConnector: {
      styleOverrides: { root: { width: 2 } }
    },
    MuiTimelineContent: {
      styleOverrides: { root: { minWidth: 0, padding: 0 } }
    },

    // ================= Separator (Figma: Separator 51:7648) =================
    // Solid: 1px Black/400 (default). Dashed: <Divider variant="dashed" /> = garis 1px putus 6/6 (Figma Line 51:7649, dash 6/6).
    // `borderStyle: 'dashed'` browser menghasilkan putus 3/3, jadi dashed Figma digambar dengan gradient.
    // v2.0 (51:7645, guideline 3002:85286): Priority Primary Black/400 (Dark #3C3837), Secondary Black/500 (Dark #525252):
    // <Divider className="LippoDivider-secondary" />.
    MuiDivider: {
      styleOverrides: {
        root: {
          borderColor: t('lippo-separator', C.black400),
          opacity: 1,
          '&.LippoDivider-secondary': { borderColor: t('lippo-separator-secondary', C.black500) }
        }
      },
      variants: [
        {
          props: { variant: 'dashed' },
          style: {
            border: 0,
            backgroundImage: `repeating-linear-gradient(to right, ${t('lippo-separator', C.black400)} 0 6px, transparent 6px 12px)`,
            height: 1,
            '&.LippoDivider-secondary': { backgroundImage: `repeating-linear-gradient(to right, ${t('lippo-separator-secondary', C.black500)} 0 6px, transparent 6px 12px)` },
            '&.MuiDivider-vertical': {
              height: 'auto',
              width: 1,
              alignSelf: 'stretch',
              backgroundImage: `repeating-linear-gradient(to bottom, ${t('lippo-separator', C.black400)} 0 6px, transparent 6px 12px)`
            }
          }
        }
      ]
    },

    // ================= Menu & Menu Item =================
    // Figma: Menu Item (58:8869). Permukaan putih, border Black/300, radius 6, lebar 240-350, jarak ke trigger 8.
    // Large: padding 16, teks 14/20, ikon 14, kontrol 16 (gap 6), pemisah 1px Black/300 dengan jarak 16 ke teks.
    // Small: padding 12, teks 12/16, jarak 12. Hover/focus/selected/disabled/destructive [DERIVED] (belum ada di Figma).
    MuiMenu: {
      styleOverrides: {
        paper: {
          minWidth: 240,
          maxWidth: 350,
          marginTop: 8,
          backgroundColor: C.surface,
          border: `1px solid ${C.black400}`,
          borderRadius: 6,
          boxShadow: '0px 4px 16px rgba(2, 6, 23, 0.08)' // [DERIVED]
        },
        list: {
          padding: 8,
          '& > .MuiDivider-root': { margin: '0 8px', borderColor: C.black400 },
          '&.MuiList-dense': { padding: 6, '& > .MuiDivider-root': { margin: '0 6px' } }
        }
      }
    },
    MuiMenuItem: {
      styleOverrides: {
        root: {
          minHeight: 0,
          gap: 8,
          padding: 8,
          borderRadius: 4,
          fontSize: '0.875rem',
          lineHeight: '20px',
          color: C.black900,
          '& .MuiListItemIcon-root': { minWidth: 0, color: C.black900 },
          '& .MuiListItemIcon-root svg': { width: 14, height: 14 },
          '&:hover': { backgroundColor: C.black300 },
          '&.Mui-focusVisible': { backgroundColor: C.black300, outline: `2px solid ${C.m700}`, outlineOffset: -2 },
          '&.Mui-selected, &.Mui-selected:hover': { backgroundColor: C.m300 },
          '&.Mui-disabled': { opacity: 1, color: C.black700, '& .MuiListItemIcon-root': { color: C.black700 } }
        },
        dense: { padding: 6, fontSize: '0.75rem', lineHeight: '16px' }
      }
    },

    // Pagination (Figma: Pagination) — item 40x40 radius 8, border #D1D6DB, halaman aktif Mahogany; prev/next border + ikon Mahogany
    MuiPagination: {
      defaultProps: { shape: 'rounded', variant: 'outlined' },
      styleOverrides: { ul: { gap: 8, '& > li': { margin: 0 } } }
    },
    MuiPaginationItem: {
      styleOverrides: {
        root: {
          minWidth: 40,
          height: 40,
          margin: 0,
          borderRadius: 8,
          fontSize: '0.875rem',
          fontWeight: 400,
          color: C.black900,
          borderColor: C.black500,
          backgroundColor: C.surface,
          '&:hover': { backgroundColor: C.m300 },
          '&.Mui-selected': {
            backgroundColor: SOLID_M,
            borderColor: SOLID_M,
            color: C.white,
            fontWeight: 500,
            '&:hover': { backgroundColor: C.m600 }
          },
          '&.Mui-disabled': { opacity: 1, color: C.black500 }
        },
        previousNext: { borderColor: C.m700, color: C.m700, '&.Mui-disabled': { borderColor: C.black500, color: C.black500 } },
        icon: { fontSize: 20 }
      }
    },

    // Table (Figma: Table > "frame table", dibaca 2026-10-05; Color Guidelines (Updated 2026) 2604:60988, 2026-10-22) — frame putih, border #E6E9EC, radius 10.
    // Mengikuti guideline Updated 2026: baris putih polos TANPA zebra, pemisah antarbaris 1px #E6E9EC, header (th) berlatar putih dengan teks #6C7583,
    // hover baris #F9FAFB. Guideline Table (2752:12908, dibaca 2026-10-26): semua baris (header dan data) tinggi 40 = Inter/Body 12 (lh 16) + padding vertikal 12;
// baris yang memuat Button (32) menjadi 56. Garis bawah header tegas (#6C7583 Light / #949494 Dark), pemisah baris halus (#E6E9EC Light / #3C3837 Dark).
    MuiTableContainer: {
      // v2.0 Dark (2405:54592): bingkai #3C3837
      styleOverrides: { root: { backgroundColor: C.surface, border: `1px solid ${t('lippo-table-frame', C.black400)}`, borderRadius: 10 } }
    },
    MuiTableCell: {
      styleOverrides: {
        // v2.0 (guideline 2751:7783, dibaca 2026-11-24): padding 12 di semua sisi, teks data Primary/Black #020617 (Dark #F1F1F1),
        // teks baris kedua Black/800; semua kolom rata kiri. Tombol di sel = Outline Small 32 (padding 6/16) → baris 56.
        // pill/elemen inline-flex di sel: vertical-align top agar baris tetap 56 (baseline menambah ~1.6px)
        root: { padding: 12, fontSize: '0.75rem', lineHeight: '16px', color: `var(--lippo-table-cell, ${C.black900})`, '& .MuiButton-sizeSmall': { minHeight: 32, padding: '6px 16px', borderRadius: 8 }, borderBottom: 'none', boxShadow: `inset 0 -1px 0 var(--lippo-table-line, ${C.black400})`, '& > span': { verticalAlign: 'top' } }, // pemisah 1px di dalam tinggi sel (baris tetap 40)
        head: {
          position: 'relative', // pegangan ColumnResizeHandle (useColumnResize)
          padding: 12,
          backgroundColor: C.surface,
          color: `var(--lippo-table-head, ${C.black800})`,
          boxShadow: `inset 0 -1px 0 var(--lippo-table-line-head, ${C.black800})`,
          fontWeight: 500,
          lineHeight: '16px',
          whiteSpace: 'nowrap'
        },
        // v2.0 (1473:18909): kolom checkbox 40, padding 12, ikon 16 → baris tetap 40
        paddingCheckbox: { width: 40, padding: 12, '& .MuiCheckbox-root': { padding: 0 } }
      }
    },
    MuiTableRow: {
      styleOverrides: {
        root: {
          // hover baris data #F9FAFB (Color Guidelines Updated 2026, lapisan 3); baris terpilih tetap Mahogany/300
          '.MuiTableBody-root &:hover:not(.Mui-selected)': { backgroundColor: `var(--lippo-table-hover, ${C.black200})` },
          '&.Mui-selected, &.Mui-selected:hover': { backgroundColor: C.m300 }
        }
      }
    },
    MuiTableBody: {
      // tanpa zebra; baris terakhir tanpa garis bawah (bingkai tabel sudah punya border)
      styleOverrides: { root: { '& .MuiTableRow-root:last-child .MuiTableCell-root': { boxShadow: 'none' } } }
    },
    MuiTableSortLabel: {
      // v2.0 (1473:18913): siklus tanpa urutan → naik → turun → tanpa urutan; ikon caret-up-down netral, aktif caret aksen
      defaultProps: { IconComponent: TableSortIcon },
      styleOverrides: {
        root: {
          color: 'inherit',
          '&:hover, &:focus, &.Mui-active': { color: 'inherit' },
          '& .LippoSortIcon-active': { display: 'none' },
          '&.Mui-active .LippoSortIcon-idle': { display: 'none' },
          '&.Mui-active .LippoSortIcon-active': { display: 'block' }
        },
        icon: {
          display: 'inline-flex',
          width: 14,
          height: 14,
          marginLeft: 4,
          marginRight: 0,
          opacity: 1,
          color: C.black700,
          '.Mui-active &': { color: `${C.m700} !important` },
          '.MuiTableSortLabel-root:hover &': { opacity: 1 }
        }
      }
    },
    MuiTablePagination: {
      styleOverrides: {
        root: { color: C.black800, fontSize: '0.875rem' },
        selectLabel: { fontSize: '0.875rem', color: C.black800 },
        displayedRows: { fontSize: '0.875rem', color: C.black800 }
      }
    },

    // Chip 2.0 (3008:88861, guideline 3011:92446, dibaca 2026-11-24): tinggi 24 semua varian, radius penuh, Filled #F9F6F6 + Mahogany 10/12 Regular
    // (Dark #713333 + #C4C4C4); ✕ kotak 10 (glyph 6), jarak label→✕ 6, tepi 10 (Filled) / 8 (Outlined); Outlined Dark garis #B96464;
    // Disabled teks Black/800 (Outlined tanpa isi, garis dan teks Black/800).
    MuiChip: {
      styleOverrides: {
        root: {
          height: 24,
          borderRadius: 100,
          fontSize: '0.625rem',
          fontWeight: 400,
          backgroundColor: t('lippo-chip-bg', 'var(--color-mahogany-200)'),
          color: t('lippo-chip-text', C.m700),
          '&.Mui-disabled': { opacity: 1, backgroundColor: C.black400, color: t('lippo-chip-disabled-text', C.black800) },
          '&.MuiChip-deletable .MuiChip-label': { paddingRight: 6 },
          // Figma Clickable Deletable / Image+Clickable (296:10958, 296:10968): chip dengan avatar 24 tinggi, padding 8;
          // tanpa hapus: avatar-label 8 dan label-tepi 8; dengan hapus: avatar-label 4, label-ikon 4, ikon-tepi 8.
          '&:has(> .MuiChip-avatar)': {
            '& .MuiChip-label': { paddingLeft: 8, paddingRight: 8 }
          },
          '&.MuiChip-deletable:has(> .MuiChip-avatar)': {
            '& .MuiChip-label': { paddingLeft: 4, paddingRight: 4 },
            '& .MuiChip-deleteIcon': { marginRight: 8 }
          }
        },
        label: { padding: '0 10px', lineHeight: '12px' },
        // Figma Chip: [padding 10][label][gap 10][ikon 12][padding 10]; dengan avatar 16: padding 8, jarak ke label 4
        deleteIcon: { fontSize: 10, color: t('lippo-chip-text', C.m700), margin: '0 10px 0 0', '&:hover': { color: C.m600 } },
        avatar: { width: 16, height: 16, marginLeft: 8, marginRight: 0, fontSize: 6 },
        // outline: border 1px dihitung ke dalam padding Figma (10) agar lebar sama dengan filled
        outlined: {
          backgroundColor: 'transparent',
          border: `1px solid ${t('lippo-chip-outline-border', C.m500)}`,
          color: t('lippo-chip-outline-text', C.m600),
          '& .MuiChip-label': { paddingLeft: 9, paddingRight: 9 },
          '&.MuiChip-deletable .MuiChip-label': { paddingRight: 6 },
          '& .MuiChip-deleteIcon': { marginRight: 7 },
          '&.Mui-disabled': { backgroundColor: 'transparent', borderColor: t('lippo-chip-disabled-text', C.black800) },
          '& .MuiChip-avatar': { marginLeft: 7 },
          // Figma Outline+Image+Clickable (296:11000): avatar-label 4; border 1px dihitung ke dalam padding 8.
          '&:has(> .MuiChip-avatar) .MuiChip-label': { paddingLeft: 4, paddingRight: 7 },
          '&.MuiChip-deletable:has(> .MuiChip-avatar)': {
            '& .MuiChip-label': { paddingLeft: 4, paddingRight: 4 },
            '& .MuiChip-deleteIcon': { marginRight: 7 }
          }
        }
      }
    },

    // Tree View v2.0 (Tree Item 3004:85678, guideline 3005:87912, dibaca 2026-11-24): baris 36, padding 6/12/6/8, gap 6, radius 6;
    // indent +20 per level lewat padding kiri (sorotan selebar penuh, tanpa garis panduan); caret 16; hover Black/200 (Dark #272423);
    // terpilih Mahogany/300 + label Mahogany Semi Bold (Dark #4D2323 + #D9ABAB). Comfortable 40, aria-current, fokus, disabled = [DERIVED] lama.
    MuiTreeItem: {
      styleOverrides: {
        root: {
          '& .MuiTreeItem-group': { marginLeft: 0 },
          '& .MuiTreeItem-group .MuiTreeItem-content': { paddingLeft: 28 },
          '& .MuiTreeItem-group .MuiTreeItem-group .MuiTreeItem-content': { paddingLeft: 48 },
          '& .MuiTreeItem-group .MuiTreeItem-group .MuiTreeItem-group .MuiTreeItem-content': { paddingLeft: 68 },
          '& .MuiTreeItem-group .MuiTreeItem-group .MuiTreeItem-group .MuiTreeItem-group .MuiTreeItem-content': { paddingLeft: 88 },
          '& .MuiTreeItem-content': {
            minHeight: 'var(--lippo-tree-row, 36px)',
            padding: '6px 12px 6px 8px',
            gap: 6,
            borderRadius: 6,
            color: C.black900,
            position: 'relative',
            '&:hover': { backgroundColor: t('lippo-tree-hover', C.black200) },
            '&.Mui-selected, &.Mui-selected:hover, &.Mui-selected.Mui-focused': {
              backgroundColor: C.m300,
              color: t('lippo-tree-selected-text', C.m700),
              '& .MuiTreeItem-iconContainer': { color: C.black800 } // v2.0: caret Black/800 saat terpilih
            },
            '&.Mui-focused': { backgroundColor: C.surface, outline: `2px solid ${t('lippo-focus-ring', '#356AE6')}`, outlineOffset: -2 }, // Figma 1001:645 (#356AE6, tanpa token)
            '&.Mui-disabled': { opacity: 0.42 }
          },
          '&[aria-current] > .MuiTreeItem-content': {
            backgroundColor: C.m300,
            color: C.m700,
            '&::before': {
              content: '""',
              position: 'absolute',
              left: 8,
              top: 'calc(50% - 12px)',
              width: 3,
              height: 24,
              borderRadius: 2,
              backgroundColor: C.m700
            }
          },
          '& .MuiTreeItem-iconContainer': { width: 16, marginRight: 0 },
          '& .MuiTreeItem-label': { paddingLeft: 0, fontSize: '0.875rem', lineHeight: '20px', fontWeight: 400 },
          '& .MuiTreeItem-content.Mui-selected .MuiTreeItem-label, &[aria-current] > .MuiTreeItem-content .MuiTreeItem-label': { fontWeight: 600 }
        }
      }
    },

    // Badge 2.0 (Count 3008:88926, dibaca 2026-11-24): Coral, tinggi/min 20, padding 2/6, radius 999, angka 10/12 Semi Bold putih
    // (Dark #EC7765 + #1A1918), maksimal 99+; dot 6.
    MuiBadge: {
      defaultProps: { max: 99 },
      styleOverrides: {
        badge: {
          backgroundColor: C.coral,
          color: t('lippo-badge-text', C.white),
          fontSize: '0.625rem',
          lineHeight: '12px',
          fontWeight: 600,
          minWidth: 20,
          height: 20,
          padding: '2px 6px',
          boxSizing: 'border-box',
          borderRadius: 999
        },
        dot: { minWidth: 6, width: 6, height: 6, padding: 0 } // Figma badge-dot 6×6
      }
    },

    // Slider v2.0 (set 2876:122443, guideline 2876:122549 / 2876:122709, dibaca 2026-11-24): track 6 radius penuh, rail Black/400,
    // thumb 20 Mahogany + garis putih 2 + bayangan 0 2 4 .15, area sentuh 44; disabled seluruh komponen 50% (rail Black/600, track/thumb Black/700
    // tanpa garis). Dark: track/thumb #9B4646, garis thumb #3C3837, rail #3C3837. Hover tidak berbeda dari Default; fokus memakai halo.
    MuiSlider: {
      defaultProps: { color: 'secondary' },
      styleOverrides: {
        root: {
          height: 6,
          padding: '19px 0',
          color: t('lippo-slider-active', C.m700),
          '&.Mui-disabled': {
            opacity: 0.5,
            color: C.black700,
            '& .MuiSlider-rail': { backgroundColor: t('lippo-slider-disabled-rail', C.black600) },
            '& .MuiSlider-thumb': { border: 0 }
          },
          '&.MuiSlider-vertical': { width: 6, height: 160, padding: '0 19px' }
        },
        rail: { height: 6, borderRadius: 999, backgroundColor: t('lippo-slider-rail', C.black400), opacity: 1 },
        track: { height: 6, border: 0, borderRadius: 999 },
        thumb: {
          width: 20,
          height: 20,
          border: `2px solid ${t('lippo-slider-thumb-stroke', C.white)}`,
          boxShadow: '0 2px 4px rgba(0, 0, 0, 0.15)',
          '&::before': { boxShadow: 'none' },
          '&::after': { width: 44, height: 44 }, // area sentuh 44
          '&:hover': { boxShadow: '0 2px 4px rgba(0, 0, 0, 0.15)' },
          '&.Mui-focusVisible, &.Mui-active': { boxShadow: `0 2px 4px rgba(0, 0, 0, 0.15), 0 0 0 4px ${C.m300}` } // halo fokus [DERIVED warna]
        },
        mark: { width: 4, height: 4, borderRadius: 0, backgroundColor: C.white, opacity: 1 },
        markActive: { backgroundColor: C.white, opacity: 1 },
        valueLabel: {
          width: 33,
          height: 33,
          padding: 0,
          borderRadius: '50% 50% 50% 0',
          backgroundColor: C.m500,
          color: t('lippo-slider-label-text', C.black300),
          fontSize: '0.625rem',
          lineHeight: '12px',
          fontWeight: 500,
          transform: 'translateY(-100%) scale(0) rotate(-45deg)',
          '&.MuiSlider-valueLabelOpen': { transform: 'translateY(-100%) scale(1) rotate(-45deg)' },
          '&::before': { display: 'none' },
          '& > *': { transform: 'rotate(45deg)' }
        },
        markLabel: { fontSize: '0.625rem', lineHeight: '12px', color: C.black900 },
        markLabelActive: { color: C.black900 }
      }
    }
  };
}
