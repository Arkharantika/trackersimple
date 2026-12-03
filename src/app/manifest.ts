import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'ParadisaLand — Keuangan Keluarga',
    short_name: 'ParadisaLand',
    description: 'Aplikasi pencatatan, analitik, dan perencanaan keuangan keluarga bersama ParadisaLand',
    start_url: '/',
    display: 'standalone',
    background_color: '#F9FAFB',
    theme_color: '#602626',
    orientation: 'portrait-primary',
    icons: [
      {
        src: '/icons/icon-192.png',
        sizes: '192x192',
        type: 'image/png',
        purpose: 'any'
      },
      {
        src: '/icons/icon-512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'maskable'
      }
    ]
  };
}
