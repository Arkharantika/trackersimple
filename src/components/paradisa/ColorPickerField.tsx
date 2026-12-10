'use client';

import Box from '@mui/material/Box';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { CAT_COLORS } from 'lib/constants';

interface ColorPickerFieldProps {
  label?: string;
  value: string;
  onChange: (hex: string) => void;
}

export default function ColorPickerField({ label = 'Warna Identitas', value, onChange }: ColorPickerFieldProps) {
  const safeHex = /^#[0-9a-fA-F]{6}$/.test(String(value || '').trim()) ? String(value).trim() : CAT_COLORS[0];

  return (
    <Box>
      {label && (
        <Typography sx={{ fontSize: '0.8125rem', fontWeight: 600, color: 'var(--color-text-primary)', mb: 0.75 }}>
          {label}
        </Typography>
      )}
      <Stack direction="row" flexWrap="wrap" alignItems="center" gap={1}>
        {CAT_COLORS.map((hex) => {
          const selected = safeHex.toLowerCase() === hex.toLowerCase();
          return (
            <Box
              key={hex}
              component="button"
              type="button"
              onClick={() => onChange(hex)}
              aria-label={`Pilih warna ${hex}`}
              sx={{
                width: 28,
                height: 28,
                borderRadius: '50%',
                bgcolor: hex,
                cursor: 'pointer',
                border: selected ? '3px solid var(--color-text-primary)' : '2px solid transparent',
                flexShrink: 0
              }}
            />
          );
        })}

        {/* Custom hex color picker */}
        <Box
          component="label"
          sx={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 0.75,
            px: 1,
            height: 28,
            borderRadius: '999px',
            border: '1px solid var(--color-black-400)',
            bgcolor: 'var(--color-black-200)',
            cursor: 'pointer',
            fontSize: '0.72rem',
            fontWeight: 600,
            color: 'var(--color-text-primary)'
          }}
        >
          <Box
            component="input"
            type="color"
            value={safeHex}
            onChange={(e: React.ChangeEvent<HTMLInputElement>) => onChange(e.target.value)}
            aria-label="Pilih warna custom"
            sx={{
              width: 18,
              height: 18,
              p: 0,
              border: 0,
              bgcolor: 'transparent',
              cursor: 'pointer'
            }}
          />
          <span>Custom</span>
        </Box>
      </Stack>
    </Box>
  );
}
