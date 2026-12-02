'use client';

import { useCallback, useEffect, useState } from 'react';
import { feePayments, newRequestKey, type FeePayment } from '@/lib/fee-payments';
import { generateReceiptPDF, receiptNumber, type ReceiptData } from '@/lib/receipt';
import { useAsk } from '@/components/ask';

const when = (iso: string) => new Date(iso).toLocaleDateString('en-NG', { day: 'numeric', month: 'short', year: 'numeric' });

/** Every payment and reversal on one bill. Nothing here is edited; a mistake is reversed. */
export function PaymentHistory({
  invoiceId, canReverse, version, onChanged, receipt,
}: {
  invoiceId: string;
  /** What a receipt needs besides the payment itself. Without it no receipt button is shown. */
  receipt?: Omit<ReceiptData, 'receivedNow' | 'paymentMethod' | 'paymentRef' | 'date' | 'receiptNo' | 'amountPaid' | 'balance'> & { amountDue: number };
  canReverse: boolean;
  /** Changes when the bill changes, so the list is read again. */
  version: string;
  onChanged: () => void;
}) {
  const { prompt } = useAsk();
  const [rows, setRows] = useState<FeePayment[] | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState('');

  const load = useCallback(() => feePayments.history(invoiceId)
    .then(data => { setRows(data); setError(''); })
    .catch(err => setError(err instanceof Error ? err.message : 'The payments could not be loaded.')),
  [invoiceId]);

  useEffect(() => { void load(); }, [load, version]);

  /** One receipt for one payment, with the money received up to and including it. */
  function printReceipt(payment: FeePayment) {
    if (!receipt || !rows) return;
    const upTo = rows.filter(r => r.created_at <= payment.created_at && !(r.kind === 'payment' && r.reversed && r.id !== payment.id));
    const paid = upTo.reduce((sum, r) => sum + (r.kind === 'reversal' ? -Number(r.amount) : Number(r.amount)), 0);
    generateReceiptPDF({
      ...receipt,
      amountPaid: paid,
      balance: receipt.amountDue - paid,
      receivedNow: Number(payment.amount),
      paymentMethod: payment.method,
      paymentRef: payment.reference,
      date: new Date(payment.created_at).toLocaleDateString('en-NG', { day: 'numeric', month: 'long', year: 'numeric' }),
      receiptNo: receiptNumber(payment.id),
    });
  }

  async function reverse(payment: FeePayment) {
    if (busy) return;
    const reason = await prompt({ title: `Reverse the payment of ₦${Number(payment.amount).toLocaleString()}?`, message: 'The payment stays in the list and is marked as reversed.', label: 'Why is it being reversed?', confirmLabel: 'Reverse payment' });
    if (!reason) return;
    setBusy(payment.id);
    try {
      await feePayments.reverse(invoiceId, { payment: payment.id, reason, request_key: newRequestKey() });
      await load();
      onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'The payment was not reversed.');
    } finally {
      setBusy('');
    }
  }

  return (
    <div className="mt-3">
      <p className="text-xs font-semibold text-muted mb-1">Payments</p>
      {error && <p role="alert" className="text-xs text-danger mb-1">{error}</p>}
      {rows === null ? (!error && <p className="text-xs text-muted">Loading…</p>)
        : rows.length === 0 ? <p className="text-xs text-muted">No payments in the list for this bill.</p>
        : (
          <ul className="divide-y divide-line border-t border-line">
            {rows.map(p => (
              <li key={p.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-1.5 text-xs">
                <span className="text-muted">{when(p.created_at)}</span>
                <span className={`font-semibold ${p.kind === 'reversal' ? 'text-danger' : 'text-ink'} ${p.reversed ? 'line-through' : ''}`}>
                  {p.kind === 'reversal' ? '−' : ''}₦{Number(p.amount).toLocaleString()}
                </span>
                <span className="text-muted">
                  {p.method}{p.reference ? ` · ${p.reference}` : ''}{p.recorded_by_name ? ` · by ${p.recorded_by_name}` : ''}
                </span>
                {p.kind === 'reversal' && <span className="text-muted">Reversed: {p.reason}</span>}
                {p.reversed && <span className="text-danger">reversed</span>}
                {receipt && p.kind === 'payment' && !p.reversed && (
                  <button onClick={() => printReceipt(p)} className="text-brand hover:underline">Receipt</button>
                )}
                {canReverse && p.kind === 'payment' && !p.reversed && (
                  <button onClick={() => reverse(p)} disabled={busy !== ''}
                    className="ml-auto text-danger hover:underline disabled:opacity-50">
                    {busy === p.id ? 'Reversing…' : 'Reverse'}
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
    </div>
  );
}
