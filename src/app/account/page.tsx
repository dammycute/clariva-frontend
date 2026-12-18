'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ApiError, auth } from '@/lib/api';
import { Button } from '@/components/ui/button';
import { TextField } from '@/components/ui/text-field';
import { MyUnlockCodes } from '@/components/my-unlock-codes';

type Me = Awaited<ReturnType<typeof auth.me>> & { phone_verified?: boolean; email_verified?: boolean };

const HOME: Record<string, string> = {
  school_admin: '/dashboard', admin_officer: '/dashboard', principal: '/principal', teacher: '/teacher',
  bursary: '/bursary', parent: '/guardian/dashboard', super_admin: '/admin', student: '/student',
};

/** Confirm the phone number and the email. A confirmed phone lets staff sign in with a code. */
export default function AccountPage() {
  const [me, setMe] = useState<Me | null>(null);
  const [failed, setFailed] = useState(false);

  const load = () => auth.me().then(m => setMe(m as Me)).catch(() => setFailed(true));
  useEffect(() => { load(); }, []);

  if (failed) return <p role="alert" className="p-8 text-sm text-danger">We could not load your account. Refresh the page to try again.</p>;
  if (!me) return <p role="status" className="p-8 text-sm text-muted">Loading…</p>;

  return (
    <div className="max-w-xl mx-auto px-5 py-8 space-y-5">
      <div>
        <Link href={HOME[me.role] || '/login'} className="text-[13px] text-muted underline underline-offset-2 hover:text-ink">← Back</Link>
        <h1 className="text-2xl font-semibold text-ink mt-2">My account</h1>
        <p className="text-xs text-muted mt-0.5">{me.first_name} {me.last_name} · {me.email}</p>
      </div>
      <PhoneCard me={me} onDone={load} />
      <EmailCard me={me} onDone={load} />
      {['principal', 'school_admin', 'teacher'].includes(me.role) && <MyUnlockCodes />}
    </div>
  );
}

function Card({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="bg-surface border border-line rounded p-5 space-y-4">
      <h2 className="text-sm font-semibold text-ink">{title}</h2>
      {children}
    </section>
  );
}

function PhoneCard({ me, onDone }: { me: Me; onDone: () => void }) {
  const [phone, setPhone] = useState(me.phone || '');
  const [code, setCode] = useState('');
  const [sent, setSent] = useState(false);
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  const staff = me.role !== 'student' && me.role !== 'parent';

  async function send() {
    setBusy(true); setError('');
    try { setNote((await auth.phoneSendCode(phone.trim())).detail); setSent(true); }
    catch (err) { setError(err instanceof ApiError ? err.message : 'We could not send the code. Try again.'); }
    finally { setBusy(false); }
  }
  async function confirm() {
    setBusy(true); setError('');
    try { await auth.phoneVerify(phone.trim(), code.trim()); setSaved(true); setSent(false); setCode(''); onDone(); }
    catch (err) { setError(err instanceof ApiError ? err.message : 'We could not check the code. Try again.'); }
    finally { setBusy(false); }
  }

  return (
    <Card title="Mobile number">
      {me.phone_verified && !sent ? (
        <p role="status" className="text-sm text-ink">
          {saved ? 'Confirmed. ' : ''}Your number {me.phone} is confirmed.{staff ? ' You can sign in with a phone code.' : ''}
        </p>
      ) : (
        <p className="text-sm text-muted">Confirm your number with a code we text to it.{staff ? ' Then you can sign in with a phone code.' : ''}</p>
      )}
      <TextField id="acct-phone" label="Mobile number" type="tel" inputMode="tel" autoComplete="tel" value={phone}
        onChange={e => { setPhone(e.target.value); setSent(false); setSaved(false); }} placeholder="0803 123 4567" />
      {!sent ? (
        <Button onClick={send} disabled={busy || !phone.trim()}>{busy ? 'Sending…' : me.phone_verified ? 'Change and confirm' : 'Send me a code'}</Button>
      ) : (
        <div className="space-y-3">
          {note && <p role="status" className="text-[13px] text-muted">{note}</p>}
          <TextField id="acct-phone-code" label="6-digit code" inputMode="numeric" autoComplete="one-time-code" maxLength={6}
            value={code} onChange={e => setCode(e.target.value.replace(/\D/g, ''))} />
          <div className="flex gap-2">
            <Button onClick={confirm} disabled={busy || code.length !== 6}>{busy ? 'Checking…' : 'Confirm number'}</Button>
            <Button variant="secondary" onClick={send} disabled={busy}>Send a new code</Button>
          </div>
        </div>
      )}
      {error && <p role="alert" className="text-[13px] text-danger">{error}</p>}
    </Card>
  );
}

