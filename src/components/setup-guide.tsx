'use client';

import Link from 'next/link';
import { Modal } from '@/components/ui/modal';
import { Button } from '@/components/ui/button';
import { CENTRE_GUIDE, SETUP_GUIDE, stepStates, type StepState } from '@/lib/setup-guide';
import type { StepStatus } from '@/lib/use-setup-status';

const LABEL: Record<StepState, string> = {
  done: 'Done', 'do-first': 'Do this first', next: 'Next', waiting: 'Waiting', 'after-payment': 'Opens after payment',
};
const TONE: Record<StepState, string> = {
  done: 'bg-success/10 text-success', 'do-first': 'bg-brand text-brand-ink', next: 'bg-brand-soft text-ink',
  waiting: 'bg-surface-2 text-muted', 'after-payment': 'bg-warning/10 text-warning',
};

/**
 * The ordered setup guide. It works with or without payment, uses nothing from a locked
 * address, and never counts as having finished the tour of the app. It can be opened again at any time.
 */
export function SetupGuide({ unpaid, centre = false, canPay = false, payBlockedReason, onPay, onClose, status = null }: {
  unpaid: boolean;
  /** A tutorial centre: the short list of steps that centres use. */
  centre?: boolean;
  /** What the school's own records say about each step. Without it the guide shows the order only. */
  status?: Record<number, StepStatus> | null;
  canPay?: boolean;
  /** Why paying is not open yet, when it is not. */
  payBlockedReason?: string | null;
  onPay?: () => void;
  onClose: () => void;
}) {
  const done = new Set(Object.entries(status ?? {}).filter(([, v]) => v.done).map(([k]) => Number(k)));
  const steps = centre ? CENTRE_GUIDE : SETUP_GUIDE;
  const states = stepStates(unpaid, done, steps);
  const doneHere = steps.filter(step => done.has(step.id)).length;
  const number = (id: number) => steps.findIndex(x => x.id === id) + 1;
  return (
    <Modal title={centre ? 'How setting up your centre works' : 'How setting up your school works'} onClose={onClose} width={620}>
      <div className="p-5">
        {unpaid && (
          <div className="mb-4 rounded border border-line bg-surface-2 px-3 py-2.5 text-sm text-ink">
            <p className="font-medium">{centre ? 'Pay to open your whole centre.' : 'Pay to open your whole school.'}</p>
            <p className="text-muted mt-0.5">
              You can read this guide and change your settings now. Steps marked &ldquo;Opens after payment&rdquo; unlock once {centre ? 'the first month' : 'the term'} is paid.
            </p>
            {!canPay && payBlockedReason && <p className="text-warning mt-1">{payBlockedReason}</p>}
          </div>
        )}
        {status && (
          <p className="mb-3 text-sm text-ink" role="status">
            <strong>{doneHere} of {steps.length}</strong> steps are done.
          </p>
        )}
        <ol className="space-y-3">
          {steps.map((step, index) => {
            const s = states[step.id];
            return (
              <li key={step.id} className="flex gap-3">
                <span aria-hidden="true" className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-line text-xs font-semibold text-ink">{index + 1}</span>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-ink">
                    {step.title}{' '}
                    <span className={`ml-1 align-middle rounded px-2 py-0.5 text-xs font-medium ${TONE[s.state]}`}>
                      {s.state === 'waiting' ? `Waiting for step ${s.waitingFor.map(number).join(' and ')}` : LABEL[s.state]}
                    </span>
                  </p>
                  <p className="text-xs text-muted mt-0.5">{step.why}</p>
                  {status?.[step.id]?.detail && <p className="text-xs text-ink mt-0.5">Now: {status[step.id].detail}</p>}
                  <p className="text-xs text-muted mt-0.5">
                    Where: {step.where} · Who: {step.who}
                    {step.needs.length > 0 && <> · Needs step {step.needs.map(number).join(' and ')} first</>}
                    {status && s.state !== 'after-payment' && s.state !== 'waiting' && (!unpaid || step.beforePayment) && (
                      <> · <Link href={step.href} onClick={onClose} className="text-brand underline">{s.state === 'done' ? 'Open it again' : 'Go there'}</Link></>
                    )}
                  </p>
                </div>
              </li>
            );
          })}
        </ol>
        <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button variant="secondary" onClick={onClose}>Close</Button>
          {unpaid && canPay && onPay && <Button onClick={onPay}>{centre ? 'Pay for the first month' : 'Pay for this term'}</Button>}
        </div>
      </div>
    </Modal>
  );
}
