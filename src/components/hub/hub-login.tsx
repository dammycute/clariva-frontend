'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { auth } from '@/lib/api';
import { AuthShell, FormError } from '@/components/auth-shell';
import { Button } from '@/components/ui/button';
import { TextField, PasswordField } from '@/components/ui/text-field';

/**
 * The sign-in page on the exam hub laptop. Students only: admission number and the exam PIN on their slip.
 * No school code (the hub belongs to one school) and no password reset (the PIN lasts the term; the exam teacher can give a new one).
 */
export function HubLogin() {
  const [admission, setAdmission] = useState('');
  const [pin, setPin] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    if (new URLSearchParams(window.location.search).get('reason') === 'session_replaced') {
      setNotice('You were signed out of that device. Sign in again with your slip: your answers so far are kept.');
    }
  }, []);

  async function signIn(e: React.FormEvent) {
    e.preventDefault();
    if (!admission.trim() || !pin || busy) return;
    setBusy(true); setError('');
    try {
      await auth.studentLogin(admission.trim(), pin.trim());
      window.location.href = '/student/exams/';
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Wrong admission number or exam PIN.');
      setBusy(false);
    }
  }

  return (
    <AuthShell aside={<p className="text-lg leading-relaxed text-white/85 max-w-[300px]">Exam hub. Sign in with the exam slip your teacher gave you.</p>}
      sideLink={{ href: '/invigilator/', label: 'Exam teacher: open the invigilator screen' }}>
      <h1 className="text-2xl font-semibold text-ink">Sign in to your exam</h1>
      <p className="text-sm text-muted mt-1 mb-6">Type your admission number and the exam PIN from your slip.</p>
      <form onSubmit={signIn} className="space-y-4">
        {notice && !error && <p role="status" className="text-[13px] text-ink bg-brand/10 border border-brand/30 rounded px-3 py-2.5">{notice}</p>}
        <FormError>{error}</FormError>
        <TextField id="hub-admission" label="Admission number" autoComplete="username" value={admission}
          onChange={e => setAdmission(e.target.value)} />
        <PasswordField id="hub-pin" label="Exam PIN" autoComplete="one-time-code" inputMode="numeric" value={pin}
          onChange={e => setPin(e.target.value.replace(/\D/g, '').slice(0, 6))} />
        <Button type="submit" disabled={busy || !admission.trim() || pin.length < 6} className="w-full">
          {busy ? 'Signing in…' : 'Start'}
        </Button>
      </form>
      <p className="text-[13px] text-muted mt-6">Lost your slip? Ask the exam teacher in the room.</p>
      <Link href="/invigilator/" className="lg:hidden block text-[13px] text-muted underline underline-offset-2 mt-3">
        Exam teacher: open the invigilator screen
      </Link>
    </AuthShell>
  );
}
