'use client';

import { useCallback, useEffect, useState } from 'react';
import { feePayments, newRequestKey, type FeePayment } from '@/lib/fee-payments';

const when = (iso: string) => new Date(iso).toLocaleDateString('en-NG', { day: 'numeric', month: 'short', year: 'numeric' });

/** Every payment and reversal on one bill. Nothing here is edited; a mistake is reversed. */
export function PaymentHistory({
  invoiceId, canReverse, version, onChanged,
}: {
  invoiceId: string;
  canReverse: boolean;
  /** Changes when the bill changes, so the list is read again. */
  version: string;
  onChanged: () => void;
}) {
  const [rows, setRows] = useState<FeePayment[] | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState('');

  const load = useCallback(() => feePayments.history(invoiceId)
    .then(data => { setRows(data); setError(''); })
    .catch(err => setError(err instanceof Error ? err.message : 'The payments could not be loaded.')),
  [invoiceId]);

  useEffect(() => { void load(); }, [load, version]);

  async function reverse(payment: FeePayment) {
    if (busy) return;
    const reason = window.prompt(`Reverse the payment of ₦${Number(payment.amount).toLocaleString()}? Say why:`)?.trim();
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
