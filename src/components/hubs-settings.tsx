'use client';

import { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { api, CLOUD_ADDRESS, type ExamHub } from '@/lib/api';
import { useAsk } from '@/components/ask';
import { LoadError } from '@/components/load-error';
import { OfflineBatches } from '@/components/offline-batches';
import { HubResultsUpload } from '@/components/hub-results-upload';
import { HubInstallerCard } from '@/components/hub/installer-card';

const STATUS: Record<ExamHub['status'], string> = {
  waiting: 'Waiting for the laptop',
  paired: 'Paired',
  expired: 'Code expired',
  revoked: 'Switched off',
};

const when = (iso: string) => new Date(iso).toLocaleString('en-NG', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });

/**
 * Exam hubs: school laptops that run CBT with no internet. Adding one gives a one-time pairing code,
 * shown here once, which is typed into the hub app on the laptop.
 */
export function HubsSettings({ defaultYear }: { defaultYear?: string }) {
  const { confirm } = useAsk();
  const [hubs, setHubs] = useState<ExamHub[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [shown, setShown] = useState<{ id: string; code: string; expires: string | null } | null>(null);

  const load = useCallback(async () => {
    setFailed(false);
    try { setHubs(await api.hubs.list()); } catch { setFailed(true); }
  }, []);
  useEffect(() => { load(); }, [load]);

  async function run(work: () => Promise<ExamHub>, done?: string) {
    if (busy) return;
    setBusy(true);
    try {
      const hub = await work();
      if (hub.pairing_code) setShown({ id: hub.id, code: hub.pairing_code, expires: hub.pairing_expires_at });
      if (done) toast.success(done);
      await load();
    } catch { /* request() already says why */ }
    setBusy(false);
  }

  const add = () => {
    const clean = name.trim();
    if (!clean) return;
    run(() => api.hubs.create({ name: clean }), 'Hub added').then(() => setName(''));
  };

  const revoke = async (hub: ExamHub) => {
    if (!(await confirm({ title: `Switch off "${hub.name}"?`, confirmLabel: 'Switch off', tone: 'danger',
      message: 'The laptop can no longer download exams or send results. To use it again you add it as a new hub.' }))) return;
    run(() => api.hubs.revoke(hub.id), 'Hub switched off');
  };

  const unpair = async (hub: ExamHub) => {
    if (!(await confirm({ title: `Unpair "${hub.name}"?`, confirmLabel: 'Unpair', tone: 'danger',
      message: 'This laptop can no longer download exams or send results. You get a new pairing code to pair this '
        + 'laptop again, or another one. Results already saved on the laptop stay there: save them to USB first if '
        + 'they are not sent.' }))) return;
    run(() => api.hubs.unpair(hub.id), 'Hub unpaired');
  };

  return (
    <div className="bg-surface border border-line rounded p-5">
      <h2 className="text-sm font-semibold text-ink mb-1">Hub laptops</h2>
      <p className="text-xs text-muted mb-4">
        A school laptop that runs CBT exams on its own Wi-Fi, with no internet. Add the laptop here, then type the
        pairing code into the hub app on it. A code works once and lasts 24 hours.
      </p>

      <HubInstallerCard />

      {shown && (
        <div role="status" className="border border-brand rounded p-4 mb-4">
          <p className="text-xs text-muted">Pairing code. It is shown only now: type it into the hub app.</p>
          <p className="text-2xl font-semibold tracking-widest text-ink my-1 select-all">{shown.code}</p>
          <p className="text-xs text-muted">Clarriva address: <span className="text-ink select-all">{CLOUD_ADDRESS}</span></p>
          {shown.expires && <p className="text-xs text-muted">Works until {when(shown.expires)}.</p>}
          <button type="button" onClick={() => setShown(null)} className="text-xs text-brand mt-2 cursor-pointer">Done</button>
        </div>
      )}

      {failed ? <LoadError what="your exam hubs" onRetry={load} /> : hubs === null ? (
        <p className="text-sm text-muted">Loading hubs…</p>
      ) : (
        <ul className="divide-y divide-line mb-4">
          {hubs.length === 0 && <li className="text-sm text-muted py-2">No hubs yet.</li>}
          {hubs.map(hub => (
            <li key={hub.id} className="py-2.5 flex items-center justify-between gap-3">
              <div>
                <p className="text-sm text-ink">{hub.name}</p>
                <p className="text-xs text-muted">
                  {STATUS[hub.status]}
                  {hub.status === 'paired' && hub.last_seen_at && ` · last online ${when(hub.last_seen_at)}`}
                </p>
              </div>
              <div className="flex gap-3">
                {(hub.status === 'waiting' || hub.status === 'expired') && (
                  <button type="button" disabled={busy} onClick={() => run(() => api.hubs.newCode(hub.id))}
                    className="text-xs text-brand cursor-pointer disabled:opacity-50">New code</button>
                )}
                {hub.status === 'paired' && (
                  <button type="button" disabled={busy} onClick={() => unpair(hub)}
                    className="text-xs text-brand cursor-pointer disabled:opacity-50">Unpair</button>
                )}
                {hub.status !== 'revoked' && (
                  <button type="button" disabled={busy} onClick={() => revoke(hub)}
                    className="text-xs text-danger cursor-pointer disabled:opacity-50">Switch off</button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}

      <div className="flex gap-2">
        <label htmlFor="hub-name" className="sr-only">Laptop name</label>
        <input id="hub-name" value={name} onChange={e => setName(e.target.value)} maxLength={80}
          onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); add(); } }}
          placeholder="Laptop name, e.g. Proprietor's laptop"
          className="flex-1 px-3 py-2.5 rounded border border-line text-sm outline-none focus:border-brand" />
        <button type="button" disabled={busy || !name.trim()} onClick={add}
          className="text-sm px-4 py-2.5 rounded bg-brand text-brand-ink hover:opacity-90 disabled:opacity-50 cursor-pointer min-h-[44px]">
          Add hub
        </button>
      </div>

      <OfflineBatches defaultYear={defaultYear} />
      <HubResultsUpload />
    </div>
  );
}
