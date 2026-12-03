'use client';

import { CaretDown as IconCaretDown } from '@phosphor-icons/react';
import { ReactNode, useState } from 'react';

import Accordion from '@mui/material/Accordion';
import AccordionDetails from '@mui/material/AccordionDetails';
import AccordionSummary from '@mui/material/AccordionSummary';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import { SxProps, Theme } from '@mui/material/styles';


export interface LippoAccordionItem {
  id: string;
  label: ReactNode;
  content: ReactNode;
  disabled?: boolean;
}

// Figma Accordion 296:10663 (2713:64262): Stacked = satu kartu (radius 10, border 1px) berisi baris tanpa jarak; Single = tiap item kartu sendiri.
export type LippoAccordionType = 'stacked' | 'single';

export type LippoAccordionValue = string | string[] | false;

export interface LippoAccordionProps {
  id: string;
  items: LippoAccordionItem[];
  ariaLabel: string;
  multiple?: boolean;
  /** stacked (default): satu kartu dengan pemisah antarbaris; single: kartu terpisah (jarak 8 [DERIVED]) */
  type?: LippoAccordionType;
  expanded?: LippoAccordionValue;
  defaultExpanded?: LippoAccordionValue;
  onExpandedChange?: (value: LippoAccordionValue) => void;
  sx?: SxProps<Theme>;
}

const LippoAccordion = ({
  id,
  items,
  ariaLabel,
  multiple = false,
  type = 'stacked',
  expanded,
  defaultExpanded,
  onExpandedChange,
  sx
}: LippoAccordionProps) => {
  // v2.0 (guideline 2717:64881): Stacked membuka item pertama secara default, sisanya tertutup
  const firstId = type === 'stacked' ? items[0]?.id : undefined;
  const initialExpanded: LippoAccordionValue = firstId ? (multiple ? [firstId] : firstId) : multiple ? [] : false;
  const [internalExpanded, setInternalExpanded] = useState<LippoAccordionValue>(defaultExpanded ?? initialExpanded);
  const currentExpanded = expanded === undefined ? internalExpanded : expanded;

  const isExpanded = (itemId: string) =>
    multiple ? Array.isArray(currentExpanded) && currentExpanded.includes(itemId) : currentExpanded === itemId;

  const handleChange = (itemId: string, nextExpanded: boolean) => {
    let nextValue: LippoAccordionValue;

    if (multiple) {
      const currentItems = Array.isArray(currentExpanded) ? currentExpanded : [];
      nextValue = nextExpanded ? [...currentItems, itemId] : currentItems.filter((value) => value !== itemId);
    } else {
      nextValue = nextExpanded ? itemId : false;
    }

    if (expanded === undefined) setInternalExpanded(nextValue);
    onExpandedChange?.(nextValue);
  };

  return (
    <Box
      className="LippoAccordion-group"
      role="group"
      aria-label={ariaLabel}
      sx={[
        type === 'stacked'
          ? {
              // v2.0 (2713:64262): kartu tanpa garis, radius 10
              borderRadius: '10px',
              overflow: 'hidden',
              backgroundColor: 'var(--color-background-primary)',
              '& .MuiAccordion-root:last-of-type': { borderBottom: 'none' }
            }
          : {
              display: 'flex',
              flexDirection: 'column',
              gap: '8px',
              // v2.0 Single: tanpa garis, radius 10, bayangan 0 4 16 Mahogany 4%
              '& .MuiAccordion-root': { borderRadius: '10px', overflow: 'hidden', boxShadow: '0 4px 16px rgba(96, 38, 38, 0.04)' }
            },
        ...(Array.isArray(sx) ? sx : [sx])
      ]}
    >
      {items.map((item) => {
        const headerId = `${id}-${item.id}-header`;
        const panelId = `${id}-${item.id}-panel`;

        return (
          <Accordion
            key={item.id}
            className="LippoAccordion-root"
            disableGutters
            disabled={item.disabled}
            expanded={isExpanded(item.id)}
            onChange={(_, nextExpanded) => handleChange(item.id, nextExpanded)}
          >
            <AccordionSummary
              id={headerId}
              aria-controls={panelId}
              expandIcon={<IconCaretDown size={12} aria-hidden="true" />}
            >
              {typeof item.label === 'string' ? (
                <Typography component="span" variant="inherit" className="LippoAccordion-label">
                  {item.label}
                </Typography>
              ) : (
                item.label
              )}
            </AccordionSummary>
            <AccordionDetails>{item.content}</AccordionDetails>
          </Accordion>
        );
      })}
    </Box>
  );
};

export default LippoAccordion;
