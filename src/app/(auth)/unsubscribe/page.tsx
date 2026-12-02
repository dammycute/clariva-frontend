'use client';

import { Suspense, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { ApiError, auth } from '@/lib/api';
import { AuthShell, FormError } from '@/components/auth-shell';
import { Button } from '@/components/ui/button';

/** One click from an email link stops that kind of optional mail. A page load never changes anything by itself. */
function Unsubscribe() {
  const token = useSearchParams().get('token') || '';
  const [state, setState] = useState<'ask' | 'done'>('ask');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function stop() {
    setBusy(true); setError('');
    try { await auth.unsubscribe(token); setState('done'); }
    catch (err) { setError(err instanceof ApiError ? err.message : 'We could not do that. Check your connection and try again.'); }
    finally { setBusy(false); }
  }

  return (
    <AuthShell>
      <h1 className="text-2xl font-semibold text-ink tracking-tight">Stop these emails</h1>
      {!token && <div className="mt-6"><FormError>This link is not complete. Open it again from the email.</FormError></div>}
      {token && state === 'ask' && (
        <div className="mt-6 space-y-4">
          <p className="text-sm text-muted">You will stop getting this kind of email from your school on Clarriva. Important account and billing emails still come.</p>
          <Button onClick={stop} disabled={busy} className="w-full">{busy ? 'Stopping…' : 'Stop these emails'}</Button>
          <FormError>{error}</FormError>
        </div>
      )}
      {state === 'done' && <p role="status" className="text-sm text-ink mt-6">Done. You will not get this kind of email any more.</p>}
    </AuthShell>
  );
}

export default function UnsubscribePage() {
  return <Suspense fallback={null}><Unsubscribe /></Suspense>;
}
