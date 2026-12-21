'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { TextField } from '@/components/ui/text-field';
import { FormError } from '@/components/auth-shell';

export const MAX_EXTRA_MINUTES = 15;

/**
 * "More time" for the whole room or for one student. 1 to 15 minutes a time, and a reason that is kept in the
 * exam record (the hub's tamper log), so the exam teacher can explain it later.
 */
export function MoreTimeForm({ who, onGive, onCancel }: {
  who: string;                                          // "everyone" or the student's name
  onGive: (minutes: number, reason: string) => Promise<void>;
  onCancel: () => void;
}) {
  const [minutes, setMinutes] = useState('5');
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const n = Number(minutes);
    if (!Number.isInteger(n) || n < 1 || n > MAX_EXTRA_MINUTES) {
      setError(`Give a whole number of minutes from 1 to ${MAX_EXTRA_MINUTES}.`); return;
    }
    if (!reason.trim()) { setError('Say why more time is needed. It is kept in the exam record.'); return; }
    setBusy(true); setError('');
    try {
      await onGive(n, reason.trim());
    } catch {
      setError('The extra time was not given. Check the message above and try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} noValidate className="bg-surface border border-line rounded p-4 space-y-3 max-w-md" aria-label={`More time for ${who}`}>
      <h3 className="text-base font-semibold text-ink">More time for {who}</h3>
      <TextField id="extra-minutes" label="Extra minutes" type="number" inputMode="numeric" min={1} max={MAX_EXTRA_MINUTES}
        value={minutes} onChange={e => setMinutes(e.target.value)} hint={`1 to ${MAX_EXTRA_MINUTES}. You can give more later.`} />
      <TextField id="extra-reason" label="Reason" value={reason} maxLength={300} onChange={e => setReason(e.target.value)}
        placeholder="For example: power cut at 9:10" />
      {error && <FormError>{error}</FormError>}
      <div className="flex gap-2">
        <Button type="submit" disabled={busy}>{busy ? 'Giving time…' : 'Give more time'}</Button>
        <Button type="button" variant="secondary" onClick={onCancel}>Cancel</Button>
      </div>
    </form>
  );
}
