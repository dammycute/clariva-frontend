'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { api, type HubPairInfo } from '@/lib/api';
import { useAsk } from '@/components/ask';
import { Button } from '@/components/ui/button';
import { TextField } from '@/components/ui/text-field';
import { FormError } from '@/components/auth-shell';
import { HubMenu } from '@/components/hub/hub-menu';

/** Hub only: pair this laptop with the school by typing the one-time code from Clarriva. Works only on the hub
 *  laptop itself, since students on the exam Wi-Fi can reach the hub too. */
export function PairHub() {
  const { confirm } = useAsk();
  const [info, setInfo] = useState<HubPairInfo | null>(null);
  const [failed, setFailed] = useState(false);
  const [code, setCode] = useState('');
  const [cloud, setCloud] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState<{ school: string; hub_name: string } | null>(null);

  const load = () => api.hubs.local.pairInfo().then(i => { setInfo(i); setCloud(i.cloud_url); }).catch(() => setFailed(true));
  useEffect(() => { load(); }, []);

  /** Forget the school so this laptop can pair again. Results still waiting need a second yes. */
  async function unpair() {
    if (busy) return;
    if (!(await confirm({ title: 'Unpair this laptop?', confirmLabel: 'Unpair', tone: 'danger',
      message: 'It forgets the school it is paired with, so you can pair it again with a new code. Exams and results '
        + 'already on this laptop are not deleted.' }))) return;
    setBusy(true); setError('');
    try {
      try {
        await api.hubs.local.unpair(false);
      } catch (err) {
        if ((err as { code?: string }).code !== 'results_waiting') throw err;
        if (!(await confirm({ title: 'Results are still waiting', confirmLabel: 'Unpair anyway', tone: 'danger',
          message: (err as Error).message }))) { setBusy(false); return; }
        await api.hubs.local.unpair(true);
      }
      setDone(null); setCode('');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not unpair. Try again.');
    }
    setBusy(false);
  }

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
        {info?.on_this_laptop && (
          <div className="pt-3 border-t border-line">
            <FormError>{error}</FormError>
            <button type="button" onClick={unpair} disabled={busy}
              className="text-sm text-danger cursor-pointer disabled:opacity-50">Unpair this laptop</button>
          </div>
        )}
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
        {info.cloud_url ? (
          // Built for one Clarriva server: shown so staff can check it, never typed.
          <p className="text-sm text-muted">Clarriva address: <span className="text-ink break-all">{info.cloud_url}</span></p>
        ) : (
          <TextField id="pair-cloud" label="Clarriva address" autoComplete="off" placeholder="https://api.example.com"
            hint="Shown next to the pairing code in Clarriva." value={cloud} onChange={e => setCloud(e.target.value)} />
        )}
        <Button type="submit" disabled={busy || code.trim().length < 5 || !cloud.trim()} className="w-full">
          {busy ? 'Pairing…' : 'Pair this hub'}
        </Button>
      </form>
    );
  }
  return (
    <div className="min-h-dvh bg-page">
      <HubMenu current="pair" />
      <main className="px-5 py-10">
      <section className="mx-auto max-w-md bg-surface border border-line rounded p-6">
        <p className="text-xs text-muted">Exam hub</p>
        <h1 className="text-xl font-semibold text-ink mb-4">Pair with your school</h1>
        {body}
      </section>
      </main>
    </div>
  );
}
