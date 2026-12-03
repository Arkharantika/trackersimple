'use client';

import { cloneElement, ReactElement, ReactNode, SyntheticEvent, useId } from 'react';

import Box from '@mui/material/Box';
import Tab from '@mui/material/Tab';
import Tabs from '@mui/material/Tabs';
import { SxProps, Theme } from '@mui/material/styles';

export type LippoTabValue = string | number;
export type LippoTabsLevel = 'page' | 'card';
export type LippoTabsSize = 'large' | 'small';

export interface LippoTabItem {
  value: LippoTabValue;
  label: ReactNode;
  disabled?: boolean;
  /** Ikon di depan label (Figma: ph 14px Large / 12px Small). Hiasan; label tetap menjadi nama tab. */
  icon?: ReactElement;
  /** Badge hitungan di belakang label (kotak 20px radius 4). Ikut membentuk nama aksesibel, mis. "Inbox 18". */
  count?: number | string;
}

export interface LippoTabsProps {
  items: LippoTabItem[];
  value: LippoTabValue;
  onChange: (value: LippoTabValue) => void;
  /** v2.0 (guideline 2986:22160): `page` = Underline (navigasi tingkat halaman), `card` = Pill (di dalam Card/Modal/Drawer/Toolbar). */
  level?: LippoTabsLevel;
  /** Hanya untuk Pill (`level="card"`). */
  size?: LippoTabsSize;
  ariaLabel: string;
  id?: string;
  sx?: SxProps<Theme>;
}

export interface LippoTabPanelProps {
  children: ReactNode;
  tabsId: string;
  value: LippoTabValue;
  activeValue: LippoTabValue;
  sx?: SxProps<Theme>;
}

const valueId = (value: LippoTabValue) => String(value).replace(/[^a-zA-Z0-9_-]/g, '-');

export function LippoTabPanel({ children, tabsId, value, activeValue, sx }: LippoTabPanelProps) {
  const selected = value === activeValue;
  const suffix = valueId(value);

  return (
    <Box
      role="tabpanel"
      hidden={!selected}
      id={`${tabsId}-panel-${suffix}`}
      aria-labelledby={`${tabsId}-tab-${suffix}`}
      tabIndex={selected ? 0 : undefined}
      sx={sx}
    >
      {selected && children}
    </Box>
  );
}

export default function LippoTabs({ items, value, onChange, level = 'page', size = 'large', ariaLabel, id, sx }: LippoTabsProps) {
  const generatedId = useId().replace(/:/g, '');
  const tabsId = id || `lippo-tabs-${generatedId}`;
  // v2.0: level halaman = Underline, level kontainer = Pill (Small hanya ada pada Pill)
  const style = level === 'page' ? 'underline' : 'pill';
  const effectiveSize = style === 'underline' ? 'large' : size;

  const handleChange = (_event: SyntheticEvent, nextValue: LippoTabValue) => onChange(nextValue);

  return (
    <Tabs
      id={tabsId}
      value={value}
      onChange={handleChange}
      variant={style === 'underline' ? 'scrollable' : 'fullWidth'}
      scrollButtons={false}
      allowScrollButtonsMobile={false}
      aria-label={ariaLabel}
      className={`LippoTabs-${style} LippoTabs-${effectiveSize}`}
      sx={[
        style === 'underline' && {
          '& .MuiTabs-flexContainer': {
            gap: { xs: '4px', sm: undefined },
            width: { xs: '100%', sm: 'auto' }
          },
          '& .MuiTab-root': {
            minWidth: { xs: 0, sm: 'auto' },
            flex: { xs: '1 1 auto', sm: '0 0 auto' },
            px: { xs: '8px', sm: '16px' },
            fontSize: { xs: '0.75rem', sm: undefined },
            '& .MuiTab-iconWrapper': {
              mr: { xs: '4px', sm: undefined }
            }
          }
        },
        ...(Array.isArray(sx) ? sx : [sx])
      ]}
    >
      {items.map((item) => {
        const suffix = valueId(item.value);
        return (
          <Tab
            key={item.value}
            value={item.value}
            label={
              item.count === undefined ? (
                item.label
              ) : (
                <span className="LippoTabs-label">
                  {item.label}
                  <span className="LippoTabs-count">{item.count}</span>
                </span>
              )
            }
            icon={item.icon ? cloneElement(item.icon, { 'aria-hidden': true }) : undefined}
            iconPosition={item.icon ? 'start' : undefined}
            disabled={item.disabled}
            id={`${tabsId}-tab-${suffix}`}
            aria-controls={`${tabsId}-panel-${suffix}`}
          />
        );
      })}
    </Tabs>
  );
}
