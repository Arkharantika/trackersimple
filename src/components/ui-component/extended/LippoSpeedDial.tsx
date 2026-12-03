'use client';

import { KeyboardEvent, ReactNode, useCallback, useEffect, useId, useRef, useState } from 'react';

import Box from '@mui/material/Box';
import Dialog from '@mui/material/Dialog';
import Typography from '@mui/material/Typography';
import { Plus as IconPlus, X as IconX } from '@phosphor-icons/react';
// Sumber: page Figma "FAB / Speed Dial" (188:17334), guideline v2.0 (25-Okt-2026, dibaca 2026-10-26): FAB dan Speed Dial satu komponen;
// Speed Dial = perilaku ekspansi FAB. Trigger 56 Mahogany 700 (radius 28, bayangan Mahogany 30%, ikon putih 24); aksi: label gelap (radius 6,
// padding 6/12, 12/16 Medium putih) + tombol bulat 48 (putih, border #E6E9EC, ikon 20 Mahogany). Gap antar aksi 12, label-tombol 12,
// FAB-aksi 16 (naik) / 12 (turun). Sampai 6 aksi: Speed Dial melayang dengan scrim #020617 25%. Lebih dari 6 aksi: Grid Overlay
// (modal tengah 470 di desktop, bottom sheet di mobile; dim 40%; kolom adaptif: 7–8 = 4, 9 = 3).
export interface LippoSpeedDialAction {
  id: string;
  /** Verb-first, mis. "Unggah dokumen". Label selalu tampil. */
  label: string;
  icon: ReactNode;
  onClick?: () => void;
}

export interface LippoSpeedDialProps {
  /** 1–6 aksi menjadi Speed Dial melayang; lebih dari 6 menjadi Grid Overlay. Semua aksi terkait satu alur kerja. */
  actions: LippoSpeedDialAction[];
  /** Nama aksesibel FAB, mis. "Aksi cepat dokumen". */
  ariaLabel: string;
  /** up (default): untuk FAB kanan-bawah; down: FAB di header/strip aksi. */
  direction?: 'up' | 'down';
  /** Judul Grid Overlay (lebih dari 6 aksi); default = ariaLabel. */
  gridTitle?: string;
  /** fixed: menempel ke viewport; absolute: ke parent relative (pratinjau); static: di alur. */
  position?: 'fixed' | 'absolute' | 'static';
  /** Offset dari tepi (px) untuk fixed/absolute. */
  offset?: number;
  sx?: object;
}

const MAHOGANY = 'var(--color-mahogany-700, #602626)';
// FAB solid: di dark = Solid Mahogany #9B4646 (lihat styles/lippoland-dark.css), Light tetap Mahogany/700
const FAB_BG = 'var(--lippo-solid-mahogany, var(--color-mahogany-700, #602626))';
const INK = 'var(--color-primary-black, #020617)';

const reducedMotion = { '@media (prefers-reduced-motion: reduce)': { transition: 'none !important', animation: 'none !important' } };

export const SPEED_DIAL_MAX_ACTIONS = 6;

