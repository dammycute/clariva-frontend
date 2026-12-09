'use client';

import { Button } from '@/components/ui/button';
import { Panel, Stat, SummaryStrip } from '@/components/ui/summary';
import { blockedReason, naira, shortDate, stateLabel, CENTRE_PLANS, type BillingStatus, type Payment } from '@/lib/billing';
import { cn } from '@/lib/utils';

const CHIP: Record<string, string> = {
  success: 'bg-success/10 text-success', warning: 'bg-warning/10 text-warning',
  danger: 'bg-danger-soft text-danger', muted: 'bg-surface-2 text-muted',
};

/**
 * Billing for a tutorial centre: a monthly plan by number of students. There are no terms, term dates,
 * blocks or free places here. The server works out every price; these are only the words.
 */
export function CentreBilling({ status, payments, busy, error, onPay }: {
  status: BillingStatus;
  payments: Payment[];
  busy: boolean;
  error: string;
  onPay: (kind: 'new' | 'renewal' | 'upgrade', students?: number) => void;
}) {
  const plans = status.plans ?? CENTRE_PLANS;
  const current = plans.find(p => p.plan === status.paid_blocks);
  const needed = plans.find(p => p.plan === status.blocks_needed);
  const label = stateLabel(status.state);
  const month = status.next_term;
  const reason = blockedReason(status);
  const first = status.state === 'pending';

  return (
    <div className="max-w-[1120px]">
      <header className="mb-6">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-[22px] font-semibold text-ink leading-tight">Billing</h1>
          <span className={cn('text-xs px-2 py-0.5 rounded', CHIP[label.tone])}>{label.text}</span>
          {!status.enforce && <span className="text-xs px-2 py-0.5 rounded bg-surface-2 text-muted">Not enforced yet</span>}
        </div>
        <p className="text-[13px] text-muted mt-1">
          {status.school.name}{status.school.state ? ` · ${status.school.state}` : ''} · paid by the month, by the number of students
        </p>
      </header>

      {error && (
        <div role="alert" className="mb-4 text-sm text-danger bg-danger-soft border border-danger/30 rounded px-3 py-2">{error}</div>
      )}

      <SummaryStrip className="mb-6">
        <Stat label="Students" value={status.students.toLocaleString()}
          note={status.declared_students && !status.students ? `${status.declared_students} given at sign-up` : undefined} />
        <Stat label="Your plan" value={current ? current.name : '—'}
          note={current ? `up to ${current.students} students · ${status.remaining} left` : 'Nothing paid yet'}
          progress={status.limit ? Math.min((status.students / status.limit) * 100, 100) : undefined} />
        <Stat label="Access until" value={shortDate(status.access_until)}
          note={status.days_left !== null ? `${status.days_left} days` : 'Not paid yet'} />
        <Stat label="Next month" value={needed ? naira(needed.price) : '—'} note={needed ? `${needed.name} plan` : undefined} />
      </SummaryStrip>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          <div data-tour="term">
            <Panel title="Plans">
              <div className="p-4 space-y-4">
                <ul className="grid sm:grid-cols-3 gap-3">
                  {plans.map(p => {
                    const yours = p.plan === status.paid_blocks;
                    const fits = p.plan === status.blocks_needed;
                    return (
                      <li key={p.plan} className={cn('rounded border p-3', fits ? 'border-brand bg-brand-soft' : 'border-line')}>
                        <p className="text-sm font-semibold text-ink">{p.name}{yours && <span className="ml-2 text-xs font-normal text-success">your plan</span>}</p>
                        <p className="text-[13px] text-muted">up to {p.students} students</p>
                        <p className="mt-2 text-lg font-semibold text-ink">{naira(p.price)}<span className="text-xs font-normal text-muted"> / month</span></p>
                        {fits && !yours && <p className="mt-1 text-xs text-ink">Fits your {status.quote_students} students</p>}
                      </li>
                    );
                  })}
                </ul>

                {reason && <p className="text-sm text-warning">{reason}</p>}

                <div data-tour="bill" className="text-sm text-muted">
                  {month
                    ? <>This payment covers <span className="text-ink">{shortDate(month.resumes_on)}</span> to <span className="text-ink">{shortDate(month.next_resumes_on)}</span>, plus a few days to renew.</>
                    : null}
                </div>

                <div data-tour="pay" className="flex flex-wrap items-center gap-3 pt-1">
                  <Button onClick={() => onPay(first ? 'new' : 'renewal')} disabled={busy || !status.can_pay}>
                    {busy ? 'Opening Paystack…' : needed
                      ? `${first ? 'Pay for the first month' : 'Pay for another month'} · ${naira(needed.price)}`
                      : 'Pay'}
                  </Button>
                  <span className="text-xs text-muted">Secure payment by Paystack. The price is the total, with no card or transfer fees added.</span>
                </div>
              </div>
            </Panel>
          </div>

          {status.upgrade && (
            <Panel title="Move to a bigger plan">
              <div className="p-4 space-y-3">
                <p className="text-sm text-muted">
                  You have {status.students} students and your plan covers {status.limit}. Pay only the difference between the plans.
                  Your dates do not change.
                </p>
                <Button variant="secondary" disabled={busy} onClick={() => onPay('upgrade', status.quote_students)}>
                  Upgrade to {needed?.name ?? 'the next plan'} · {naira(status.upgrade.amount)}
                </Button>
              </div>
            </Panel>
          )}

          <Panel title="Payment history" aside={`${payments.length} ${payments.length === 1 ? 'payment' : 'payments'}`}>
            {payments.length === 0 ? (
              <p className="px-4 py-5 text-sm text-muted">No payments yet.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-left text-[13px] text-muted border-b border-line">
                      <th className="px-4 py-2 font-normal">Date</th>
                      <th className="px-4 py-2 font-normal">For</th>
                      <th className="px-4 py-2 font-normal">Amount</th>
                      <th className="px-4 py-2 font-normal">Covers until</th>
                      <th className="px-4 py-2 font-normal">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {payments.map(p => (
                      <tr key={p.id}>
                        <td className="px-4 py-2.5 text-muted whitespace-nowrap">{shortDate(p.paid_at || p.created_at)}</td>
                        <td className="px-4 py-2.5 text-ink whitespace-nowrap">{p.kind === 'upgrade' ? 'Plan upgrade' : 'One month'}</td>
                        <td className="px-4 py-2.5 text-ink tabular-nums whitespace-nowrap">{naira(p.amount, true)}</td>
                        <td className="px-4 py-2.5 text-muted whitespace-nowrap">{shortDate(p.access_until)}</td>
                        <td className="px-4 py-2.5">
                          <span className={cn('text-xs px-2 py-0.5 rounded capitalize',
                            p.status === 'paid' ? 'bg-success/10 text-success'
                              : p.status === 'pending' ? 'bg-warning/10 text-warning' : 'bg-surface-2 text-muted')}>
                            {p.status}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Panel>
        </div>

        <div className="space-y-6">
          <Panel title="How billing works">
            <ul className="p-4 space-y-3 text-[13px] text-muted">
              <li>You pay each month for the plan that fits your number of students.</li>
              <li>Every plan has everything: past questions, mock exams, live classes and progress reports.</li>
              <li>Pay again before the month ends and the next month starts when this one finishes.</li>
              <li>You have a few days after the month ends to pay before changes are blocked. Reading is never blocked.</li>
              <li>Upgrading pays only the difference between the two plans.</li>
            </ul>
          </Panel>
        </div>
      </div>
    </div>
  );
}
