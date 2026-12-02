'use client';

import { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { ApiError, auth } from '@/lib/api';
import { passwordProblem } from '@/lib/password';
import { AuthShell, FormError } from '@/components/auth-shell';
import { Button } from '@/components/ui/button';
import { PasswordField } from '@/components/ui/text-field';

type Check = { state: 'checking' } | { state: 'bad'; why: string } | { state: 'ok'; name: string; email: string } | { state: 'saved'; email: string };

function SetPassword() {
  const fromUrl = useSearchParams().get('token') || '';
  const [token] = useState(fromUrl); // kept once, so the secret can leave the address bar
  const [check, setCheck] = useState<Check>({ state: 'checking' });
  const [password, setPassword] = useState('');
  const [again, setAgain] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (fromUrl) window.history.replaceState(null, '', window.location.pathname);
  }, [fromUrl]);

  useEffect(() => {
    if (!token) { setCheck({ state: 'bad', why: 'This link is not complete. Open it again from your email.' }); return; }
    auth.setPasswordCheck(token)
      .then(res => setCheck({ state: 'ok', name: res.first_name, email: res.email }))
      .catch(err => setCheck({ state: 'bad', why: err instanceof ApiError ? err.message : 'We could not check this link. Check your connection and try again.' }));
  }, [token]);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (busy || check.state !== 'ok') return;
    const problem = passwordProblem(password);
    if (problem) { setError(problem); return; }
    if (password !== again) { setError('The two passwords do not match.'); return; }
    setBusy(true); setError('');
    try {
      const res = await auth.setPassword(token, password);
      setCheck({ state: 'saved', email: res.email });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'We could not save the password. Check your connection and try again.');
    } finally { setBusy(false); }
  }

  return (
    <AuthShell sideLink={{ href: '/login', label: 'Go to sign in' }}>
      <h1 className="text-2xl font-semibold text-ink tracking-tight">Choose your password</h1>
      {check.state === 'checking' && <p role="status" className="text-sm text-muted mt-6">Checking your link…</p>}
      {check.state === 'bad' && (
        <div className="mt-6 space-y-3">
          <FormError>{check.why}</FormError>
          <p className="text-[13px] text-muted">Each link works once. Ask your school admin to send a new one.</p>
        </div>
      )}
      {check.state === 'ok' && (
        <form onSubmit={save} className="space-y-4 mt-6">
          <p className="text-sm text-muted">{check.name ? `Hello ${check.name}. ` : ''}Choose a password for {check.email}.</p>
          <PasswordField id="set-new" label="Password" autoComplete="new-password" value={password}
            onChange={e => setPassword(e.target.value)} hint="At least 8 characters, not only numbers." />
          <PasswordField id="set-again" label="Password again" autoComplete="new-password" value={again}
            onChange={e => setAgain(e.target.value)} />
          <Button type="submit" disabled={busy || !password} className="w-full">{busy ? 'Saving…' : 'Save password'}</Button>
          <FormError>{error}</FormError>
        </form>
      )}
      {check.state === 'saved' && (
        <div className="mt-6 space-y-4" role="status">
          <p className="text-sm text-ink">Your password is saved. Sign in with {check.email}.</p>
          <Link href="/login" className="inline-flex h-11 items-center px-4 rounded bg-brand text-brand-ink text-sm font-medium hover:opacity-90">Go to sign in</Link>
        </div>
      )}
    </AuthShell>
  );
}

export default function SetPasswordPage() {
  return <Suspense fallback={null}><SetPassword /></Suspense>;
}
