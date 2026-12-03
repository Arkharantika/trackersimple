'use client';

import { ReactNode } from 'react';

import Checkbox from '@mui/material/Checkbox';
import Divider from '@mui/material/Divider';
import ListItemIcon from '@mui/material/ListItemIcon';
import Menu, { MenuProps } from '@mui/material/Menu';
import MenuItem from '@mui/material/MenuItem';
import MenuList from '@mui/material/MenuList';
import Paper from '@mui/material/Paper';
import Radio from '@mui/material/Radio';
import Typography from '@mui/material/Typography';

// Sumber: page Figma "Menu Item" (58:8869), guideline 924:18135.
// Varian: text | icon | radio | checkbox (jangan dicampur dalam satu menu). Ukuran: large | small.
export type LippoMenuType = 'text' | 'icon' | 'radio' | 'checkbox';
export type LippoMenuSize = 'large' | 'small';

export interface LippoMenuItemData {
  id: string;
  label: string;
  /** Hanya dipakai pada type="icon" (14px). */
  icon?: ReactNode;
  /** Shortcut/status opsional di kanan, mis. "⌘ E". */
  shortcut?: string;
  disabled?: boolean;
  /** Aksi berisiko: tampil terakhir setelah pemisah, warna error. */
  destructive?: boolean;
  /** Dipakai type radio/checkbox. */
  checked?: boolean;
}

export interface LippoMenuProps extends Omit<MenuProps, 'children' | 'onSelect'> {
  items: LippoMenuItemData[];
  type?: LippoMenuType;
  /** small hanya untuk UI desktop yang padat. */
  size?: LippoMenuSize;
  onSelect?: (id: string) => void;
}

/** Gaya permukaan untuk menu statis (pratinjau/dokumentasi); menu popover sudah di-style tema. */
export const lippoMenuSurfaceSx = {
  width: 330,
  maxWidth: '100%',
  border: '1px solid var(--color-black-400, #E6E9EC)',
  borderRadius: '6px',
  boxShadow: 'none',
  overflow: 'hidden'
} as const;

const ERROR = 'var(--color-accent-coral-solid, #F05A44)';

export function renderLippoMenuItems({ items, type = 'text', size = 'large', onSelect }: Pick<LippoMenuProps, 'items' | 'type' | 'size' | 'onSelect'>) {
  const role = type === 'radio' ? 'menuitemradio' : type === 'checkbox' ? 'menuitemcheckbox' : 'menuitem';
  // Aksi destruktif dipindah ke akhir (Figma: letakkan terakhir setelah pemisah).
  const ordered = [...items.filter((i) => !i.destructive), ...items.filter((i) => i.destructive)];

  // Array datar (bukan Fragment): MUI Menu tidak menerima Fragment sebagai anak langsung.
  return ordered.flatMap((item, index) => [
    ...(index > 0 ? [<Divider key={`${item.id}-divider`} sx={{ my: size === 'small' ? 0.75 : 1 }} />] : []),
    (
        <MenuItem
          key={item.id}
          role={role}
          aria-checked={type === 'radio' || type === 'checkbox' ? Boolean(item.checked) : undefined}
          disabled={item.disabled}
          dense={size === 'small'}
          onClick={() => onSelect?.(item.id)}
          // Figma 58:9015/58:9027: pada Small, radio/checkbox memakai komponen Checkbox/Radio Medium (label 14/20), bukan 12/16.
          sx={{
            ...(item.destructive ? { color: ERROR } : null),
            ...(type === 'radio' || type === 'checkbox' ? { gap: '6px', fontSize: '0.875rem', lineHeight: '20px' } : null)
          }}
        >
          {type === 'icon' && item.icon && <ListItemIcon sx={item.destructive ? { color: ERROR } : undefined}>{item.icon}</ListItemIcon>}
          {type === 'radio' && <Radio checked={Boolean(item.checked)} tabIndex={-1} disableRipple inputProps={{ 'aria-hidden': true }} sx={{ p: 0 }} />}
          {type === 'checkbox' && <Checkbox checked={Boolean(item.checked)} tabIndex={-1} disableRipple inputProps={{ 'aria-hidden': true }} sx={{ p: 0 }} />}
          <Typography component="span" sx={{ flex: 1, minWidth: 0, font: 'inherit', color: 'inherit' }} noWrap>
            {item.label}
          </Typography>
          {item.shortcut && (
            <Typography component="span" sx={{ font: 'inherit', fontSize: '0.75rem', color: 'var(--color-black-800, #6C7583)' }}>
              {item.shortcut}
            </Typography>
          )}
        </MenuItem>
    )
  ]);
}

/** Menu popover berlabel: fokus kembali ke trigger saat ditutup (perilaku bawaan MUI). */
export default function LippoMenu({ items, type = 'text', size = 'large', onSelect, ...menuProps }: LippoMenuProps) {
  return (
    <Menu {...menuProps} MenuListProps={{ dense: size === 'small', ...menuProps.MenuListProps }}>
      {renderLippoMenuItems({ items, type, size, onSelect })}
    </Menu>
  );
}

/** Menu statis (tanpa popover) untuk pratinjau dan dokumentasi. */
export function LippoMenuPreview({ items, type = 'text', size = 'large', label }: Pick<LippoMenuProps, 'items' | 'type' | 'size'> & { label: string }) {
  return (
    <Paper elevation={0} sx={lippoMenuSurfaceSx}>
      <MenuList dense={size === 'small'} aria-label={label} sx={{ p: size === 'small' ? '6px' : 1, '& > .MuiDivider-root': { mx: size === 'small' ? 0.75 : 1 } }}>
        {renderLippoMenuItems({ items, type, size })}
      </MenuList>
    </Paper>
  );
}
