'use client';

import { ReactNode, useEffect, useRef, useState } from 'react';

import Box from '@mui/material/Box';
import { SxProps, Theme } from '@mui/material/styles';
import { visuallyHidden } from '@mui/utils';

// ==============================|| LIPPO SKELETON (Figma: Skeleton 296:7287 + Layout › Skeleton 2713:64140) ||============================== //
// Skeleton yang MENGIKUTI konten: bukan balok dummy yang sama untuk semua halaman. Selama `loading`, `children` tetap dirender apa adanya
// (komponen asli, grid, kolom, jumlah baris, tinggi kartu), lalu CSS (`styles/lippoland-skeleton.css`) mengubah isinya menjadi bidang abu:
// teks → bar, ikon/gambar/grafik → kotak, tombol/pill/avatar → blok; border, kartu, header tabel, dan kotak input tetap terlihat. Hasilnya
// tidak menggeser layout saat data tiba, apa pun tampilan kontennya.
//
// Cara pakai: render konten yang sama dengan data placeholder (mis. `skeletonRows(5, ...)` + `skeletonText(10)`) saat memuat, lalu data asli setelahnya.
// Kartu/permukaan berlatar warna (mis. KPI) diberi atribut `data-sk-surface` agar menjadi blok abu. Pembungkus HANYA untuk area konten; header, sidebar, breadcrumb, dan judul halaman tetap nyata (Figma Layout › Skeleton).
// Aksesibilitas: area dinonaktifkan (inert, aria-hidden), pengumuman "Memuat …" lewat role="status"; animasi pulse dimatikan bila reduced motion.

export interface LippoSkeletonProps {
  /** true selama data dimuat */
  loading: boolean;
  children: ReactNode;
  /** teks pengumuman untuk pembaca layar, mis. "Memuat daftar scan" */
  label?: string;
  sx?: SxProps<Theme>;
}

/** teks placeholder dengan lebar kira-kira `length` karakter; tidak pernah terlihat (disamarkan menjadi bar) */
export const skeletonText = (length = 12) => 'n'.repeat(Math.max(1, length));

/** daftar placeholder dengan jumlah baris yang sama dengan halaman asli (mis. page size tabel) */
export const skeletonRows = <T,>(count: number, make: (index: number) => T): T[] => Array.from({ length: count }, (_, index) => make(index));

/** pratinjau/QA: true bila URL memuat `?skeleton=1`. Aplikasi nyata memakai status memuat dari pengambilan data, bukan hook ini. */
export const useSkeletonPreview = () => {
  const [on, setOn] = useState(false);
  useEffect(() => {
    setOn(new URLSearchParams(window.location.search).has('skeleton'));
  }, []);
  return on;
};

const LippoSkeleton = ({ loading, children, label = 'Memuat konten', sx }: LippoSkeletonProps) => {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const root = ref.current;
    if (!loading || !root) return undefined;

    // tandai elemen yang langsung memuat teks agar bisa dijadikan bar; diulang saat isi berubah
    const mark = () => {
      const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
      let node = walker.nextNode();
      while (node) {
        const parent = node.parentElement;
        if (parent && node.nodeValue && node.nodeValue.trim() && !parent.hasAttribute('data-sk-text')) parent.setAttribute('data-sk-text', '');
        node = walker.nextNode();
      }
    };
    mark();
    root.setAttribute('inert', '');
    const observer = new MutationObserver(mark);
    observer.observe(root, { childList: true, subtree: true, characterData: true });

    return () => {
      observer.disconnect();
      root.removeAttribute('inert');
      root.querySelectorAll('[data-sk-text]').forEach((el) => el.removeAttribute('data-sk-text'));
    };
  }, [loading]);

  // pembungkus luar = satu kotak layout (mis. anak Stack dengan spacing); isi dibungkus display:contents agar bisa di-inert dan disembunyikan dari pembaca layar
  return (
    <Box data-lippo-skeleton={loading ? 'true' : undefined} aria-busy={loading} aria-live="polite" sx={sx}>
      {loading && (
        <Box component="span" role="status" sx={visuallyHidden}>
          {label}
        </Box>
      )}
      <Box ref={ref} aria-hidden={loading || undefined} sx={{ display: 'contents' }}>
        {children}
      </Box>
    </Box>
  );
};

export default LippoSkeleton;