export default function LippoSpeedDial({ actions, ariaLabel, direction = 'up', position = 'fixed', offset = 32, gridTitle, sx }: LippoSpeedDialProps) {
  const [open, setOpen] = useState(false);
  const grid = actions.length > SPEED_DIAL_MAX_ACTIONS;
  const columns = actions.length === 9 ? 3 : 4;
  const triggerRef = useRef<HTMLButtonElement>(null);
  const itemRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const menuId = useId();
  const up = direction === 'up';

  const close = useCallback((restoreFocus = true) => {
    setOpen(false);
    if (restoreFocus) triggerRef.current?.focus();
  }, []);

  // Fokus ke aksi aktif pertama saat dibuka.
  useEffect(() => {
    if (open) itemRefs.current.find((el) => el)?.focus();
  }, [open]);

  const onKeyDown = (event: KeyboardEvent) => {
    if (!open) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      close();
      return;
    }
    const nodes = itemRefs.current.filter(Boolean) as HTMLButtonElement[];
    const current = nodes.indexOf(document.activeElement as HTMLButtonElement);
    if (['ArrowUp', 'ArrowDown'].includes(event.key) && nodes.length) {
      event.preventDefault();
      // Urutan visual: naik → item pertama paling dekat FAB (bawah); panah atas menuju item berikutnya.
      const step = (event.key === 'ArrowDown') === up ? -1 : 1;
      const next = (current + step + nodes.length) % nodes.length;
      nodes[next].focus();
    }
    if (event.key === 'Home') nodes[0]?.focus();
    if (event.key === 'End') nodes[nodes.length - 1]?.focus();
  };

  const ordered = actions.map((action, index) => ({ action, index }));

  const stack = (
    <Box
      id={menuId}
      role="menu"
      aria-label={ariaLabel}
      hidden={!open || grid}
      sx={{ display: open && !grid ? 'flex' : 'none', flexDirection: up ? 'column-reverse' : 'column', alignItems: 'flex-end', gap: '12px' }}
    >
      {ordered.map(({ action, index }) => (
        <Box
          key={action.id}
          component="button"
          type="button"
          role="menuitem"
          ref={(el: HTMLButtonElement | null) => {
            itemRefs.current[index] = el;
          }}
          onClick={() => {
            action.onClick?.();
            close();
          }}
          sx={{
            display: 'flex',
            alignItems: 'center',
            gap: '12px',
            minHeight: 44,
            p: 0,
            border: 0,
            background: 'none',
            cursor: 'pointer',
            font: 'inherit',
            borderRadius: '22px',
            '&:focus-visible': { outline: `2px solid #fff`, outlineOffset: 2, boxShadow: `0 0 0 4px ${MAHOGANY}` },
            '&:hover .lippo-sd-circle': { backgroundColor: 'var(--color-mahogany-300, #F5EBEB)' }
          }}
        >
          <Typography
            component="span"
            sx={{
              px: '12px',
              py: '6px',
              borderRadius: '6px',
              backgroundColor: INK,
              color: 'var(--color-background-primary, #fff)', // kontras dengan INK di kedua mode
              font: 'var(--typography-inter-body-12-medium)',
              whiteSpace: 'nowrap',
              boxShadow: '0px 2px 4px rgba(0,0,0,0.1)' // Figma action-tooltip 0 2 / blur 4
            }}
          >
            {action.label}
          </Typography>
          <Box
            className="lippo-sd-circle"
            aria-hidden="true"
            sx={{
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              width: 48,
              height: 48,
              borderRadius: '24px',
              backgroundColor: 'var(--color-background-primary)',
              border: '1px solid var(--lippo-speed-dial-border, #E6E9EC)',
              color: MAHOGANY,
              boxShadow: '0px 4px 8px rgba(0,0,0,0.1)', // Figma action-button-circle 0 4 / blur 8
              '& svg': { width: 20, height: 20 }
            }}
          >
            {action.icon}
          </Box>
        </Box>
      ))}
    </Box>
  );

  const trigger = (
    <Box
      component="button"
      type="button"
      ref={triggerRef}
      aria-label={ariaLabel}
      aria-expanded={open}
      aria-controls={grid ? undefined : menuId}
      onClick={() => (open ? close(false) : setOpen(true))}
      aria-haspopup={grid ? 'dialog' : 'menu'}
      sx={{
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        width: 56,
        height: 56,
        p: 0,
        border: 0,
        borderRadius: '28px',
        cursor: 'pointer',
        color: 'var(--lippo-on-solid, #fff)',
        backgroundColor: FAB_BG,
        boxShadow: '0px 8px 16px rgba(96, 38, 38, 0.3)', // Figma fab-trigger 0 8 / blur 16
        transition: 'background-color 150ms ease',
        '&:hover': { backgroundColor: 'var(--lippo-solid-mahogany-hover, var(--color-mahogany-600, #784747))' },
        '&:focus-visible': { outline: '2px solid #fff', outlineOffset: 0, boxShadow: `0 0 0 4px ${MAHOGANY}` },
        '& svg': { width: 24, height: 24, transition: 'transform 150ms ease' },
        ...reducedMotion
      }}
    >
      {open && !grid ? <IconX /> : <IconPlus />}
    </Box>
  );

  const placement =
    position === 'static'
      ? {}
      : { position, right: offset, ...(up ? { bottom: offset } : { top: offset }), zIndex: position === 'fixed' ? 1020 : 3 };

  return (
    <>
      {open && !grid && position !== 'static' && (
        <Box
          aria-hidden="true"
          onClick={() => close()}
          sx={{ position, inset: 0, zIndex: position === 'fixed' ? 1019 : 2, backgroundColor: INK, opacity: 0.25 }}
        />
      )}
      <Box
        onKeyDown={onKeyDown}
        sx={{ display: 'flex', flexDirection: up ? 'column-reverse' : 'column', alignItems: 'flex-end', gap: up ? '16px' : '12px', ...placement, ...sx }}
      >
        {trigger}
        {stack}
      </Box>
      {grid && (
        <Dialog
          open={open}
          onClose={() => close()}
          aria-labelledby={`${menuId}-grid-title`}
          fullWidth
          maxWidth={false}
          sx={{ '& .MuiDialog-container': { alignItems: { xs: 'flex-end', sm: 'center' } } }}
          PaperProps={{
            sx: {
              m: { xs: 0, sm: 2 },
              width: { xs: '100%', sm: 470 },
              maxWidth: { xs: '100%', sm: 470 },
              borderRadius: { xs: '12px 12px 0 0', sm: '12px' },
              p: '16px 20px 20px'
            }
          }}
        >
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '24px', mb: '16px' }}>
            <Typography id={`${menuId}-grid-title`} component="h2" sx={{ font: 'var(--typography-inter-body-16-semibold)', color: 'var(--color-text-primary)' }}>
              {gridTitle ?? ariaLabel}
            </Typography>
            <Box
              component="button"
              type="button"
              aria-label="Tutup"
              onClick={() => close()}
              sx={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: 26, height: 26, minWidth: 44, minHeight: 44, m: '-9px', p: 0, border: 0, background: 'none', cursor: 'pointer', color: 'var(--color-text-secondary)', '&:focus-visible': { outline: `2px solid ${MAHOGANY}`, outlineOffset: 0, borderRadius: '50%' } }}
            >
              <Box component="span" sx={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: 26, height: 26, borderRadius: '50%', backgroundColor: 'var(--color-black-300, #F1F5F9)' }}>
                <IconX size={14} aria-hidden="true" />
              </Box>
            </Box>
          </Box>
          <Box sx={{ display: 'grid', gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`, gap: '16px' }}>
            {actions.map((action) => (
              <Box
                key={action.id}
                component="button"
                type="button"
                onClick={() => {
                  action.onClick?.();
                  close();
                }}
                sx={{
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  gap: '8px',
                  minHeight: 92,
                  p: '12px',
                  border: '1px solid var(--color-black-400, #E6E9EC)',
                  borderRadius: '8px',
                  background: 'var(--color-background-primary)',
                  cursor: 'pointer',
                  font: 'var(--typography-inter-body-12-medium)',
                  color: 'var(--color-text-primary)',
                  textAlign: 'center',
                  '&:hover': { backgroundColor: 'var(--color-mahogany-200, #F9F6F6)' },
                  '&:focus-visible': { outline: `2px solid ${MAHOGANY}`, outlineOffset: 2 }
                }}
              >
                <Box component="span" aria-hidden="true" sx={{ display: 'inline-flex', color: MAHOGANY, '& svg': { width: 24, height: 24 } }}>
                  {action.icon}
                </Box>
                {action.label}
              </Box>
            ))}
          </Box>
        </Dialog>
      )}
    </>
  );
}
