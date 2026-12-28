'use client';

import { Download, Share, Smartphone, X } from 'lucide-react';
import { useEffect, useState } from 'react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

const DISMISS_KEY = 'gatebuddy_install_dismissed_v1';

export function usePwaInstall() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isIos, setIsIos] = useState(false);
  const [isStandalone, setIsStandalone] = useState(true);
  const [iosGuideOpen, setIosGuideOpen] = useState(false);

  useEffect(() => {
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js').catch(() => {});
    }

    const ua = navigator.userAgent.toLowerCase();
    const iosDevice = /iphone|ipad|ipod/.test(ua);
    const standalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      (navigator as Navigator & { standalone?: boolean }).standalone === true;

    const t = setTimeout(() => {
      setIsIos(iosDevice);
      setIsStandalone(standalone);
    }, 0);

    const handleBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    const handleAppInstalled = () => {
      setDeferredPrompt(null);
      setIsStandalone(true);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstall);
    window.addEventListener('appinstalled', handleAppInstalled);

    return () => {
      clearTimeout(t);
      window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, []);

  const triggerInstall = async () => {
    if (deferredPrompt) {
      await deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      if (choice.outcome === 'accepted') {
        setDeferredPrompt(null);
      }
      return;
    }
    setIosGuideOpen(true);
  };

  return {
    canPromptNative: Boolean(deferredPrompt),
    isIos,
    isStandalone,
    iosGuideOpen,
    setIosGuideOpen,
    triggerInstall,
  };
}

export function InstallAppModal({
  open,
  isIos,
  onClose,
}: {
  open: boolean;
  isIos: boolean;
  onClose: () => void;
}) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/50 flex items-end sm:items-center justify-center p-4">
      <div className="w-full max-w-md rounded-2xl bg-white dark:bg-[#15171C] border border-stone-200 dark:border-zinc-800 p-5 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="font-bold text-base flex items-center gap-2">
            <Smartphone className="w-4 h-4 text-orange-500" />
            {isIos ? 'Install on iPhone' : 'Install GateBuddy App'}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg text-stone-400 hover:text-stone-600">
            <X className="w-4 h-4" />
          </button>
        </div>

        {isIos ? (
          <ol className="text-xs text-stone-600 dark:text-zinc-300 space-y-2.5 leading-relaxed">
            <li className="flex items-start gap-2">
              <span className="font-mono font-bold text-orange-600">1.</span>
              <span>
                Open this site in <strong>Safari</strong> on your iPhone, then tap the{' '}
                <strong className="inline-flex items-center gap-1">
                  Share <Share className="w-3.5 h-3.5 inline" />
                </strong>{' '}
                button at the bottom of the screen.
              </span>
            </li>
            <li className="flex items-start gap-2">
              <span className="font-mono font-bold text-orange-600">2.</span>
              <span>
                Scroll down and tap <strong>“Add to Home Screen”</strong>, then tap{' '}
                <strong>Add</strong>.
              </span>
            </li>
          </ol>
        ) : (
          <ol className="text-xs text-stone-600 dark:text-zinc-300 space-y-2.5 leading-relaxed">
            <li className="flex items-start gap-2">
              <span className="font-mono font-bold text-orange-600">1.</span>
              <span>
                Open this site in <strong>Chrome</strong> on Android.
              </span>
            </li>
            <li className="flex items-start gap-2">
              <span className="font-mono font-bold text-orange-600">2.</span>
              <span>
                Tap the <strong>⋮ Menu</strong> (top right) and select{' '}
                <strong>“Install app”</strong> or <strong>“Add to Home screen”</strong>.
              </span>
            </li>
          </ol>
        )}

        <button
          type="button"
          onClick={onClose}
          className="w-full rounded-xl bg-stone-900 dark:bg-stone-100 text-stone-50 dark:text-stone-900 py-3 text-xs font-bold">
          Got it
        </button>
      </div>
    </div>
  );
}

export function InstallAppBanner() {
  const { canPromptNative, isIos, isStandalone, iosGuideOpen, setIosGuideOpen, triggerInstall } =
    usePwaInstall();
  const [dismissed, setDismissed] = useState(true);

  useEffect(() => {
    const t = setTimeout(() => {
      setDismissed(localStorage.getItem(DISMISS_KEY) === '1');
    }, 0);
    return () => clearTimeout(t);
  }, []);

  if (isStandalone || dismissed) {
    return (
      <InstallAppModal
        open={iosGuideOpen}
        isIos={isIos}
        onClose={() => setIosGuideOpen(false)}
      />
    );
  }

  if (!canPromptNative && !isIos) {
    return null;
  }

  return (
    <>
      <div className="mb-3 rounded-2xl bg-white dark:bg-[#15171C] border border-stone-200 dark:border-zinc-800 px-3.5 py-2.5 flex items-center justify-between gap-2">
        <div className="min-w-0">
          <p className="text-xs font-bold truncate">Install GateBuddy App</p>
          <p className="text-[11px] text-stone-500 dark:text-zinc-400 truncate">
            {canPromptNative ? '1-tap install on your phone' : 'Add to iPhone Home Screen'}
          </p>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => void triggerInstall()}
            className="inline-flex items-center gap-1 rounded-lg bg-orange-600 text-white px-2.5 py-1.5 text-[11px] font-bold">
            <Download className="w-3.5 h-3.5" /> Install
          </button>
          <button
            type="button"
            aria-label="Dismiss install banner"
            onClick={() => {
              localStorage.setItem(DISMISS_KEY, '1');
              setDismissed(true);
            }}
            className="p-1 text-stone-400 hover:text-stone-600">
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      <InstallAppModal
        open={iosGuideOpen}
        isIos={isIos}
        onClose={() => setIosGuideOpen(false)}
      />
    </>
  );
}
