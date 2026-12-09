'use client';

import { useCallback, useEffect, useState } from 'react';

export interface BeforeInstallPromptEvent extends Event {
  readonly platforms: string[];
  readonly userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
  prompt(): Promise<void>;
}

declare global {
  interface Window {
    __quizpulseDeferredPrompt?: BeforeInstallPromptEvent | null;
  }
}

export type InstallPlatform = 'native' | 'ios' | 'manual' | 'installed';

export function usePwaInstall() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState(false);
  const [isIos, setIsIos] = useState(false);
  const [installing, setInstalling] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const standalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as Navigator & { standalone?: boolean }).standalone === true;
    setIsInstalled(standalone);

    const ua = window.navigator.userAgent;
    const iosDevice = /iPad|iPhone|iPod/.test(ua) || (ua.includes('Mac') && 'ontouchend' in document);
    setIsIos(iosDevice);

    if (window.__quizpulseDeferredPrompt) {
      setDeferredPrompt(window.__quizpulseDeferredPrompt);
    }

    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      const promptEv = e as BeforeInstallPromptEvent;
      window.__quizpulseDeferredPrompt = promptEv;
      setDeferredPrompt(promptEv);
    };

    const onAppInstalled = () => {
      window.__quizpulseDeferredPrompt = null;
      setDeferredPrompt(null);
      setIsInstalled(true);
    };

    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onAppInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onAppInstalled);
    };
  }, []);

  const platform: InstallPlatform = isInstalled
    ? 'installed'
    : deferredPrompt
    ? 'native'
    : isIos
    ? 'ios'
    : 'manual';

  const triggerInstall = useCallback(async (): Promise<'accepted' | 'dismissed' | 'guide'> => {
    if (!deferredPrompt) return 'guide';
    setInstalling(true);
    try {
      await deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      if (choice.outcome === 'accepted') {
        window.__quizpulseDeferredPrompt = null;
        setDeferredPrompt(null);
        setIsInstalled(true);
      }
      return choice.outcome;
    } finally {
      setInstalling(false);
    }
  }, [deferredPrompt]);

  return {
    platform,
    isInstalled,
    isIos,
    canPromptNatively: Boolean(deferredPrompt),
    installing,
    triggerInstall,
  };
}
