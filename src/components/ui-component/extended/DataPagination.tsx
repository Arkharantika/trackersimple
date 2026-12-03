'use client';

// material-ui
import Box from '@mui/material/Box';
import MenuItem from '@mui/material/MenuItem';
import Pagination from '@mui/material/Pagination';
import PaginationItem from '@mui/material/PaginationItem';
import Select from '@mui/material/Select';
import Typography from '@mui/material/Typography';

// ==============================|| DATA PAGINATION (Figma: Pagination) ||============================== //
// Dua pola (guideline Pagination — jangan dicampur dalam satu pengalaman):
//  - variant="page" (default, "Pagination 2"): untuk area konten utama satu halaman. Letakkan DI LUAR kartu, di bawah konten.
//    Kiri: select jumlah baris (66x36, radius 6) + "Showing 1 to 10 of 66 entries". Kanan: tombol 40x40 outline (aktif Mahogany).
//  - variant="contained" ("Basic"): untuk daftar/tabel di dalam kartu atau modul kecil. Kecil (24px), bulat, tanpa pilihan baris.
// Jangan pakai "page" di dalam kartu kecil.

interface Props {
  total: number;
  page: number; // 1-based
  pageSize: number;
  onPageChange: (page: number) => void;
  onPageSizeChange?: (size: number) => void;
  pageSizeOptions?: number[];
  variant?: 'page' | 'contained';
}

