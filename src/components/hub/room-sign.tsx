'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { api, type HubAddresses } from '@/lib/api';
import { Button } from '@/components/ui/button';

/** Hub only: a sign for the exam room with the Wi-Fi name and the address students type. Print it or show it on
 *  a projector. Also says plainly when Windows Firewall would keep students out. */
export function RoomSign() {
  const [info, setInfo] = useState<HubAddresses | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    api.hubs.local.addresses().then(setInfo).catch(() => setFailed(true));
  }, []);

  if (failed) return <p className="p-6 text-sm text-danger">The hub did not answer. Check that Clarriva Hub is running.</p>;
  if (!info) return <p role="status" className="p-6 text-sm text-muted">Loading…</p>;
  const [main, ...others] = info.addresses;
  return (
    <div className="min-h-dvh bg-white text-black">
      <div className="print:hidden bg-surface border-b border-line px-5 py-3 flex flex-wrap items-center justify-between gap-3">
        <Link href="/invigilator/" className="text-sm text-muted underline underline-offset-2">Back to the invigilator screen</Link>
        <Button onClick={() => window.print()} disabled={!main}>Print this sign</Button>
      </div>
      {info.firewall_allowed === false && (
        <p role="alert" className="print:hidden mx-auto max-w-3xl mt-4 text-sm bg-warning/10 border border-warning/30 rounded px-3 py-2.5 text-ink">
          Windows Firewall will stop students reaching the hub. Run the Clarriva Hub installer
          {' '}again and choose <strong>Yes</strong> when Windows asks. If that does not help, ask the school&apos;s IT person.
        </p>
      )}
      <main className="mx-auto max-w-3xl px-6 py-12 text-center space-y-10">
        <h1 className="text-4xl font-bold">Computer-based exam</h1>
        {main ? (
          <>
            <section className="space-y-2">
              <p className="text-xl">1. Join the Wi-Fi</p>
              <p className="text-4xl font-semibold break-words">{info.wifi || 'the exam Wi-Fi'}</p>
            </section>
            <section className="space-y-2">
              <p className="text-xl">2. Open your browser and type</p>
              <p className="text-5xl font-mono font-bold tracking-tight break-all">{main.replace(/^http:\/\//, '')}</p>
            </section>
            <section className="space-y-2">
              <p className="text-xl">3. Sign in with your admission number and the exam PIN on your slip</p>
            </section>
            {others.length > 0 && (
              <p className="text-sm text-gray-600">If that address does not open, try: {others.map(a => a.replace(/^http:\/\//, '')).join(', ')}</p>
            )}
          </>
        ) : (
          <p className="text-xl">This laptop is not on a Wi-Fi network. Join the exam Wi-Fi, then open this page again.</p>
        )}
      </main>
    </div>
  );
}