function EmailCard({ me, onDone }: { me: Me; onDone: () => void }) {
  const [sent, setSent] = useState(false);
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const [editing, setEditing] = useState(false);
  const [typed, setTyped] = useState('');
  // A student or a parent signs in with the admission number, so an email is optional for them and they may add,
  // change or remove it. Staff sign in with their email and cannot change it here.
  const family = me.role === 'student' || me.role === 'parent';

  async function send() {
    setBusy(true); setError('');
    try { await auth.emailSendCode(); setSent(true); }
    catch (err) { setError(err instanceof ApiError ? err.message : 'We could not send the code. Try again.'); }
    finally { setBusy(false); }
  }
  async function confirm() {
    setBusy(true); setError('');
    try { await auth.emailVerify(code.trim()); setSent(false); onDone(); }
    catch (err) { setError(err instanceof ApiError ? err.message : 'We could not check the code. Try again.'); }
    finally { setBusy(false); }
  }

  async function save(email: string) {
    setBusy(true); setError('');
    try {
      await auth.emailSet(email);
      setEditing(false); setTyped(''); setSent(false); setCode('');
      onDone();
    } catch (err) { setError(err instanceof ApiError ? err.message : 'We could not save the email. Try again.'); }
    finally { setBusy(false); }
  }

  if (family) {
    return (
      <Card title="Email (optional)">
        <p className="text-sm text-muted">
          You do not need an email to sign in: you use your admission number. If you forget your password, ask your teacher
          to reset it. You can add an email if you want one on your account.
        </p>
        {me.email && !editing ? (
          <div className="space-y-3">
            <p role="status" className="text-sm text-ink">
              {me.email_verified ? `Your email ${me.email} is confirmed.` : `Your email is ${me.email}. It is not confirmed yet.`}
            </p>
            {!me.email_verified && !sent && <Button onClick={send} disabled={busy}>{busy ? 'Sending…' : 'Email me a code'}</Button>}
            {!me.email_verified && sent && (
              <div className="space-y-3">
                <TextField id="acct-email-code" label="6-digit code" inputMode="numeric" autoComplete="one-time-code" maxLength={6}
                  value={code} onChange={e => setCode(e.target.value.replace(/\D/g, ''))} hint="Check your inbox and spam folder." />
                <div className="flex gap-2">
                  <Button onClick={confirm} disabled={busy || code.length !== 6}>{busy ? 'Checking…' : 'Confirm email'}</Button>
                  <Button variant="secondary" onClick={send} disabled={busy}>Send a new code</Button>
                </div>
              </div>
            )}
            <div className="flex gap-2">
              <Button variant="secondary" onClick={() => { setEditing(true); setTyped(me.email); }} disabled={busy}>Change email</Button>
              <Button variant="ghost" onClick={() => save('')} disabled={busy}>Remove email</Button>
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            <TextField id="acct-email-add" label="Your email" type="email" autoComplete="email" value={typed}
              onChange={e => setTyped(e.target.value)} placeholder="you@example.com" />
            <div className="flex gap-2">
              <Button onClick={() => save(typed.trim())} disabled={busy || !typed.trim()}>{busy ? 'Saving…' : 'Save email'}</Button>
              {editing && <Button variant="secondary" onClick={() => { setEditing(false); setTyped(''); }} disabled={busy}>Cancel</Button>}
            </div>
          </div>
        )}
        {error && <p role="alert" className="text-[13px] text-danger">{error}</p>}
      </Card>
    );
  }

  return (
    <Card title="Email">
      {me.email_verified ? (
        <p role="status" className="text-sm text-ink">Your email {me.email} is confirmed.</p>
      ) : (
        <>
          <p className="text-sm text-muted">Confirm {me.email} so you can get your code if you forget your password.</p>
          {!sent ? (
            <Button onClick={send} disabled={busy}>{busy ? 'Sending…' : 'Email me a code'}</Button>
          ) : (
            <div className="space-y-3">
              <TextField id="acct-email-code" label="6-digit code" inputMode="numeric" autoComplete="one-time-code" maxLength={6}
                value={code} onChange={e => setCode(e.target.value.replace(/\D/g, ''))} hint="Check your inbox and spam folder." />
              <div className="flex gap-2">
                <Button onClick={confirm} disabled={busy || code.length !== 6}>{busy ? 'Checking…' : 'Confirm email'}</Button>
                <Button variant="secondary" onClick={send} disabled={busy}>Send a new code</Button>
              </div>
            </div>
          )}
        </>
      )}
      {error && <p role="alert" className="text-[13px] text-danger">{error}</p>}
    </Card>
  );
}
