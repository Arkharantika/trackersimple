import type { Metadata } from 'next';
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

export const metadata: Metadata = {
  title: 'ParadisaLand — Keuangan Keluarga',
  description: 'Aplikasi pencatatan dan perencanaan keuangan keluarga bersama ParadisaLand'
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
