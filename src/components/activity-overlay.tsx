'use client';

import { useEffect, useState, useSyncExternalStore } from 'react';
import { activity, titleFor } from '@/lib/activity';

/** How long a save may take before the screen is covered. Quick saves stay quiet. */
const SHOW_AFTER_MS = 500;
const SLOW_AFTER_MS = 4000;
const LONG_AFTER_MS = 15000;

/** True once "on" has been true for "ms". Goes back to false as soon as "on" does. */
function useAfter(on: boolean, ms: number) {
  const [late, setLate] = useState(false);
  useEffect(() => {
    if (!on) { setLate(false); return; }
    const t = setTimeout(() => setLate(true), ms);
    return () => clearTimeout(t);
  }, [on, ms]);
  return on && late;
}

/**
 * One box for every save and every long job, so nobody wonders whether the click worked.
 * It covers the page after a short wait (so a double click cannot send the job twice). Reading a page is not covered:
 * a small note appears only when a page is slow to load. A page that shows its own box (BusyNotice) is left alone.
 */
export function ActivityOverlay() {
  useSyncExternalStore(activity.subscribe, activity.snapshot, activity.snapshot);
  const { writes, reads, covered, path } = activity.state();
  const working = writes > 0 && covered === 0;
  const show = useAfter(working, SHOW_AFTER_MS);
  const long = useAfter(working, LONG_AFTER_MS);
  const slowRead = useAfter(reads > 0 && !working, SLOW_AFTER_MS);

  if (show) {
    return (
      <div className="fixed inset-0 bg-black/40 z-[60] flex items-center justify-center p-4" role="status" aria-live="polite">
        <div className="bg-surface rounded w-[380px] max-w-[95vw] p-6 text-center">
          <div className="mx-auto mb-3 h-8 w-8 rounded-full border-4 border-line border-t-brand animate-spin" aria-hidden="true" />
          <p className="text-base font-semibold text-ink">{titleFor(path)}…</p>
          <p className="text-sm text-muted mt-1">
            {long ? 'Still working. Big jobs take longer. Please keep this page open.' : 'One moment. Please do not close this page.'}
          </p>
        </div>
      </div>
    );
  }
  if (slowRead) {
    return (
      <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-[60] bg-surface border border-line rounded px-4 py-2 text-sm text-ink shadow flex items-center gap-2" role="status" aria-live="polite">
        <span className="h-4 w-4 rounded-full border-2 border-line border-t-brand animate-spin" aria-hidden="true" />
        Still loading…
      </div>
    );
  }
  return null;
}
