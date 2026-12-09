import type { Metadata } from 'next';
import { Logo } from '@/components/logo';
import { RetryButton } from './retry-button';

export const metadata: Metadata = { title: 'You are offline', robots: { index: false } };

/** Shown by the service worker when a page cannot be reached. It holds no private data. */
export default function OfflinePage() {
  return (
    <main className="min-h-dvh grid place-items-center px-6 text-center bg-page">
      <div className="max-w-sm">
        <Logo className="h-9 w-auto mx-auto" />
        <h1 className="mt-8 text-2xl font-semibold text-ink tracking-tight">You are offline</h1>
        <p className="mt-2 text-sm text-muted text-pretty">
          Clarriva needs the internet to load this page. Check your connection and try again. An exam you already started keeps your answers on this device.
        </p>
        <RetryButton />
      </div>
    </main>
  );
}
