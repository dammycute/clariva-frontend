'use client';

import { useState } from 'react';
import { Modal } from '@/components/ui/modal';
import { Button } from '@/components/ui/button';
import { TextField } from '@/components/ui/text-field';
import { feePayments, newRequestKey } from '@/lib/fee-payments';

const METHODS = ['Cash', 'Bank Transfer', 'POS', 'Cheque'];

/** Records one payment. The server adds it to the bill; this screen never works out the new total. */
export function PaymentDialog({
  invoiceId, studentName, description, balance, onClose, onDone,
}: {
  invoiceId: string;
  studentName: string;
  description: string;
  balance: number;
  onClose: () => void;
  onDone: () => void;
}) {
  const [amount, setAmount] = useState(String(balance));
  const [method, setMethod] = useState('Cash');
  const [reference, setReference] = useState('');
  // Made once per opening, so pressing again after a lost reply cannot record the money twice.
  const [requestKey, setRequestKey] = useState(newRequestKey);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  /** A changed amount or method is a different payment, so it gets a new key. */
  function change<T>(set: (value: T) => void, value: T) {
    set(value);
    setRequestKey(newRequestKey());
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    if (!(Number(amount) > 0)) { setError('Enter an amount above zero.'); return; }
    if (Number(amount) > balance) { setError(`The balance is ₦${balance.toLocaleString()}.`); return; }
    setBusy(true);
    setError('');
    try {
      await feePayments.record(invoiceId, { amount, method, reference, request_key: requestKey });
      onDone();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'The payment was not saved. Try again.');
      setBusy(false);
    }
  }

  return (
    <Modal title="Record payment" onClose={busy ? () => {} : onClose} width={440}>
      <form onSubmit={submit} className="p-5 space-y-4">
        <p className="text-sm text-muted">
          {studentName} · {description} · Balance: <strong className="text-ink">₦{balance.toLocaleString()}</strong>
        </p>
        <TextField id="payment-amount" label="Amount (₦)" type="number" inputMode="decimal" min="0.01" step="0.01"
          value={amount} onChange={e => change(setAmount, e.target.value)} required />
        <div>
          <label htmlFor="payment-method" className="block text-sm font-medium text-ink mb-1.5">Method</label>
          <select id="payment-method" value={method} onChange={e => change(setMethod, e.target.value)}
            className="w-full h-11 px-3 rounded border border-line bg-surface text-sm text-ink outline-none focus:border-brand">
            {METHODS.map(m => <option key={m}>{m}</option>)}
          </select>
        </div>
        <TextField id="payment-reference" label="Reference (optional)" value={reference}
          onChange={e => change(setReference, e.target.value)} />
        {error && <p role="alert" className="text-sm text-danger">{error}</p>}
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose} disabled={busy}>Cancel</Button>
          <Button type="submit" disabled={busy}>{busy ? 'Saving…' : 'Record payment'}</Button>
        </div>
      </form>
    </Modal>
  );
}
