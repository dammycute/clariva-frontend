'use client';

import Link from 'next/link';
import { CENTRE_GUIDE, SETUP_GUIDE, stepStates } from '@/lib/setup-guide';
import type { StepStatus } from '@/lib/use-setup-status';
import { LoadError } from '@/components/load-error';

/**
 * "What do I do next?" for the school admin: the first step still to do, in the order that works,
 * with one button. It reads the school's real records, so a tick can never be wrong.
 */
export function SetupNext({ status, failed, unpaid, onRetry, onShowAll, centre = false }: {
  centre?: boolean;
  status: Record<number, StepStatus> | null; failed: boolean; unpaid: boolean;
  onRetry: () => void; onShowAll: () => void;
}) {
  if (failed) return <LoadError what="your setup progress" onRetry={onRetry} />;
  if (!status) return null;
  const steps = centre ? CENTRE_GUIDE : SETUP_GUIDE;
  const done = new Set(Object.entries(status).filter(([, v]) => v.done).map(([k]) => Number(k)));
  const doneHere = steps.filter(step => done.has(step.id)).length;
  if (doneHere === steps.length) return null;
  const states = stepStates(unpaid, done, steps);
  const next = steps.find(s => states[s.id].state === 'do-first');
  return (
    <section aria-labelledby="setup-next" className="mb-6 rounded border border-line bg-surface p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-semibold text-muted">{centre ? 'Setting up your centre' : 'Setting up your school'} · {doneHere} of {steps.length} done</p>
          {next ? (
            <>
              <h2 id="setup-next" className="text-base font-semibold text-ink mt-1">Next: {next.title}</h2>
              <p className="text-[13px] text-muted mt-0.5">{next.why}</p>
              {status[next.id]?.detail && <p className="text-[13px] text-ink mt-0.5">Now: {status[next.id].detail}</p>}
            </>
          ) : (
            <h2 id="setup-next" className="text-base font-semibold text-ink mt-1">
              {unpaid ? 'Pay to open the rest of the setup.' : 'The steps that are left are waiting for something else.'}
            </h2>
          )}
        </div>
        <div className="flex items-center gap-3 shrink-0">
          <button type="button" onClick={onShowAll} className="text-sm text-brand underline">See all steps</button>
          {next && (
            <Link href={next.href} className="inline-flex h-10 items-center rounded bg-brand px-4 text-sm font-medium text-brand-ink hover:opacity-90">
              Go there
            </Link>
          )}
        </div>
      </div>
      <div className="mt-3 h-1.5 rounded bg-surface-2 overflow-hidden" aria-hidden="true">
        <div className="h-full bg-brand" style={{ width: `${(doneHere / steps.length) * 100}%` }} />
      </div>
    </section>
  );
}
