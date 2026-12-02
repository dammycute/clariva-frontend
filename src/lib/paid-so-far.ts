import type { PortalInvoice, PortalPayment } from '@/lib/api';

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
