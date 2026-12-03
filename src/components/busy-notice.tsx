'use client';

import { useEffect } from 'react';
import { activity } from '@/lib/activity';

/** A box over the page while something slow runs, so the person knows it is working and does not click twice. */
export function BusyNotice({ show, title, children }: { show: boolean; title: string; children?: React.ReactNode }) {
  useEffect(() => (show ? activity.cover() : undefined), [show]);   // the shared box steps aside
  if (!show) return null;
  return (
    <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4" role="status" aria-live="polite">
      <div className="bg-surface rounded w-[380px] max-w-[95vw] p-6 text-center">
        <div className="mx-auto mb-3 h-8 w-8 rounded-full border-4 border-line border-t-brand animate-spin" aria-hidden="true" />
        <p className="text-base font-semibold text-ink">{title}</p>
        <p className="text-sm text-muted mt-1">{children ?? 'This can take a minute. Please keep this page open.'}</p>
      </div>
    </div>
  );
}
