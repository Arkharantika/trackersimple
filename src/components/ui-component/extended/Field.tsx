'use client';

import { ReactNode } from 'react';

// material-ui
import MenuItem from '@mui/material/MenuItem';
import TextField, { TextFieldProps } from '@mui/material/TextField';
import InputAdornment from '@mui/material/InputAdornment';

// ==============================|| FIELD (Figma: Field > Input / Select / Text Area) ||============================== //
// Label statis di atas (14 Regular, bintang coral), container 44px (Large) / 36px (Small), helper 12px di bawah.
// Prefix/suffix = segmen abu #F1F5F9 menempel di tepi container. Ikon 16px. Error: border + pesan coral.
// Dasar visual ada di themes/lippolandOverrides.tsx; komponen ini hanya merakit anatomi Figma.

export interface FieldOption {
  value: string;
  label: string;
}

export type FieldProps = Omit<TextFieldProps, 'size' | 'variant' | 'select' | 'multiline' | 'label' | 'prefix'> & {
  label?: string;
  type?: 'input' | 'select' | 'textarea';
  size?: 'large' | 'small';
  startIcon?: ReactNode;
  endIcon?: ReactNode;
  prefix?: ReactNode; // segmen abu di kiri
  interactivePrefix?: boolean; // prefix berisi kontrol (mis. pilih domain): lebar mengikuti isi, bisa diklik
  suffix?: ReactNode; // segmen abu di kanan
  interactiveSuffix?: boolean; // suffix berisi kontrol (mis. tombol tampilkan password): bisa diklik
  options?: FieldOption[]; // untuk type="select"
  inputType?: string; // text, email, number, ...
  viewOnly?: boolean; // state View Only (Figma 1441:12738): bg #F9FAFB, teks gelap, tidak bisa diubah
};

const Segment = ({ side, size, children, interactive = false }: { side: 'left' | 'right'; size: 'large' | 'small'; children: ReactNode; interactive?: boolean }) => (
  <InputAdornment
    position={side === 'left' ? 'start' : 'end'}
    disablePointerEvents={!interactive}
    sx={{
      alignSelf: 'stretch',
      bgcolor: 'var(--lippo-field-segment-bg, var(--color-black-300, #F1F5F9))', // Dark v2.0 #3C3837
      color: 'var(--color-primary-black, #020617)',
      flexShrink: 0,
      fontSize: 'inherit',
      height: 'auto',
      justifyContent: 'center',
      maxHeight: 'none',
      minWidth: size === 'small' ? 36 : 44,
      width: interactive ? 'auto' : size === 'small' ? 36 : 44,
      px: interactive ? '8px' : undefined, // v2.0: prefix berkontrol (domain, +62) padding 8, jarak teks-caret 10
      gap: interactive ? '10px' : undefined,
      whiteSpace: 'nowrap',
      [side === 'left' ? 'mr' : 'ml']: 1,
      '& svg': { width: size === 'small' ? 14 : 16, height: size === 'small' ? 14 : 16 }
    }}
  >
    {children}
  </InputAdornment>
);

export default function Field({
  label,
  type = 'input',
  size = 'large',
  startIcon,
  endIcon,
  prefix,
  interactivePrefix = false,
  suffix,
  interactiveSuffix = false,
  options = [],
  inputType,
  viewOnly = false,
  required,
  InputProps,
  ...rest
}: FieldProps) {
  const hasPrefix = !!prefix;
  const hasSuffix = !!suffix;

  return (
    <TextField
      fullWidth
      {...rest}
      type={inputType}
      required={required}
      label={label}
      size={size === 'small' ? 'small' : 'medium'}
      select={type === 'select'}
      // select: placeholder tampil abu bila belum ada nilai (MUI Select tidak menampilkan `placeholder`)
      SelectProps={
        type === 'select' && rest.placeholder
          ? {
              displayEmpty: true,
              renderValue: (v: unknown) =>
                v ? options.find((o) => o.value === v)?.label ?? String(v) : <span style={{ color: 'var(--color-black-700)' }}>{rest.placeholder}</span>,
              ...rest.SelectProps
            }
          : rest.SelectProps
      }
      multiline={type === 'textarea'}
      minRows={type === 'textarea' ? 2 : undefined}
      // Field v2.0: pesan error diumumkan (role alert)
      FormHelperTextProps={{ ...(rest.error && { role: 'alert' }), ...rest.FormHelperTextProps }}
      InputLabelProps={{ shrink: true }}
      InputProps={{
        ...InputProps,
        ...(viewOnly && { readOnly: true }),
        startAdornment:
          hasPrefix || startIcon ? (
            hasPrefix ? (
              <Segment side="left" size={size} interactive={interactivePrefix}>
                {prefix}
              </Segment>
            ) : (
              <InputAdornment position="start">{startIcon}</InputAdornment>
            )
          ) : undefined,
        endAdornment:
          hasSuffix || endIcon ? (
            hasSuffix ? (
              <Segment side="right" size={size} interactive={interactiveSuffix}>
                {suffix}
              </Segment>
            ) : (
              <InputAdornment position="end">{endIcon}</InputAdornment>
            )
          ) : undefined,
        sx: {
          ...(hasPrefix && { pl: '0 !important', overflow: 'hidden' }),
          ...(hasSuffix && { pr: '0 !important', overflow: 'hidden' }),
          ...(InputProps?.sx as object)
        }
      }}
    >
      {type === 'select' &&
        options.map((o) => (
          <MenuItem key={o.value} value={o.value}>
            {o.label}
          </MenuItem>
        ))}
    </TextField>
  );
}
