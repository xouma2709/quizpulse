'use client';

import { useEffect } from 'react';
import { useProfileStore } from '@/lib/store/profile-store';

export function AppBootstrap() {
  const init = useProfileStore((s) => s.init);

  useEffect(() => {
    init();
    if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js').catch(() => undefined);
    }
  }, [init]);

  return null;
}
