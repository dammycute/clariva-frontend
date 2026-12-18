'use client';

import { useRef, useState } from 'react';
import { api, type HubFileResult } from '@/lib/api';

const MAX_BYTES = 8 * 1024 * 1024;

/**
 * Upload a results file saved on one of the school's exam hubs (for a hub that could not get online, or a laptop
 * that broke before it synced). Clarriva checks the file came from this school's hub, opens it and marks the
 * answers. Uploading the same file twice, or after the hub synced, changes nothing.
 */
export function HubResultsUpload() {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<HubFileResult | null>(null);
  const [error, setError] = useState('');

  async function upload(file: File | undefined) {
    if (!file || busy) return;
    setBusy(true); setDone(null); setError('');
    try {
      if (file.size > MAX_BYTES) throw new Error('That file is too large to be a results file from an exam hub.');
      setDone(await api.hubs.uploadResultsFile(await file.text()));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'The file could not be uploaded.');
    }
    setBusy(false);
    if (input.current) input.current.value = '';
  }

  return (
    <section className="mt-6">
      <h3 className="text-sm font-semibold text-ink">Upload a results file</h3>
      <p className="text-xs text-muted mt-0.5 mb-3">
        If a hub cannot get online, press &ldquo;Save results to USB&rdquo; on its invigilator screen, then upload the file here from any
        computer. Only Clarriva can open it.
      </p>
      <label className={`inline-block px-3 py-2 rounded border border-line text-sm cursor-pointer hover:bg-surface-2 ${busy ? 'opacity-60 pointer-events-none' : ''}`}>
        {busy ? 'Uploading…' : 'Choose the results file'}
        <input ref={input} type="file" accept=".json,application/json" className="sr-only"
          onChange={e => upload(e.target.files?.[0])} />
      </label>
      {error && <p role="alert" className="text-sm text-danger mt-3">{error}</p>}
      {done && (
        <div role="status" className="text-sm mt-3 space-y-1">
          <p className="text-success">
            From {done.hub}: {done.saved} new result{done.saved === 1 ? '' : 's'} added
            {done.already_there > 0 && `, ${done.already_there} already in Clarriva`}.
          </p>
          {done.refused.map((r, i) => (
            <p key={i} className="text-xs text-warning">Not taken: {r.student}, {r.exam}. {r.reason}</p>
          ))}
        </div>
      )}
    </section>
  );
}
