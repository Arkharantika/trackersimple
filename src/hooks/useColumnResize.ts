import { KeyboardEvent, MouseEvent, PointerEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react';

// ==============================|| useColumnResize: lebar kolom tabel bisa diubah ||============================== //
// Pola [DERIVED] (Figma Table v2.0 2751:7783 tidak mengatur resize; dicatat di docs/status-and-open-decisions.md).
// - Tabel memakai table-layout fixed + <colgroup> (ResizableColGroup) agar lebar dipatuhi; total lebih lebar dari kontainer = scroll horizontal.
// - Pegangan di tepi kanan header (ColumnResizeHandle): geser dengan pointer, atau fokus lalu ←/→ (±8, Shift ±32), Home = minimum,
//   Enter/double click = kembali ke lebar awal. Klik pegangan tidak memicu sort.
// - Lebar disimpan per tabel di localStorage (`lippo-col-widths:<id>`); bila storage kosong/diblokir, lebar awal dipakai.
// Pakai: lihat src/views/examples/tables/tbl-lippoland.tsx dan docs/page-patterns.md § Halaman daftar butir 8.

export interface ResizableColumn {
  key: string;
  /** Lebar awal (px). */
  width: number;
  /** Lebar minimum (px), bawaan 64. */
  minWidth?: number;
  /** Bawaan true; set false untuk kolom checkbox/aksi. */
  resizable?: boolean;
  /** Nama kolom untuk label aksesibel pegangan. */
  label?: string;
  /** Kolom pengisi: menyerap sisa lebar bila tabel lebih sempit dari kontainer (mis. kolom aksi terakhir), agar kolom lain tetap tepat. */
  fill?: boolean;
}

const MIN = 64;
const MAX = 1200;
const STEP = 8;
const BIG_STEP = 32;

const storageKey = (id: string) => `lippo-col-widths:${id}`;

const readStored = (id: string): Record<string, number> => {
  try {
    const raw = window.localStorage.getItem(storageKey(id));
    const parsed = raw ? JSON.parse(raw) : null;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
};

const writeStored = (id: string, widths: Record<string, number>) => {
  try {
    window.localStorage.setItem(storageKey(id), JSON.stringify(widths));
  } catch {
    // storage tidak tersedia: lebar tetap berlaku sampai halaman ditutup
  }
};

export interface ColumnResizeHandleProps {
  role: 'separator';
  'aria-orientation': 'vertical';
  'aria-label': string;
  'aria-valuenow': number;
  'aria-valuemin': number;
  'aria-valuemax': number;
  tabIndex: number;
  'data-resizing'?: boolean;
  onPointerDown: (e: PointerEvent<HTMLElement>) => void;
  onPointerMove: (e: PointerEvent<HTMLElement>) => void;
  onPointerUp: (e: PointerEvent<HTMLElement>) => void;
  onClick: (e: MouseEvent<HTMLElement>) => void;
  onDoubleClick: (e: MouseEvent<HTMLElement>) => void;
  onKeyDown: (e: KeyboardEvent<HTMLElement>) => void;
}

export default function useColumnResize({ id, columns }: { id: string; columns: ResizableColumn[] }) {
  const defaults = useMemo(() => Object.fromEntries(columns.map((c) => [c.key, c.width])), [columns]);
  const [widths, setWidths] = useState<Record<string, number>>(defaults);
  const [resizing, setResizing] = useState<string | null>(null);
  const drag = useRef<{ key: string; startX: number; startWidth: number } | null>(null);

  // baca lebar tersimpan setelah mount (hindari beda render server/klien); kolom baru memakai default
  useEffect(() => {
    const stored = readStored(id);
    setWidths({ ...defaults, ...Object.fromEntries(Object.entries(stored).filter(([k, v]) => k in defaults && typeof v === 'number')) });
  }, [id, defaults]);

  const minOf = useCallback((key: string) => columns.find((c) => c.key === key)?.minWidth ?? MIN, [columns]);

  const setWidth = useCallback(
    (key: string, next: number, persist = true) => {
      setWidths((prev) => {
        const value = Math.round(Math.min(MAX, Math.max(minOf(key), next)));
        const updated = prev[key] === value ? prev : { ...prev, [key]: value };
        // simpan di akhir geser / tiap langkah keyboard, walau nilai sama dengan saat menggeser
        if (persist) writeStored(id, updated);
        return updated;
      });
    },
    [id, minOf]
  );

  const reset = useCallback(
    (key?: string) => {
      setWidths((prev) => {
        const updated = key ? { ...prev, [key]: defaults[key] } : { ...defaults };
        writeStored(id, updated);
        return updated;
      });
    },
    [defaults, id]
  );

  const total = columns.reduce((sum, c) => sum + (widths[c.key] ?? c.width), 0);

  const handleProps = useCallback(
    (key: string): ColumnResizeHandleProps => {
      const col = columns.find((c) => c.key === key);
      const now = widths[key] ?? col?.width ?? MIN;
      return {
        role: 'separator',
        'aria-orientation': 'vertical',
        'aria-label': `Ubah lebar kolom ${col?.label ?? key}`,
        'aria-valuenow': now,
        'aria-valuemin': minOf(key),
        'aria-valuemax': MAX,
        tabIndex: 0,
        'data-resizing': resizing === key || undefined,
        onPointerDown: (e) => {
          if (e.button !== 0) return;
          e.preventDefault();
          e.stopPropagation();
          e.currentTarget.setPointerCapture(e.pointerId);
          drag.current = { key, startX: e.clientX, startWidth: now };
          setResizing(key);
        },
        onPointerMove: (e) => {
          const d = drag.current;
          if (!d || d.key !== key) return;
          setWidth(key, d.startWidth + (e.clientX - d.startX), false);
        },
        onPointerUp: (e) => {
          const d = drag.current;
          if (!d || d.key !== key) return;
          e.currentTarget.releasePointerCapture(e.pointerId);
          drag.current = null;
          setResizing(null);
          setWidth(key, d.startWidth + (e.clientX - d.startX));
        },
        // jangan memicu sort/klik header
        onClick: (e) => e.stopPropagation(),
        onDoubleClick: (e) => {
          e.stopPropagation();
          reset(key);
        },
        onKeyDown: (e) => {
          const step = e.shiftKey ? BIG_STEP : STEP;
          if (e.key === 'ArrowRight') setWidth(key, now + step);
          else if (e.key === 'ArrowLeft') setWidth(key, now - step);
          else if (e.key === 'Home') setWidth(key, minOf(key));
          else if (e.key === 'Enter') reset(key);
          else return;
          e.preventDefault();
          e.stopPropagation();
        }
      };
    },
    [columns, widths, minOf, resizing, setWidth, reset]
  );

  return {
    widths,
    /** Lebar total kolom; dipakai sebagai lebar tabel (minimal 100% kontainer). */
    totalWidth: total,
    // header satu baris; teks yang tidak muat dipotong elipsis (sel data tetap membungkus)
    tableSx: { tableLayout: 'fixed' as const, width: total, minWidth: '100%', '& .MuiTableCell-head': { overflow: 'hidden', textOverflow: 'ellipsis' } },
    columns,
    handleProps,
    reset,
    resizing
  };
}
