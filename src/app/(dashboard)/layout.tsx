import React from 'react';
import MainLayout from 'layout/MainLayout';

// ==============================|| DASHBOARD LAYOUT ||============================== //
// Tanpa AuthGuard — seluruh anggota keluarga (Suami, Istri, Anak) dapat langsung mengakses bersama.

export default function Layout({ children }: { children: React.ReactNode }) {
  return <MainLayout>{children}</MainLayout>;
}
