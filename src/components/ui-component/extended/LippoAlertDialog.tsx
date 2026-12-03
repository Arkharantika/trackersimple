'use client';

import { IconCheckCircleFill, IconInfoFill, IconWarningFill, IconXCircleFill } from 'ui-component/icons';
import { ReactNode, useId } from 'react';

import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import CircularProgress from '@mui/material/CircularProgress';
import Dialog, { DialogProps } from '@mui/material/Dialog';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';

// ==============================|| LIPPO ALERT DIALOG (Figma: Dialog / Modal › Confirmation Dialog 58:10213) ||============================== //
// Confirmation Dialog = pertanyaan keputusan singkat, role="alertdialog" (Figma Dialog & Modal Guidelines v2.0 `2907:143900`, dibaca 2026-10-27):
// lebar FIXED 450 desktop / 350 mobile; tombol mobile tetap berdampingan; klik backdrop DIABAIKAN (pengguna wajib memilih tombol);
// ESC menutup dan sama dengan Batal; tombol ✕ tidak ada; fokus awal: aksi destruktif → Batal, aksi umum → tombol utama;
// saat `loading` tombol konfirmasi menampilkan Spinner, Batal nonaktif, ESC dikunci.
// Aksi: pakai `cancelLabel`/`confirmLabel` (disarankan) atau `actions` kustom (Batal di kiri, konfirmasi di kanan; boleh diberi
// `data-dialog-cancel` / `data-dialog-confirm` agar fokus awal tepat).

export type LippoAlertDialogSeverity = 'error' | 'info' | 'success' | 'warning';

export interface LippoAlertDialogProps extends Omit<DialogProps, 'children' | 'title'> {
  actions?: ReactNode;
  description?: ReactNode;
  severity?: LippoAlertDialogSeverity;
  title: ReactNode;
  /** aksi terstruktur: label tombol Batal (outline) dan konfirmasi (solid); menggantikan `actions` */
  cancelLabel?: ReactNode;
  confirmLabel?: ReactNode;
  onCancel?: () => void;
  onConfirm?: () => void;
  /** warna tombol konfirmasi; default `error` untuk severity error atau `destructive`, selain itu `secondary` (Mahogany) */
  confirmColor?: 'secondary' | 'error' | 'primary';
  /** aksi destruktif (hapus, batalkan transaksi): fokus awal ke Batal agar Enter tidak sengaja tidak mengeksekusi */
  destructive?: boolean;
  /** proses submit berjalan: konfirmasi menampilkan Spinner dan nonaktif, Batal nonaktif, ESC dikunci */
  loading?: boolean;
}

const appearance = {
  error: { color: 'var(--color-accent-coral-solid)', background: 'var(--color-accent-coral-background-fill)', Icon: IconXCircleFill },
  info: { color: 'var(--color-accent-blue-solid)', background: 'var(--color-accent-blue-background-fill)', Icon: IconInfoFill },
  success: {
    color: 'var(--color-accent-green-solid)',
    background: 'var(--color-accent-green-background-fill)',
    Icon: IconCheckCircleFill
  },
  warning: {
    color: 'var(--color-accent-yellow-solid)',
    background: 'var(--color-accent-yellow-background-fill)',
    Icon: IconWarningFill
  }
} as const;

export default function LippoAlertDialog({
  actions,
  description,
  open,
  severity = 'info',
  title,
  cancelLabel,
  confirmLabel,
  onCancel,
  onConfirm,
  confirmColor,
  destructive = false,
  loading = false,
  onClose,
  TransitionProps,
  PaperProps,
  ...others
}: LippoAlertDialogProps) {
  const titleId = useId();
  const descriptionId = useId();
  const { color, background, Icon } = appearance[severity];
  const structured = actions === undefined && (cancelLabel !== undefined || confirmLabel !== undefined);
  const resolvedConfirmColor = confirmColor ?? (destructive || severity === 'error' ? 'error' : 'secondary');

  // klik backdrop diabaikan; ESC = Batal (dikunci saat loading)
  const handleClose: DialogProps['onClose'] = (event, reason) => {
    if (reason === 'backdropClick' || loading) return;
    if (onClose) onClose(event, reason);
    else onCancel?.();
  };

  // fokus awal setelah transisi masuk: destruktif → Batal; umum → tombol utama (konfirmasi)
  const focusInitial = (node: HTMLElement) => {
    const root = node.querySelector('.LippoAlertDialog-actions');
    if (!root) return;
    const buttons = Array.from(root.querySelectorAll<HTMLElement>('button:not([disabled])'));
    const target = destructive
      ? (root.querySelector<HTMLElement>('[data-dialog-cancel]:not([disabled])') ?? buttons[0])
      : (root.querySelector<HTMLElement>('[data-dialog-confirm]:not([disabled])') ?? buttons[buttons.length - 1]);
    target?.focus();
  };

  return (
    <Dialog
      {...others}
      aria-describedby={description ? descriptionId : undefined}
      aria-labelledby={titleId}
      className="LippoAlertDialog"
      disableEscapeKeyDown={loading}
      fullWidth
      maxWidth="xs"
      onClose={handleClose}
      open={open}
      PaperProps={{ ...PaperProps, role: 'alertdialog', 'aria-busy': loading || undefined } as DialogProps['PaperProps']}
      TransitionProps={{
        ...TransitionProps,
        onEntered: (node, isAppearing) => {
          focusInitial(node as HTMLElement);
          TransitionProps?.onEntered?.(node, isAppearing);
        }
      }}
    >
      <Box className="LippoAlertDialog-icon" sx={{ color, backgroundColor: background }}>
        <Icon aria-hidden />
      </Box>
      <Stack className="LippoAlertDialog-copy">
        <Typography id={titleId} component="h2" variant="h4">
          {title}
        </Typography>
        {description && (
          <Typography id={descriptionId} color="text.secondary">
            {description}
          </Typography>
        )}
      </Stack>
      {(structured || actions) && (
        <Stack className="LippoAlertDialog-actions">
          {structured ? (
            <>
              {cancelLabel !== undefined && (
                <Button variant="outlined" color="secondary" data-dialog-cancel disabled={loading} onClick={onCancel}>
                  {cancelLabel}
                </Button>
              )}
              {confirmLabel !== undefined && (
                <Button
                  variant="contained"
                  color={resolvedConfirmColor}
                  data-dialog-confirm
                  disabled={loading}
                  onClick={onConfirm}
                  startIcon={loading ? <CircularProgress size={14} color="inherit" aria-hidden /> : undefined}
                >
                  {confirmLabel}
                </Button>
              )}
            </>
          ) : (
            actions
          )}
        </Stack>
      )}
    </Dialog>
  );
}
