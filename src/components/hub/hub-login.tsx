'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { auth } from '@/lib/api';
import { AuthShell, FormError } from '@/components/auth-shell';
import { Button } from '@/components/ui/button';
import { TextField, PasswordField } from '@/components/ui/text-field';

/**
 * The sign-in page on the exam hub laptop. Students only: admission number and their normal password, or the PIN
 * the exam teacher gave. No school code (the hub belongs to one school) and no password reset (no internet here).
 */
export function HubLogin() {
  const [admission, setAdmission] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    if (new URLSearchParams(window.location.search).get('reason') === 'session_replaced') {
      setNotice('You were signed out of that device. Sign in again: your answers so far are kept.');
    }
  }, []);

  async function signIn(e: React.FormEvent) {
    e.preventDefault();
    if (!admission.trim() || !password || busy) return;
    setBusy(true); setError('');
    try {
      await auth.studentLogin(admission.trim(), password);
      window.location.href = '/student/exams/';
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Wrong admission number or password.');
      setBusy(false);
    }
  }

  return (
    <AuthShell aside={<p className="text-lg leading-relaxed text-white/85 max-w-[300px]">Exam hub. Sign in with your admission number and password.</p>}
      sideLink={{ href: '/invigilator/', label: 'Exam teacher: open the invigilator screen' }}>
      <h1 className="text-2xl font-semibold text-ink">Sign in to your exam</h1>
      <p className="text-sm text-muted mt-1 mb-6">Type your admission number and your usual Clarriva password.</p>
      <form onSubmit={signIn} className="space-y-4">
        {notice && !error && <p role="status" className="text-[13px] text-ink bg-brand/10 border border-brand/30 rounded px-3 py-2.5">{notice}</p>}
        <FormError>{error}</FormError>
        <TextField id="hub-admission" label="Admission number" autoComplete="username" value={admission}
          onChange={e => setAdmission(e.target.value)} />
        <PasswordField id="hub-password" label="Password" autoComplete="current-password" autoCapitalize="none" value={password}
          onChange={e => setPassword(e.target.value)} />
        <Button type="submit" disabled={busy || !admission.trim() || password.length < 6} className="w-full">
          {busy ? 'Signing in…' : 'Start'}
        </Button>
      </form>
      <p className="text-[13px] text-muted mt-6">Forgot your password? Ask the exam teacher in the room for a PIN and type it in the password box.</p>
      <Link href="/invigilator/" className="lg:hidden block text-[13px] text-muted underline underline-offset-2 mt-3">
        Exam teacher: open the invigilator screen
      </Link>
    </AuthShell>
  );
}
