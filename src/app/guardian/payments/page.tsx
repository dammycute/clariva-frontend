'use client';

import { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { ApiError, portal, type PortalInvoice, type PortalPayment, type PortalPayments } from '@/lib/api';
import { LoadError } from '@/components/load-error';
import { Button } from '@/components/ui/button';
import { generateReceiptPDF, receiptNumber } from '@/lib/receipt';

const naira = (n: number) => `₦${n.toLocaleString('en-NG', { maximumFractionDigits: 2 })}`;
const day = (iso: string) => new Date(iso).toLocaleDateString('en-NG', { day: 'numeric', month: 'short', year: 'numeric' });

/** Money paid on the bill up to and including this payment, so an old receipt shows what was true then. */
export function paidSoFar(invoice: PortalInvoice, upTo: PortalPayment): number {
  const sorted = [...invoice.payments].sort((a, b) => a.date.localeCompare(b.date));
  let total = 0;
  for (const p of sorted) {
    total += p.kind === 'payment' ? p.amount : -p.amount;
    if (p.id === upTo.id) break;
  }
  return total;
}

function Payments() {
  const router = useRouter();
  const child = useSearchParams().get('child') || '';
  const [data, setData] = useState<PortalPayments | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!child) { setFailed(true); return; }
    setFailed(false);
    portal.payments(child).then(setData).catch(err => {
      if (err instanceof ApiError && err.status === 401) router.push('/guardian');
      else setFailed(true);
    });
  }, [child, router, attempt]);

  function receipt(invoice: PortalInvoice, payment: PortalPayment) {
    if (!data) return;
    const paid = paidSoFar(invoice, payment);
    generateReceiptPDF({
      schoolName: data.school, studentName: data.student.full_name, admissionNo: data.student.admission_no || '',
      items: invoice.items.map(i => ({ feeName: i.name, amountDue: i.amount_due })),
      amountDue: invoice.amount_due, amountPaid: paid, balance: invoice.amount_due - paid,
      receivedNow: payment.amount, paymentMethod: payment.method, paymentRef: payment.reference,
      date: day(payment.date), receiptNo: receiptNumber(payment.id),
    });
  }

  return (
    <main className="max-w-3xl mx-auto px-6 py-8 min-h-dvh bg-page">
      <Link href="/guardian/dashboard" className="text-[13px] text-muted underline underline-offset-2 hover:text-ink">← Back to your children</Link>
      <h1 className="text-2xl font-semibold text-ink tracking-tight mt-3">{data ? `${data.student.full_name}: fees` : 'Fees'}</h1>
      <div className="mt-6">
        {failed ? <LoadError what="the fees" onRetry={() => setAttempt(a => a + 1)} />
          : !data ? <p role="status" className="text-sm text-muted">Loading…</p>
          : data.invoices.length === 0 ? <p className="text-sm text-muted border-t border-line pt-5">No fees have been charged yet.</p>
          : (
            <div className="space-y-6">
              {data.invoices.map(inv => (
                <section key={inv.id} className="border border-line rounded bg-surface p-4" aria-label={inv.items.map(i => i.name).join(', ')}>
                  <div className="flex items-start justify-between gap-3 flex-wrap">
                    <div>
                      <h2 className="text-sm font-semibold text-ink">{inv.items.map(i => i.name).join(', ')}</h2>
                      <p className="text-[13px] text-muted mt-0.5">
                        Charged {naira(inv.amount_due)} · Paid {naira(inv.amount_paid)}{inv.due_date ? ` · Due ${day(inv.due_date)}` : ''}
                      </p>
                    </div>
                    <p className={`text-sm font-semibold tabular-nums ${inv.balance > 0 ? 'text-danger' : 'text-success'}`}>
                      {inv.balance > 0 ? `${naira(inv.balance)} to pay` : 'Fully paid'}
                    </p>
                  </div>
                  {inv.payments.length > 0 && (
                    <ul className="mt-3 divide-y divide-line border-t border-line">
                      {inv.payments.map(p => (
                        <li key={p.id} className="py-2 flex items-center justify-between gap-3 text-[13px]">
                          <span className="text-ink">
                            {day(p.date)} · {p.kind === 'reversal' ? 'Payment corrected' : 'Payment'} · {naira(p.amount)}
                            {p.reversed && <span className="text-muted"> (corrected)</span>}
                          </span>
                          {p.kind === 'payment' && !p.reversed && (
                            <Button variant="secondary" className="h-8 px-2.5 text-xs" onClick={() => receipt(inv, p)}>Receipt</Button>
                          )}
                        </li>
                      ))}
                    </ul>
                  )}
                </section>
              ))}
              <p className="text-[13px] text-muted">To pay, give the money to your school&apos;s bursar. They record it and you can then get your receipt here.</p>
            </div>
          )}
      </div>
    </main>
  );
}

export default function GuardianPaymentsPage() {
  return <Suspense fallback={null}><Payments /></Suspense>;
}
