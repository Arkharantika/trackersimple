'use client';

import { Check as IconCheck, User as IconUser } from '@phosphor-icons/react';
import { cloneElement, ReactElement, ReactNode } from 'react';

import Box from '@mui/material/Box';
import Step from '@mui/material/Step';
import StepConnector from '@mui/material/StepConnector';
import StepLabel from '@mui/material/StepLabel';
import Stepper, { StepperProps } from '@mui/material/Stepper';
import { StepIconProps } from '@mui/material/StepIcon';

// Figma Step Symbol Type: Numbered (angka dua digit), Icon (12px), Bullet (titik 11px), Checked (lingkaran terisi + check 16px).
export type LippoStepSymbol = 'numbered' | 'icon' | 'bullet' | 'checked';

export interface LippoStepItem {
  label: ReactNode;
  optional?: ReactNode;
  error?: boolean;
  completed?: boolean;
  /** v2.0 State=Disabled (2979:19769): langkah belum dapat diakses (tanpa lompat). */
  disabled?: boolean;
  /** Menimpa `symbol` Stepper untuk satu langkah. */
  symbol?: LippoStepSymbol;
  /** Ikon untuk symbol="icon" (default: user). Ukuran 12px diatur komponen. */
  icon?: ReactElement;
}

export interface LippoStepperProps extends Omit<StepperProps, 'activeStep' | 'children' | 'connector'> {
  activeStep: number;
  steps: LippoStepItem[] | string[];
  ariaLabel: string;
  trailType?: 'line' | 'dotted';
  /** Jenis simbol default (Figma: Step Symbol Type). */
  symbol?: LippoStepSymbol;
  /** Figma Spacing=True: trail 16px lebih panjang (80→96 horizontal, 50→66 vertical). */
  spacing?: boolean;
}

type LippoStepIconProps = StepIconProps & { symbol?: LippoStepSymbol; customIcon?: ReactElement; disabled?: boolean };

// v2.0 (Step Symbol 58:13282, guideline 2979:20475, dibaca 2026-11-24): default garis 2 Black/500, angka Primary/Black (Dark #525252 / #949494);
// Error: latar putih, garis 1 Coral, angka Mahogany; Disabled: latar Black/400, garis dan angka Black/500 (Dark #3C3837 / #525252).
const LippoStepIcon = ({ active, completed, error, icon, symbol = 'numbered', customIcon, disabled }: LippoStepIconProps) => {
  const number = String(icon).padStart(2, '0');
  const coral = 'var(--color-accent-coral-solid)';
  const accent = 'var(--color-mahogany-700)';
  const muted = 'var(--lippo-step-muted, var(--color-black-500))';
  const idleText = 'var(--lippo-step-text, var(--color-text-primary))';
  const highlighted = active || completed;
  const filled = !error && !disabled && (symbol === 'checked' || completed);
  const filledColor = active || completed ? 'var(--lippo-solid-mahogany, var(--color-mahogany-700))' : muted;

  let content: ReactNode;
  if (completed || symbol === 'checked') content = <IconCheck size={16} aria-hidden="true" />;
  else if (symbol === 'icon') content = cloneElement(customIcon || <IconUser weight="fill" />, { size: 12, 'aria-hidden': true });
  else if (symbol === 'bullet')
    content = (
      <Box
        component="span"
        sx={{ width: 11, height: 11, borderRadius: '50%', bgcolor: error ? coral : disabled ? muted : highlighted ? accent : idleText }}
      />
    );
  else content = number;

  const borderColor = error ? coral : disabled ? muted : filled ? filledColor : highlighted ? accent : muted;
  const bgcolor = disabled
    ? 'var(--lippo-step-disabled-bg, var(--color-black-400))'
    : filled
      ? filledColor
      : 'var(--lippo-step-bg, var(--color-background-primary))';
  const color = filled
    ? 'var(--lippo-on-solid, var(--color-primary-white))'
    : disabled
      ? muted
      : error
        ? symbol === 'numbered'
          ? accent
          : coral
        : active
          ? accent
          : idleText;

  return (
    <Box
      component="span"
      sx={{
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        width: 32,
        height: 32,
        boxSizing: 'border-box',
        border: error || disabled || (highlighted && !filled) ? 1 : 2,
        borderStyle: 'solid',
        borderColor,
        borderRadius: '50%',
        bgcolor,
        color,
        fontSize: 'var(--font-size-12)',
        fontWeight: 500,
        lineHeight: 'var(--font-line-height-16)',
        flexShrink: 0
      }}
    >
      {content}
    </Box>
  );
};

const LippoStepper = ({
  activeStep,
  steps,
  ariaLabel,
  trailType = 'line',
  symbol = 'numbered',
  spacing = false,
  orientation = 'horizontal',
  className,
  sx,
  ...props
}: LippoStepperProps) => {
  const normalizedSteps: LippoStepItem[] = steps.map((step) => (typeof step === 'string' ? { label: step } : step));
  const vertical = orientation === 'vertical';
  const perStep = spacing ? 112 : 96; // [DERIVED] menjaga label tetap terbaca di viewport sempit (+16 untuk Spacing)

  return (
    <Box sx={{ width: '100%', overflowX: 'auto' }}>
      <Stepper
        alternativeLabel={!vertical}
        orientation={orientation}
        activeStep={activeStep}
        aria-label={ariaLabel}
        component="ol"
        className={[spacing ? 'LippoStepper-spacing' : '', className].filter(Boolean).join(' ') || undefined}
        connector={<StepConnector />}
        sx={[
          {
            ...(!vertical && { minWidth: Math.max(350, normalizedSteps.length * perStep) }),
            '& .MuiStepConnector-line': { borderTopStyle: trailType === 'dotted' ? 'dotted' : 'solid', ...(vertical && { borderLeftStyle: trailType === 'dotted' ? 'dotted' : 'solid' }) }
          },
          ...(Array.isArray(sx) ? sx : [sx])
        ]}
        {...props}
      >
        {normalizedSteps.map((step, index) => (
          <Step
            component="li"
            key={index}
            completed={step.completed}
            disabled={step.disabled}
            aria-disabled={step.disabled || undefined}
            aria-current={index === activeStep ? 'step' : undefined}
          >
            <StepLabel
              error={step.error}
              optional={step.optional}
              StepIconComponent={LippoStepIcon}
              StepIconProps={{ symbol: step.symbol || symbol, customIcon: step.icon, disabled: step.disabled } as Partial<StepIconProps>}
            >
              {step.label}
            </StepLabel>
          </Step>
        ))}
      </Stepper>
    </Box>
  );
};

export default LippoStepper;
