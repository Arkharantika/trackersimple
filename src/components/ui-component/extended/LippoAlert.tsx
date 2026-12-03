import { Info as IconInfo } from '@phosphor-icons/react';
import { ReactNode } from 'react';

import Alert, { AlertProps } from '@mui/material/Alert';
import AlertTitle from '@mui/material/AlertTitle';


export type LippoAlertSize = 'medium' | 'small';
export type LippoAlertSeverity = 'error' | 'info' | 'success' | 'warning' | 'neutral';
/** `outlined` deprecated (dihapus dari Figma v2.0); dirender sebagai `solid`. */
export type LippoAlertTreatment = 'solid' | 'outlined' | 'ghost';

export interface LippoAlertProps extends Omit<AlertProps, 'severity' | 'title' | 'variant'> {
  description?: ReactNode;
  severity?: LippoAlertSeverity;
  size?: LippoAlertSize;
  title?: ReactNode;
  treatment?: LippoAlertTreatment;
  /** Warning: `caution` (role alert, default) atau `pending` (proses menunggu, role status) */
  urgency?: 'caution' | 'pending';
}

const iconMapping = {
  error: <IconInfo aria-hidden size={14} />,
  info: <IconInfo aria-hidden size={14} />,
  success: <IconInfo aria-hidden size={14} />,
  warning: <IconInfo aria-hidden size={14} />
};

// Figma Alert v2.0 (58:9438, set 2765:66269, dibaca 2026-11-24): State Info/Success/Warning/Error/Neutral × Size × Type Solid/Ghost.
// Solid untuk banner halaman/modul; Ghost (tanpa fill, border, padding) untuk kartu, tabel, modal ringkas, drawer. Tidak auto-dismiss,
// tanpa focus trap, maksimal 1–2 aksi; tombol tutup tidak untuk error kritis yang belum diselesaikan.
// Role: Error dan Warning caution = role="alert"; Info, Success, Warning pending, Neutral = role="status".
export default function LippoAlert({
  children,
  className = '',
  description,
  iconMapping: customIconMapping,
  severity = 'info',
  size = 'medium',
  sx,
  title,
  treatment = 'solid',
  urgency = 'caution',
  role,
  ...others
}: LippoAlertProps) {
  const neutral = severity === 'neutral';
  const assertive = severity === 'error' || (severity === 'warning' && urgency === 'caution');
  return (
    <Alert
      {...others}
      role={role ?? (assertive ? 'alert' : 'status')}
      className={`${size === 'small' ? 'MuiAlert-sizeSmall' : 'MuiAlert-sizeMedium'} ${neutral ? 'LippoAlert-neutral' : ''} ${className}`.trim()}
      iconMapping={customIconMapping || iconMapping}
      icon={neutral ? <IconInfo aria-hidden size={14} /> : undefined}
      severity={neutral ? 'info' : severity}
      sx={[
        {
          flexWrap: { xs: 'wrap', sm: 'nowrap' },
          '& .MuiAlert-message': { minWidth: 0, flex: '1 1 200px' },
          '& .MuiAlert-action': {
            pl: { xs: 0, sm: 2 },
            pt: { xs: 1, sm: 0 },
            mr: 0,
            ml: { xs: '26px', sm: 'auto' },
            width: { xs: 'calc(100% - 26px)', sm: 'auto' },
            justifyContent: { xs: 'flex-start', sm: 'flex-end' }
          }
        },
        treatment === 'ghost' && { bgcolor: 'transparent', border: 0, p: 0, '&.MuiAlert-sizeSmall': { p: 0 } },
        ...(Array.isArray(sx) ? sx : [sx])
      ]}
      variant="standard"
    >
      {title && <AlertTitle>{title}</AlertTitle>}
      {description ?? children}
    </Alert>
  );
}
