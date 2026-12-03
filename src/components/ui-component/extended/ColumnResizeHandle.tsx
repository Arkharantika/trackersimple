'use client';

import Box from '@mui/material/Box';

import { ColumnResizeHandleProps, ResizableColumn } from 'hooks/useColumnResize';

// Pegangan resize kolom tabel [DERIVED] (pasangan useColumnResize): area 8 px di tepi kanan sel header, garis 1 px
// Black/400 saat diam, Mahogany/700 2 px saat hover, fokus, atau digeser. Sel header sudah position: relative (lippolandOverrides).
export function ColumnResizeHandle(props: ColumnResizeHandleProps) {
  return (
    <Box
      component="span"
      {...props}
      sx={{
        position: 'absolute',
        top: 0,
        bottom: 0,
        right: 0,
        width: 8,
        zIndex: 1,
        cursor: 'col-resize',
        touchAction: 'none',
        display: 'flex',
        justifyContent: 'flex-end',
        outline: 'none',
        '&::after': {
          content: '""',
          width: '1px',
          my: '10px',
          bgcolor: 'var(--color-black-400)',
          transition: 'background-color 120ms, width 120ms'
        },
        '&:hover::after, &:focus-visible::after, &[data-resizing="true"]::after': {
          width: '2px',
          my: 0,
          bgcolor: 'var(--color-mahogany-700)'
        }
      }}
    />
  );
}

/** <colgroup> untuk table-layout fixed; letakkan sebagai anak pertama <Table>. */
export function ResizableColGroup({ columns, widths }: { columns: ResizableColumn[]; widths: Record<string, number> }) {
  return (
    <colgroup>
      {columns.map((c) => (
        <col key={c.key} style={c.fill ? undefined : { width: widths[c.key] ?? c.width }} />
      ))}
    </colgroup>
  );
}

export default ColumnResizeHandle;
