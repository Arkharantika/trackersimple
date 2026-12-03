'use client';

import { forwardRef } from 'react';
import { CheckCircle, IconProps, Info, Warning, XCircle } from '@phosphor-icons/react';

// Ikon Phosphor (Figma Iconography: `ph:*`). Varian fill dipakai untuk ikon status (Alert/Toast).
const fill = (Icon: typeof CheckCircle) => forwardRef<SVGSVGElement, IconProps>((props, ref) => <Icon ref={ref} weight="fill" {...props} />);

export const IconCheckCircleFill = fill(CheckCircle);
export const IconXCircleFill = fill(XCircle);
export const IconInfoFill = fill(Info);
export const IconWarningFill = fill(Warning);
