import { useEffect, useState, useCallback } from 'react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

let globalDeferredPrompt: BeforeInstallPromptEvent | null = null;
const listeners = new Set<() => void>();

if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    globalDeferredPrompt = e as BeforeInstallPromptEvent;
    listeners.forEach((fn) => fn());
  });
}

function checkIsStandalone(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    (window.navigator as any).standalone === true
  );
}

export function usePwaInstall() {
  const [isInstalled, setIsInstalled] = useState<boolean>(checkIsStandalone);
  const [canNativePrompt, setCanNativePrompt] = useState<boolean>(Boolean(globalDeferredPrompt));
  const [guideOpen, setGuideOpen] = useState(false);

  const isIos =
    typeof navigator !== 'undefined' && /iphone|ipad|ipod/i.test(navigator.userAgent);

  useEffect(() => {
    const sync = () => setCanNativePrompt(Boolean(globalDeferredPrompt));
    listeners.add(sync);

    const onInstalled = () => {
      globalDeferredPrompt = null;
      setCanNativePrompt(false);
      setIsInstalled(true);
    };
    window.addEventListener('appinstalled', onInstalled);

    const mq = window.matchMedia('(display-mode: standalone)');
    const onMqChange = (e: MediaQueryListEvent) => {
      if (e.matches) setIsInstalled(true);
    };
    mq.addEventListener?.('change', onMqChange);

    return () => {
      listeners.delete(sync);
      window.removeEventListener('appinstalled', onInstalled);
      mq.removeEventListener?.('change', onMqChange);
    };
  }, []);

  const triggerInstall = useCallback(async () => {
    if (globalDeferredPrompt) {
      await globalDeferredPrompt.prompt();
      const choice = await globalDeferredPrompt.userChoice;
      if (choice.outcome === 'accepted') {
        globalDeferredPrompt = null;
        setCanNativePrompt(false);
        setIsInstalled(true);
      }
      return;
    }
    setGuideOpen(true);
  }, []);

  return {
    isInstalled,
    canNativePrompt,
    isIos,
    guideOpen,
    setGuideOpen,
    triggerInstall,
  };
}
