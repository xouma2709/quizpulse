'use client';

import { useEffect } from 'react';
import { useProfileStore } from '@/lib/store/profile-store';
import type { BeforeInstallPromptEvent } from '@/lib/use-pwa-install';

export function AppBootstrap() {
  const init = useProfileStore((s) => s.init);

  useEffect(() => {
    init();
    if (typeof window !== 'undefined') {
      if ('serviceWorker' in navigator) {
        navigator.serviceWorker.register('/sw.js').catch(() => undefined);
      }
      const onPrompt = (e: Event) => {
        e.preventDefault();
        window.__quizpulseDeferredPrompt = e as BeforeInstallPromptEvent;
      };
      window.addEventListener('beforeinstallprompt', onPrompt);
      return () => window.removeEventListener('beforeinstallprompt', onPrompt);
    }
  }, [init]);

  return null;
}
