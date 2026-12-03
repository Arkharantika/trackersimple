'use client';

import React, { useEffect } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import MainLayout from 'layout/MainLayout';
import Loader from 'ui-component/Loader';
import { useTracker } from 'contexts/TrackerContext';

// ==============================|| DASHBOARD LAYOUT + PIN AUTH GUARD ||============================== //

export default function Layout({ children }: { children: React.ReactNode }) {
  const { currentUser, authChecked } = useTracker();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (authChecked && !currentUser) {
      const nextParam = pathname && pathname !== '/' ? `?next=${encodeURIComponent(pathname)}` : '';
      router.replace(`/login${nextParam}`);
    }
  }, [authChecked, currentUser, pathname, router]);

  if (!authChecked || !currentUser) {
    return <Loader />;
  }

  return <MainLayout>{children}</MainLayout>;
}
