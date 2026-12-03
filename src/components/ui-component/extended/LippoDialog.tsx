'use client';

import { X as IconX } from '@phosphor-icons/react';
import { ReactNode, useId, useState } from 'react';

import Box from '@mui/material/Box';
import Dialog, { DialogProps } from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import IconButton from '@mui/material/IconButton';
import Typography from '@mui/material/Typography';

import LippoAlertDialog from './LippoAlertDialog';

// ==============================|| LIPPO DIALOG (Figma: Dialog / Modal › Modal 292:3211) ||============================== //
// Standard Modal (Form / Content / Preview / Selection), role="dialog", lebar 600–900 (< 1000). Perilaku mengikuti Dialog & Modal Guidelines v2.0
// (`2907:143900`, dibaca 2026-10-27): tombol ✕ di header wajib; fokus awal ke input pertama yang bisa diedit (atau ✕ bila hanya konten baca);
// klik backdrop menutup HANYA bila form bersih, bila `dirty` muncul konfirmasi "Buang perubahan?" (modal bertumpuk yang diizinkan);
// ESC dan ✕ menutup (= Batal); saat `loading` ESC, backdrop, dan ✕ dikunci agar data tidak rusak; header dan footer tetap, isi yang menggulir.
// Pakai `loading` dari proses submit dan tampilkan Spinner/nonaktif pada tombol Submit di `actions`.
export interface LippoDialogProps extends Omit<DialogProps, 'children' | 'maxWidth' | 'onClose' | 'title'> {
  actions?: ReactNode;
  /** lebar Content/Form Dialog: sm 600 (default) atau md 900; Figma membatasi 600–900 dan tidak boleh mendekati 1000 (Layout Specs - Overlay & Z-Index) */
  maxWidth?: 'sm' | 'md';
  children: ReactNode;
  description?: ReactNode;
  onClose: () => void;
  showClose?: boolean;
  title: ReactNode;
  /** form sudah diisi: klik backdrop meminta konfirmasi buang perubahan alih-alih menutup */
  dirty?: boolean;
  /** proses submit berjalan: ESC, klik luar, dan ✕ dikunci */
  loading?: boolean;
  discardTitle?: ReactNode;
  discardDescription?: ReactNode;
  discardCancelLabel?: ReactNode;
  discardConfirmLabel?: ReactNode;
}

const EDITABLE = 'input:not([type="hidden"]):not([disabled]):not([readonly]), textarea:not([disabled]):not([readonly]), select:not([disabled]), [contenteditable="true"]';

export default function LippoDialog({
  actions,
  children,
  description,
  maxWidth = 'sm',
  onClose,
  open,
  showClose = true,
  title,
  dirty = false,
  loading = false,
  discardTitle = 'Buang perubahan?',
  discardDescription = 'Perubahan belum disimpan. Yakin membuang draft ini?',
  discardCancelLabel = 'Lanjut mengedit',
  discardConfirmLabel = 'Buang perubahan',
  TransitionProps,
  ...others
}: LippoDialogProps) {
  const titleId = useId();
  const descriptionId = useId();
  const [askDiscard, setAskDiscard] = useState(false);

  const handleClose: DialogProps['onClose'] = (_event, reason) => {
    if (loading) return;
    if (reason === 'backdropClick' && dirty) {
      setAskDiscard(true);
      return;
    }
    onClose();
  };

  // fokus awal: input pertama yang bisa diedit; bila tidak ada, tombol Tutup (✕)
  const focusInitial = (node: HTMLElement) => {
    const content = node.querySelector('.MuiDialogContent-root');
    const target = content?.querySelector<HTMLElement>(EDITABLE) ?? node.querySelector<HTMLElement>('.LippoDialog-close');
    target?.focus();
  };

  return (
    <>
      <Dialog
        {...others}
        aria-busy={loading || undefined}
        aria-describedby={description ? descriptionId : undefined}
        aria-labelledby={titleId}
        disableEscapeKeyDown={loading}
        fullWidth
        maxWidth={maxWidth}
        onClose={handleClose}
        open={open}
        PaperProps={{
          ...others.PaperProps,
          sx: {
            m: { xs: 1.5, sm: 4 },
            width: { xs: 'calc(100% - 24px)', sm: '100%' },
            maxHeight: { xs: 'calc(100% - 24px)', sm: 'calc(100% - 64px)' },
            ...(others.PaperProps?.sx as object)
          }
        }}
        TransitionProps={{
          ...TransitionProps,
          onEntered: (node, isAppearing) => {
            focusInitial(node as HTMLElement);
            TransitionProps?.onEntered?.(node, isAppearing);
          }
        }}
      >
        <DialogTitle>
          <Box sx={{ minWidth: 0 }}>
            <Typography id={titleId} component="h2" variant="h3" className="LippoDialog-title">
              {title}
            </Typography>
            {description && (
              <Typography id={descriptionId} color="text.secondary" className="LippoDialog-description">
                {description}
              </Typography>
            )}
          </Box>
          {showClose && (
            <IconButton aria-label="Tutup dialog" disabled={loading} onClick={onClose} className="LippoDialog-close">
              <IconX aria-hidden size={16} />
            </IconButton>
          )}
        </DialogTitle>
        <DialogContent>{children}</DialogContent>
        {actions && <DialogActions>{actions}</DialogActions>}
      </Dialog>

      <LippoAlertDialog
        open={open && askDiscard}
        severity="warning"
        destructive
        title={discardTitle}
        description={discardDescription}
        cancelLabel={discardCancelLabel}
        confirmLabel={discardConfirmLabel}
        confirmColor="error"
        onCancel={() => setAskDiscard(false)}
        onConfirm={() => {
          setAskDiscard(false);
          onClose();
        }}
      />
    </>
  );
}
