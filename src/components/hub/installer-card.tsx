'use client';

import { useEffect, useState } from 'react';
import { api, type HubInstaller } from '@/lib/api';

const megabytes = (bytes: number) => `${(bytes / 1024 / 1024).toFixed(1)} MB`;

/**
 * Download of the hub app for a school laptop. The file is private: the link is made when you press Download
 * and stops working after a few minutes, so it is never shown on the page.
 */
export function HubInstallerCard() {
  const [info, setInfo] = useState<HubInstaller | null | undefined>(undefined);   // undefined = loading, null = none
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api.hubs.installer().then(setInfo).catch(() => setInfo(null));
  }, []);

  async function download() {
    if (busy) return;
    setBusy(true);
    try {
      const fresh = await api.hubs.installer();
      const a = document.createElement('a');
      a.href = fresh.url; a.rel = 'noopener'; a.download = fresh.filename;
      document.body.appendChild(a); a.click(); a.remove();
    } catch { /* request() already says why */ }
    setBusy(false);
  }

  return (
    <section aria-labelledby="hub-installer" className="border border-line rounded p-4 mb-5">
      <h3 id="hub-installer" className="text-sm font-semibold text-ink">Hub app for the school laptop</h3>
      {info === undefined && <p className="text-xs text-muted mt-1">Checking for the installer…</p>}
      {info === null && (
        <p className="text-xs text-muted mt-1">The hub app is not ready to download yet. Ask Clarriva support.</p>
      )}
      {info && (
        <>
          <p className="text-xs text-muted mt-1">Version {info.version} · {megabytes(info.size)} · Windows 10 or 11 (64-bit)</p>
          <button type="button" disabled={busy} onClick={download}
            className="mt-3 text-sm px-4 py-2.5 rounded bg-brand text-brand-ink hover:opacity-90 disabled:opacity-50 cursor-pointer min-h-[44px]">
            Download the hub app
          </button>
          <p className="text-xs text-muted mt-3">SHA-256 of the file (to check it was not changed):</p>
          <p className="text-xs text-ink break-all select-all font-mono">{info.sha256}</p>
        </>
      )}
      <h4 className="text-xs font-semibold text-ink mt-4 mb-1">How to install</h4>
      <ol className="list-decimal pl-5 text-xs text-muted space-y-1">
        <li>Download the file onto the school laptop and open it.</li>
        <li>
          Windows may show a blue box, &quot;Windows protected your PC&quot;. This is because the app is not signed yet.
          Click <b>More info</b>, then <b>Run anyway</b>.
        </li>
        <li>Follow the steps and let the installer finish. It does not need the internet to run exams.</li>
        <li>Add the laptop below, then type its pairing code into the hub app.</li>
        <li>To be sure the file is the real one, its SHA-256 should match the number above.</li>
      </ol>
    </section>
  );
}
