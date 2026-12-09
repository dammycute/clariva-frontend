'use client';

import { useEffect, useState } from 'react';
import { Download, X } from 'lucide-react';

const DISMISSED = 'pwa-install-dismissed';

type InstallEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };

/** Registers the service worker (production only) and offers "Install app" once the browser allows it. */
export function Pwa() {
  const [event, setEvent] = useState<InstallEvent | null>(null);
  const [iosHint, setIosHint] = useState(false);

  useEffect(() => {
    if (process.env.NODE_ENV === 'production' && 'serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js').catch(() => { /* the site works without it */ });
    }
    const standalone = window.matchMedia('(display-mode: standalone)').matches
      || (navigator as Navigator & { standalone?: boolean }).standalone;
    let dismissed = false;
    try { dismissed = localStorage.getItem(DISMISSED) === '1'; } catch { /* optional */ }
    if (standalone || dismissed) return;

    const onPrompt = (e: Event) => { e.preventDefault(); setEvent(e as InstallEvent); };
    const onInstalled = () => setEvent(null);
    window.addEventListener('beforeinstallprompt', onPrompt);
    window.addEventListener('appinstalled', onInstalled);
    // Safari on iPhone and iPad has no install prompt; show the steps instead.
    const ua = navigator.userAgent;
    if (/iPad|iPhone|iPod/.test(ua) && /Safari/.test(ua) && !/CriOS|FxiOS/.test(ua)) setIosHint(true);
    return () => {
      window.removeEventListener('beforeinstallprompt', onPrompt);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  const close = () => {
    setEvent(null); setIosHint(false);
    try { localStorage.setItem(DISMISSED, '1'); } catch { /* optional */ }
  };
  const install = async () => {
    if (!event) return;
    await event.prompt();
    await event.userChoice.catch(() => null);
    setEvent(null);
  };

  if (!event && !iosHint) return null;
  return (
    <div role="region" aria-label="Install Clarriva" className="fixed inset-x-3 bottom-3 z-50 mx-auto max-w-md rounded-xl border border-line bg-surface p-4 shadow-lg flex items-start gap-3 print:hidden">
      <Download size={20} className="mt-0.5 shrink-0 text-brand" aria-hidden="true" />
      <div className="flex-1 text-sm">
        <p className="font-semibold text-ink">Install Clarriva</p>
        {event ? (
          <p className="text-muted mt-0.5">Open it from your home screen, like an app.</p>
        ) : (
          <p className="text-muted mt-0.5">Tap Share, then &ldquo;Add to Home Screen&rdquo;.</p>
        )}
        {event && (
          <button type="button" onClick={install} className="mt-3 h-9 px-4 rounded-full bg-ink text-page text-sm font-medium hover:opacity-85 cursor-pointer">
            Install app
          </button>
        )}
      </div>
      <button type="button" onClick={close} aria-label="Dismiss" className="p-1 -m-1 text-muted hover:text-ink cursor-pointer"><X size={18} aria-hidden="true" /></button>
    </div>
  );
}
