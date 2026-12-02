'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ApiError, auth } from '@/lib/api';
import { passwordProblem } from '@/lib/password';
import { AuthShell, FormError } from '@/components/auth-shell';
import { Button } from '@/components/ui/button';
import { PasswordField, TextField } from '@/components/ui/text-field';

/** Staff who forgot their password. A code goes to their email; the page says the same thing for every address. */
export default function ForgotPasswordPage() {
  const [step, setStep] = useState<'email' | 'code' | 'done'>('email');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [again, setAgain] = useState('');
  const [error, setError] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);

  async function ask(e: React.FormEvent) {
    e.preventDefault();
    if (busy || !email.trim()) return;
    setBusy(true); setError('');
    try {
      const res = await auth.resetRequest(email.trim());
      setNote(res.detail);
      setStep('code');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'We could not send the code. Check your connection and try again.');
    } finally { setBusy(false); }
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    const problem = passwordProblem(password);
    if (problem) { setError(problem); return; }
    if (password !== again) { setError('The two passwords do not match.'); return; }
    setBusy(true); setError('');
    try {
      await auth.resetConfirm(email.trim(), code.trim(), password);
      setStep('done');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'We could not save the password. Check your connection and try again.');
    } finally { setBusy(false); }
  }

  return (
    <AuthShell sideLink={{ href: '/login', label: 'Back to sign in' }}>
      <h1 className="text-2xl font-semibold text-ink tracking-tight">Forgot your password?</h1>
      {step === 'email' && (
        <form onSubmit={ask} className="space-y-4 mt-6">
          <p className="text-sm text-muted">Enter the email you sign in with. We will send a 6-digit code to it.</p>
          <TextField id="reset-email" label="Email" type="email" autoComplete="username" value={email}
            onChange={e => setEmail(e.target.value)} placeholder="you@school.com" />
          <Button type="submit" disabled={busy || !email.trim()} className="w-full">{busy ? 'Sending…' : 'Send the code'}</Button>
          <FormError>{error}</FormError>
          <p className="text-[13px] text-muted">
            Students and parents: ask your school to make a new password. Your school admin can also reset your password.
          </p>
        </form>
      )}
      {step === 'code' && (
        <form onSubmit={save} className="space-y-4 mt-6">
          <p className="text-sm text-muted">{note || 'If that email is right, a code is on its way.'}</p>
          <TextField id="reset-code" label="6-digit code" inputMode="numeric" autoComplete="one-time-code" maxLength={6}
            value={code} onChange={e => setCode(e.target.value.replace(/\D/g, ''))} />
          <PasswordField id="reset-new" label="New password" autoComplete="new-password" value={password}
            onChange={e => setPassword(e.target.value)} hint="At least 8 characters, not only numbers." />
          <PasswordField id="reset-again" label="New password again" autoComplete="new-password" value={again}
            onChange={e => setAgain(e.target.value)} />
          <Button type="submit" disabled={busy || code.length !== 6 || !password} className="w-full">{busy ? 'Saving…' : 'Save new password'}</Button>
          <FormError>{error}</FormError>
          <button type="button" onClick={() => { setStep('email'); setError(''); setCode(''); }}
            className="text-[13px] text-muted underline underline-offset-2 hover:text-ink cursor-pointer">
            Use a different email, or get a new code
          </button>
        </form>
      )}
      {step === 'done' && (
        <div className="space-y-4 mt-6" role="status">
          <p className="text-sm text-ink">Your password is saved. You can sign in now.</p>
          <Link href="/login" className="inline-flex h-11 items-center px-4 rounded bg-brand text-brand-ink text-sm font-medium hover:opacity-90">Go to sign in</Link>
        </div>
      )}
    </AuthShell>
  );
}
