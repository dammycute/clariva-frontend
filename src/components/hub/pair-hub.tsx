'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { api, type HubPairInfo } from '@/lib/api';
import { Button } from '@/components/ui/button';
import { TextField } from '@/components/ui/text-field';
import { FormError } from '@/components/auth-shell';

/** Hub only: pair this laptop with the school by typing the one-time code from Clarriva. Works only on the hub
 *  laptop itself, since students on the exam Wi-Fi can reach the hub too. */
export function PairHub() {
  const [info, setInfo] = useState<HubPairInfo | null>(null);
  const [failed, setFailed] = useState(false);
  const [code, setCode] = useState('');
  const [cloud, setCloud] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState<{ school: string; hub_name: string } | null>(null);

  useEffect(() => {
    api.hubs.local.pairInfo().then(i => { setInfo(i); setCloud(i.cloud_url); }).catch(() => setFailed(true));
  }, []);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    setBusy(true); setError('');
    try {
      setDone(await api.hubs.local.pair(code.trim(), cloud.trim()));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Pairing failed. Check the code and try again.');
    }
    setBusy(false);
  }

  let body: React.ReactNode;
  if (failed) body = <p className="text-sm text-danger">The hub did not answer. Check that Clarriva Hub is running.</p>;
  else if (!info) body = <p role="status" className="text-sm text-muted">Loading…</p>;
  else if (done || info.paired) {
    body = (
      <div role="status" className="space-y-3 text-sm">
        <p className="text-ink">
          This hub is paired with <strong>{done?.school || info.school}</strong>
          {done?.hub_name && <> as “{done.hub_name}”</>}.
        </p>
        <p className="text-muted">Next, sync it on the invigilator screen to download the exams.</p>
        <Link href="/invigilator/" className="inline-block text-brand underline underline-offset-2">Go to the invigilator screen</Link>
      </div>
    );
  } else if (!info.on_this_laptop) {
    body = <p className="text-sm text-muted">Pair the hub on the hub laptop itself. Open <strong className="text-ink">http://localhost</strong> there.</p>;
  } else {
    body = (
      <form onSubmit={submit} className="space-y-4">
        <p className="text-sm text-muted">
          In Clarriva, an admin goes to Settings, Exam hubs, and adds this laptop. Type the pairing code it shows.
          The laptop needs internet for this step only.
        </p>
        <FormError>{error}</FormError>
        <TextField id="pair-code" label="Pairing code" autoComplete="off" placeholder="ABCDE-FGH23"
          value={code} onChange={e => setCode(e.target.value.toUpperCase())} />
        <TextField id="pair-cloud" label="Clarriva address" autoComplete="off" placeholder="https://api.example.com"
          hint="Shown next to the pairing code in Clarriva." value={cloud} onChange={e => setCloud(e.target.value)} />
        <Button type="submit" disabled={busy || code.trim().length < 5 || !cloud.trim()} className="w-full">
          {busy ? 'Pairing…' : 'Pair this hub'}
        </Button>
      </form>
    );
  }
  return (
    <main className="min-h-dvh bg-page px-5 py-10">
      <section className="mx-auto max-w-md bg-surface border border-line rounded p-6">
        <p className="text-xs text-muted">Exam hub</p>
        <h1 className="text-xl font-semibold text-ink mb-4">Pair with your school</h1>
        {body}
      </section>
    </main>
  );
}
