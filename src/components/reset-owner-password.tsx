'use client';

import { useState } from 'react';
import { request } from '@/lib/api';
import { Button } from '@/components/ui/button';
import { Modal } from '@/components/ui/modal';
import { TextField } from '@/components/ui/text-field';
import { useAsk } from '@/components/ask';

/**
 * For the platform admin: a school owner is locked out, so give them a one-time password.
 * The admin must type the owner's email, so the wrong person is not reset by a slip.
 * The password is shown once, in a box that an outside tap does not close.
 */
export function ResetOwnerPassword({ schoolId, adminEmails }: { schoolId: string; adminEmails: string[] }) {
  const { confirm } = useAsk();
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<{ email: string; password: string } | null>(null);
  const [copied, setCopied] = useState(false);

  async function reset(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    if (!(await confirm({ title: `Reset the password for ${email.trim()}?`, message: 'Their current sign-ins will stop working.', confirmLabel: 'Reset password' }))) return;
    setBusy(true); setError('');
    try {
      setResult(await request<{ email: string; password: string }>(
        'POST', `/schools/${schoolId}/reset_owner_password/`, { email: email.trim() }));
      setEmail('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'The password could not be reset.');
    } finally { setBusy(false); }
  }

  async function copy() {
    if (!result) return;
    try { await navigator.clipboard.writeText(result.password); setCopied(true); } catch { /* the password is on screen */ }
  }

  return (
    <section className="bg-surface border border-line rounded p-5 mb-6" aria-labelledby="reset-owner-title">
      <h2 id="reset-owner-title" className="text-sm font-semibold text-ink mb-1">Owner forgot their password</h2>
      <p className="text-sm text-muted mb-3">
        Type the school admin&apos;s email to confirm who this is for. They get a one-time password and must choose a new one when they sign in.
      </p>
      {adminEmails.length > 0 && (
        <p className="text-xs text-muted mb-3">School admins here: {adminEmails.join(', ')}</p>
      )}
      <form onSubmit={reset} className="flex items-end gap-3 flex-wrap">
        <div className="w-72 max-w-full">
          <TextField id="owner-email" label="School admin email" type="email" value={email}
            onChange={e => setEmail(e.target.value)} error={error || undefined} required />
        </div>
        <Button type="submit" variant="secondary" disabled={busy || email.trim() === ''}>
          {busy ? 'Working…' : 'Reset password'}
        </Button>
      </form>

      {result && (
        <Modal title="One-time password" onClose={() => { /* closed only with the button */ }} width={420} dismissible={false}>
          <div className="p-5 space-y-3">
            <p className="text-sm text-muted">Give this to <strong className="text-ink">{result.email}</strong>. It is shown only once.</p>
            <p className="font-mono text-lg text-ink bg-surface-2 border border-line rounded px-3 py-2 select-all" data-testid="new-password">{result.password}</p>
            <div className="flex justify-end gap-2">
              <Button variant="secondary" onClick={copy}>{copied ? 'Copied' : 'Copy'}</Button>
              <Button onClick={() => { setResult(null); setCopied(false); }}>I have saved it</Button>
            </div>
          </div>
        </Modal>
      )}
    </section>
  );
}
