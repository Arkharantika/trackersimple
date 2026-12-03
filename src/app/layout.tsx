import type { Metadata, Viewport } from 'next';
import React from 'react';

import './globals.css';
import { inter } from 'config';
import 'styles/lippoland-tokens.css';
import 'styles/lippoland-dark.css';
import 'styles/lippoland-typography-overrides.css';
import 'styles/lippoland-scrollbar.css';
import 'styles/lippoland-skeleton.css';

// PROJECT IMPORTS
import ProviderWrapper from 'store/ProviderWrapper';

export const viewport: Viewport = {
  themeColor: '#602626',
  width: 'device-width',
  initialScale: 1
};

export const metadata: Metadata = {
  title: 'ParadisaLand — Keuangan Keluarga',
  description: 'Aplikasi pencatatan dan perencanaan keuangan keluarga bersama ParadisaLand',
  robots: {
    index: false,
    follow: false
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: 'default',
    title: 'ParadisaLand'
  },
  icons: {
    icon: [
      { url: '/icon.svg', type: 'image/svg+xml' },
      { url: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' }
    ],
    apple: [{ url: '/icons/apple-touch-icon.png', sizes: '180x180', type: 'image/png' }]
  }
};

// ==============================|| ROOT LAYOUT ||============================== //

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="id"
      style={
        {
          '--font-family-inter': inter.style.fontFamily
        } as React.CSSProperties
      }
    >
      <body>
        <ProviderWrapper>{children}</ProviderWrapper>
      </body>
    </html>
  );
}