const DataPagination = ({ total, page, pageSize, onPageChange, onPageSizeChange, pageSizeOptions = [10, 25, 50, 100], variant = 'contained' }: Props) => {
  const from = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const to = Math.min(page * pageSize, total);
  const pageCount = Math.max(1, Math.ceil(total / pageSize));

  // v2.0 (guideline 2913:151358, dibaca 2026-11-24): Pagination Bar satu-satunya pola; 'page' (outline 40×40) dipertahankan untuk kompatibilitas.
  if (variant === 'contained') {
    // Figma "Pagination bar" (2310:41006, 1110x30; diaudit ulang 2026-10-21): jumlah 12 Regular Black/800 di kiri, pil putih 237 radius 12
    // padding 4 gap 8: prev/next 24 radius 12 Black/300 (50% bila nonaktif), halaman aktif 22 lingkaran Black/300 teks 10 Medium,
    // halaman lain 30 lebar 10 Regular Black/900, angka dua digit ("01"). Dark: pil #272423, aktif #525252, lain #949494 (lippoland-dark.css).
    const pad = (n: number) => String(n).padStart(2, '0');
    return (
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: { xs: 'center', sm: 'space-between' }, flexWrap: 'wrap', gap: 2, py: '12px' }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          {/* Figma Pagination bar (1987:108520): pilih jumlah baris 46×24 di kiri bila onPageSizeChange diberikan */}
          {onPageSizeChange && (
            <Box
              component="select"
              aria-label="Jumlah baris per halaman"
              value={pageSize}
              onChange={(e: React.ChangeEvent<HTMLSelectElement>) => onPageSizeChange(Number(e.target.value))}
              sx={{ width: 46, height: 24, pl: 1, pr: 0, border: 'var(--lippo-pagination-select-border, 1px solid var(--color-black-500))', borderRadius: '6px', bgcolor: 'var(--lippo-pagination-select-bg, var(--color-background-primary))', fontSize: '0.75rem', fontWeight: 500, color: 'var(--lippo-pagination-select-text, var(--color-primary-black))' }}
            >
              {pageSizeOptions.map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </Box>
          )}
          <Typography sx={{ fontSize: '0.75rem', lineHeight: '1.4', color: 'var(--lippo-pagination-summary, var(--color-text-secondary))' }}>
            Showing {from}–{to} of {total}
          </Typography>
        </Box>
        <Pagination
          size="small"
          shape="circular"
          variant="text"
          count={pageCount}
          page={page}
          onChange={(_, p) => onPageChange(p)}
          renderItem={(item) => (
            <PaginationItem {...item} page={typeof item.page === 'number' ? pad(item.page) : item.page} />
          )}
          sx={{
            bgcolor: 'var(--lippo-pagination-bg, var(--color-background-primary))',
            borderRadius: '12px',
            p: '0 4px', // v2.0: pil tinggi 30, padding 0/4, gap 8
            minHeight: 30,
            display: 'flex',
            alignItems: 'center',
            '& .MuiPagination-ul': { gap: '8px', flexWrap: 'nowrap' },
            // Pagination bar (2310:41006): halaman lain 30 lebar, 10/12 Regular teks utama; ellipsis 20
            '& .MuiPaginationItem-root': {
              minWidth: 30,
              height: 28, // v2.0: tombol halaman 30×28 radius 4
              m: 0,
              px: 0,
              border: 'none',
              borderRadius: '4px',
              fontSize: '0.625rem',
              lineHeight: '12px',
              fontWeight: 400,
              color: 'var(--lippo-pagination-text, var(--color-text-primary))',
              bgcolor: 'transparent',
              '&:hover': { bgcolor: 'var(--color-black-300)' }
            },
            '& .MuiPaginationItem-ellipsis': { minWidth: 20, height: 30, lineHeight: '30px', fontSize: '0.75rem', fontWeight: 500, color: 'var(--color-text-secondary)' },
            // prev/next 24 radius 12, latar Black/300, ikon 12; nonaktif 50%
            '& .MuiPaginationItem-previousNext': { minWidth: 24, width: 24, borderRadius: '12px', height: 24, bgcolor: 'var(--lippo-pagination-nav, var(--color-black-300))', color: 'var(--color-text-primary)', '& svg': { fontSize: 12 }, '&.Mui-disabled': { opacity: 0.5, color: 'var(--color-text-primary)' } }, // v2.0: ikon #020617
            // halaman aktif: lingkaran 22 Black/300, 10 Medium (Figma: Mahogany/400 pada versi lama "Pagination round" sudah diganti)
            '& .MuiPaginationItem-root.Mui-selected': {
              minWidth: 22,
              width: 22,
              height: 22,
              borderRadius: '22px',
              bgcolor: 'var(--lippo-pagination-active, var(--color-black-300))',
              color: 'var(--color-text-primary)',
              fontWeight: 500,
              '&:hover': { bgcolor: 'var(--lippo-pagination-active, var(--color-black-300))' }
            }
          }}
        />
      </Box>
    );
  }

  return (
    <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 2, py: 1 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
        <Select
          size="small"
          value={pageSize}
          onChange={(e) => onPageSizeChange?.(Number(e.target.value))}
          sx={{
            minWidth: 66,
            height: 36,
            bgcolor: 'var(--color-background-primary)',
            borderRadius: '6px',
            fontSize: '0.875rem',
            fontWeight: 500,
            // Figma Pagination 2: border #D1D6DB, padding 12/8, caret 16
            '& .MuiOutlinedInput-notchedOutline': { borderColor: 'var(--color-black-500)' },
            '& .MuiSelect-select': { py: '8px', pl: '12px' },
            '& .MuiSelect-icon': { fontSize: 16 }
          }}
          inputProps={{ 'aria-label': 'Rows per page' }}
        >
          {pageSizeOptions.map((n) => (
            <MenuItem key={n} value={n}>
              {n}
            </MenuItem>
          ))}
        </Select>
        <Typography sx={{ fontSize: '0.875rem', lineHeight: '20px', color: 'var(--color-text-secondary)' }}>
          Showing {from} to {to} of {total} entries
        </Typography>
      </Box>
      {/* Figma: jarak prev/next ke grup halaman 20 (8 gap + 12), antarhalaman 8 */}
      <Pagination
        count={pageCount}
        page={page}
        onChange={(_, p) => onPageChange(p)}
        showFirstButton={false}
        showLastButton={false}
        sx={{ '& li:first-child .MuiPaginationItem-previousNext': { mr: '12px' }, '& li:last-child .MuiPaginationItem-previousNext': { ml: '12px' } }}
      />
    </Box>
  );
};

export default DataPagination;
