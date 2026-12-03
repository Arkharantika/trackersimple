import { MagnifyingGlass as IconMagnifyingGlass, X as IconX } from '@phosphor-icons/react';
import { ChangeEvent, KeyboardEvent, ReactNode, useEffect, useId } from 'react';

import CircularProgress from '@mui/material/CircularProgress';
import IconButton from '@mui/material/IconButton';
import InputAdornment from '@mui/material/InputAdornment';
import OutlinedInput, { OutlinedInputProps } from '@mui/material/OutlinedInput';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';

export type SearchBarSurface = 'muted' | 'white';

export interface SearchBarProps extends Omit<OutlinedInputProps, 'onChange' | 'value'> {
  accessibleLabel: string;
  helperText?: ReactNode;
  loading?: boolean;
  onChange: (value: string) => void;
  onClear?: () => void;
  resultCount?: number;
  surface?: SearchBarSurface;
  value: string;
  /** dipanggil saat Enter (pencarian global) atau setelah debounce 300 ms bila `searchOnType` (tabel lokal) */
  onSearch?: (query: string) => void;
  searchOnType?: boolean;
  /** minimal karakter sebelum mencari saat mengetik (default 3) */
  minChars?: number;
}

export default function SearchBar({
  accessibleLabel,
  helperText,
  loading = false,
  onChange,
  onClear,
  placeholder = 'Cari', // Search Bar v2.0: "Cari" tanpa elipsis
  onSearch,
  searchOnType = false,
  minChars = 3,
  resultCount,
  surface = 'white', // Figma 2026-10-21 (2363:50710): putih + border Black/400
  sx,
  value,
  ...others
}: SearchBarProps) {
  const helperId = useId();

  const clear = () => {
    onChange('');
    onClear?.();
  };

  // v2.0: cari saat mengetik (tabel lokal) dengan debounce 300 ms dan minimal 3 karakter; pencarian global memakai Enter
  useEffect(() => {
    if (!searchOnType || !onSearch) return undefined;
    const q = value.trim();
    if (q.length > 0 && q.length < minChars) return undefined;
    const timer = window.setTimeout(() => onSearch(q), 300);
    return () => window.clearTimeout(timer);
  }, [value, searchOnType, onSearch, minChars]);

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Escape' && value) {
      event.preventDefault();
      clear();
    }
    if (event.key === 'Enter' && onSearch) {
      event.preventDefault();
      onSearch(value.trim());
    }
  };

  return (
    <Stack role="search" spacing={0.5} sx={{ width: '100%' }}>
      <OutlinedInput
        {...others}
        aria-describedby={helperText ? helperId : undefined}
        inputProps={{ ...others.inputProps, 'aria-label': accessibleLabel }}
        onChange={(event: ChangeEvent<HTMLInputElement>) => onChange(event.target.value)}
        onKeyDown={handleKeyDown}
        placeholder={placeholder}
        startAdornment={
          <InputAdornment position="start">
            <IconMagnifyingGlass aria-hidden size={16} />
          </InputAdornment>
        }
        endAdornment={
          loading || value ? (
            <InputAdornment position="end">
              {loading ? (
                <CircularProgress aria-label="Memuat hasil pencarian" color="inherit" size={16} />
              ) : (
                <IconButton aria-label="Hapus pencarian" edge="end" onClick={clear} size="small">
                  <IconX aria-hidden size={16} />
                </IconButton>
              )}
            </InputAdornment>
          ) : undefined
        }
        sx={[
          {
            bgcolor: surface === 'muted' ? 'var(--color-black-200, #F9FAFB)' : 'var(--lippo-field-bg, var(--color-background-primary))',
            height: 44,
            '& .MuiOutlinedInput-input': { py: '12px' },
            '& .MuiInputAdornment-root': { color: 'var(--color-black-900)' }
          },
          ...(Array.isArray(sx) ? sx : [sx])
        ]}
        value={value}
      />
      {helperText && (
        <Typography color="text.secondary" id={helperId} variant="caption">
          {helperText}
        </Typography>
      )}
      <Typography aria-live="polite" sx={{ height: 0, overflow: 'hidden', position: 'absolute', width: 0 }}>
        {loading ? 'Hasil sedang dimuat' : resultCount === undefined ? '' : `${resultCount} hasil ditemukan`}
      </Typography>
    </Stack>
  );
}
