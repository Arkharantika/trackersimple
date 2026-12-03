'use client';

import { Tray as IconTray } from '@phosphor-icons/react';
import { ReactNode, useEffect, useRef } from 'react';

// material-ui
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';

// assets


// ==============================|| EMPTY STATE (Figma: Empty State) ||============================== //
// Ilustrasi + judul (20 Medium) + deskripsi satu kalimat (14, abu) + aksi opsional. Ganti hanya area konten yang kosong, bukan chrome halaman.
// Ilustrasi resmi Figma (250x200, 12 buah, node 241:19079–19090) diekspor apa adanya ke `public/assets/images/empty-state/`.
// Pilih lewat `variant` sesuai konteks halaman (lihat katalog Figma 984:16120); `illustration` (ReactNode) menimpa `variant`.
// Tanpa keduanya dipakai placeholder netral. Sejak guideline v2.0 (3028:99885 / 3028:100150, dibaca 2026-11-24) tiap ilustrasi punya
// Theme=Light|Dark (set 3024:97661); versi Dark ada di `empty-state/dark/` dan dipilih otomatis lewat html[data-theme="dark"].
// Pilih ilustrasi sesuai MAKNA (bukan bebas): NoDocuments hanya berkas/dokumen, NoConnection wajib aksi "Coba Lagi", NoSearchResult "Reset Filter",
// Done "Lanjut ke Beranda", NoCreditCard "Tambah Rekening". Wajib ada CTA (tanpa jalan buntu). Judul memakai heading (h2 halaman, h3 di kartu).

export type EmptyStateVariant =
  | 'empty-inbox' // inbox atau notifikasi
  | 'no-search-result' // pencarian atau tampilan terfilter
  | 'no-tasks' // tugas atau pekerjaan selesai
  | 'no-connection' // offline atau jaringan
  | 'no-gps' // lokasi atau izin
  | 'error' // gagal atau konten tidak tersedia
  | 'no-items-cart' // keranjang atau koleksi tersimpan
  | 'no-images' // galeri atau pustaka media
  | 'done' // selesai atau status positif
  | 'no-messages' // chat atau percakapan
  | 'no-credit-card' // metode pembayaran atau tagihan
  | 'no-documents'; // berkas atau pustaka dokumen

interface Props {
  title: string;
  description?: string;
  /** Ilustrasi resmi Figma per konteks. */
  variant?: EmptyStateVariant;
  /** Menimpa `variant` (mis. ikon sendiri). */
  illustration?: ReactNode;
  action?: ReactNode;
  /** h2 untuk empty state satu halaman (default), h3 di dalam kartu/widget */
  headingLevel?: 'h2' | 'h3';
  /** lebar ilustrasi; guideline: tingkat halaman 120–170 px, default 250 (ukuran master) */
  illustrationWidth?: number;
  /** fokuskan wadah saat empty state muncul dinamis (mis. setelah filter) agar pembaca layar mengumumkannya */
  focusOnMount?: boolean;
}

const Placeholder = () => (
  <Box
    sx={{
      width: 250,
      height: 200,
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      maxWidth: '100%'
    }}
  >
    <Box sx={{ width: 120, height: 120, borderRadius: '50%', bgcolor: 'var(--color-background-secondary)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--lippo-icon-muted, #6C7583)' }}>
      <IconTray size={56} />
    </Box>
  </Box>
);

const imgSx = { display: 'block', maxWidth: '100%', height: 'auto' };

const EmptyState = ({ title, description, variant, illustration, action, headingLevel = 'h2', illustrationWidth = 250, focusOnMount = false }: Props) => {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (focusOnMount) ref.current?.focus();
  }, [focusOnMount]);
  const height = Math.round((illustrationWidth * 200) / 250);

  return (
    <Box ref={ref} tabIndex={focusOnMount ? -1 : undefined} sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center', gap: '10px', px: 3, py: 6, outline: 'none' }}>
      <Box aria-hidden="true" sx={{ display: 'contents' }}>
        {illustration ??
          (variant ? (
            <>
              <Box component="img" src={`/assets/images/empty-state/${variant}.svg`} alt="" width={illustrationWidth} height={height} sx={{ ...imgSx, 'html[data-theme="dark"] &': { display: 'none' } }} />
              <Box component="img" src={`/assets/images/empty-state/dark/${variant}.svg`} alt="" width={illustrationWidth} height={height} sx={{ ...imgSx, display: 'none', 'html[data-theme="dark"] &': { display: 'block' } }} />
            </>
          ) : (
            <Placeholder />
          ))}
      </Box>
      <Typography component={headingLevel} sx={{ fontSize: '1.25rem', lineHeight: '27px', fontWeight: 500, color: 'var(--color-text-primary)' }}>
        {title}
      </Typography>
      {description && <Typography sx={{ fontSize: '0.875rem', lineHeight: '21px', color: 'var(--color-text-secondary)', maxWidth: 420 }}>{description}</Typography>}
      {action && <Box sx={{ pt: 1 }}>{action}</Box>}
    </Box>
  );
};

export default EmptyState;
