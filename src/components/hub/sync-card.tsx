'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { api, type HubSync, type HubSyncSummary } from '@/lib/api';
import { Button } from '@/components/ui/button';

const REFRESH_MS = 15000;

function ago(iso: string | null, now: number) {
  if (!iso) return 'never';
  const mins = Math.round((now - new Date(iso).getTime()) / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins} minute${mins === 1 ? '' : 's'} ago`;
  return new Date(iso).toLocaleString('en-NG', { weekday: 'short', hour: 'numeric', minute: '2-digit' });
}

function outcome(s: HubSyncSummary) {
  const parts = [`${s.sent} result${s.sent === 1 ? '' : 's'} sent`];
  if (s.downloaded.length) parts.push(`${s.downloaded.length} exam${s.downloaded.length === 1 ? '' : 's'} downloaded`);
  if (s.still_writing) parts.push(`${s.still_writing} still writing (sent later)`);
  return parts.join(' · ');
}

/**
 * How the hub stands with Clarriva, and a Sync now button. The hub also syncs by itself every few minutes, so a
 * short spell of internet (a phone hotspot) is enough; the button is for "send it now".
 */
export function SyncCard({ onSynced }: { onSynced?: () => void }) {
  const [info, setInfo] = useState<HubSync | null>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<HubSyncSummary | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState('');

  const load = useCallback(() => {
    api.hubs.local.syncStatus().then(s => { setInfo(s); setNow(Date.now()); }).catch(() => undefined);
  }, []);
  useEffect(() => {
    load();
    const timer = window.setInterval(load, REFRESH_MS);
    return () => window.clearInterval(timer);
  }, [load]);

  /** Every finished attempt in one locked file, for a flash drive. Only Clarriva can open it. */
  async function saveFile() {
    setSaving(true); setSaved('');
    try {
      const r = await api.hubs.local.resultsFile();
      const url = URL.createObjectURL(new Blob([r.content], { type: 'application/json' }));
      const link = document.createElement('a');
      link.href = url;
      link.download = r.filename;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      setSaved(`Saved ${r.attempts} finished attempt${r.attempts === 1 ? '' : 's'} as ${r.filename}. `
        + 'Copy it to a flash drive and upload it in Clarriva: Settings, Exam hubs.');
    } catch { /* request() already says why */ }
    setSaving(false);
  }

  async function markHandled(sessionId: string) {
    try { await api.hubs.local.handled(sessionId); } catch { /* request() already says why */ }
    load();
  }

  async function syncNow() {
    setBusy(true); setDone(null);
    try {
      const r = await api.hubs.local.syncNow();
      setInfo(r); setDone(r.summary); setNow(Date.now());
      onSynced?.();
    } catch { load(); /* request() already says why; the card shows the last error */ }
    setBusy(false);
  }

  if (!info) return null;
  if (!info.paired) {
    return (
      <p className="text-sm text-warning mb-5">
        This hub is not paired with a school yet, so it cannot sync.{' '}
        <Link href="/invigilator/pair/" className="text-brand underline underline-offset-2">Pair it now</Link>
      </p>
    );
  }
  const skew = info.clock_skew_seconds;
  const refused = done?.refused ?? [];
  return (
    <section className="bg-surface border border-line rounded p-4 mb-5" aria-label="Sync with Clarriva">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="text-sm space-y-0.5">
          <p className="font-semibold text-ink">Sync with Clarriva</p>
          <p className="text-muted">Last synced: <span className="text-ink">{ago(info.last_ok_at, now)}</span></p>
          <p className="text-muted">
            Results waiting to send: <span className="text-ink tabular-nums">{info.results_waiting}</span>
            {info.still_writing > 0 && <> · still writing: <span className="tabular-nums">{info.still_writing}</span></>}
          </p>
          <p className="text-muted">
            {info.auto_on
              ? `The hub also tries by itself every ${Math.round(info.auto_every_seconds / 60)} minutes when it has internet.`
              : 'Automatic sync is off on this hub: press Sync now when it has internet.'}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button onClick={syncNow} disabled={busy || info.syncing}>{busy || info.syncing ? 'Syncing…' : 'Sync now'}</Button>
          <Button variant="secondary" onClick={saveFile} disabled={saving}>{saving ? 'Saving…' : 'Save results to USB'}</Button>
        </div>
      </div>
      {done && <p role="status" className="text-sm text-success mt-3">{outcome(done)}.</p>}
      {saved && <p role="status" className="text-sm text-ink mt-3">{saved}</p>}
      {refused.length > 0 && (
        <ul className="text-xs text-warning mt-2 space-y-0.5">
          {refused.map((r, i) => <li key={i}>Not taken: {r.student}, {r.exam}. {r.reason}</li>)}
        </ul>
      )}
      {info.needs_attention.length > 0 && (
        <div className="mt-3 border border-warning rounded p-3 text-sm" role="region" aria-label="Results that need attention">
          <p className="text-ink font-medium">Clarriva will not take {info.needs_attention.length === 1 ? 'this result' : 'these results'}</p>
          <p className="text-xs text-muted mb-2">
            It is tried again at every sync. Put it right in Clarriva, or mark it handled once it is dealt with: it
            then stops being sent. It stays in the USB results file.
          </p>
          <ul className="space-y-2">
            {info.needs_attention.map(r => (
              <li key={r.session_id} className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-ink">{r.student}, {r.exam}. <span className="text-muted">{r.reason}</span></span>
                <Button variant="secondary" onClick={() => markHandled(r.session_id)}>Mark as handled</Button>
              </li>
            ))}
          </ul>
        </div>
      )}
      {info.needs_attention.length === 0 && info.needs_attention_count > 0 && (
        <p className="text-sm text-warning mt-3">
          {info.needs_attention_count} result{info.needs_attention_count === 1 ? '' : 's'} need attention. Open this
          screen on the hub laptop to see which.
        </p>
      )}
      {!done && info.last_error && (
        <p className="text-sm text-danger mt-3">Last try failed: {info.last_error}</p>
      )}
      <p className="text-xs text-muted mt-2">
        Laptop clock: <span className="text-ink tabular-nums">{new Date(info.hub_time).toLocaleString(undefined, { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</span>
        {info.clock_checked_at
          ? <> · checked with Clarriva {ago(info.clock_checked_at, now)}</>
          : ' · not checked with Clarriva yet: check it against a phone. The laptop clock is the exam clock.'}
      </p>
      {info.clock_off && skew !== null && (
        <p role="alert" className="text-sm text-danger mt-3">
          This laptop&apos;s clock is {Math.round(Math.abs(skew) / 60)} minutes {skew > 0 ? 'ahead of' : 'behind'} Clarriva.
          Set the right time before the exam: the laptop clock is the exam clock.
        </p>
      )}
    </section>
  );
}
