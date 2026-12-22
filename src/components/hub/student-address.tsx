'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import QRCode from 'qrcode';
import { api, type HubAddresses } from '@/lib/api';

const bare = (a: string) => a.replace(/^http:\/\//, '');

/** A QR code drawn as one SVG path (no HTML from outside is injected). */
function Qr({ text }: { text: string }) {
  const d = useMemo(() => {
    const { modules } = QRCode.create(text, { errorCorrectionLevel: 'M' });
    const n = modules.size;
    let path = '';
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (modules.get(y, x)) path += `M${x + 4} ${y + 4}h1v1h-1z`;
    return { path, size: n + 8 };
  }, [text]);
  return (
    <svg role="img" aria-label={`QR code for ${bare(text)}`} viewBox={`0 0 ${d.size} ${d.size}`} className="w-44 h-44 bg-white rounded"
      shapeRendering="crispEdges">
      <path d={d.path} fill="#000" />
    </svg>
  );
}

/** Hub home: the one thing students need, large. Their address, the Wi-Fi to join, a QR code to scan, and a
 *  plain warning if Windows is keeping them out. (Nothing secret: anyone on the Wi-Fi can already see this.) */
export function StudentAddress() {
  const [info, setInfo] = useState<HubAddresses | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => { api.hubs.local.addresses().then(setInfo, () => setFailed(true)); }, []);

  if (failed) return <p role="alert" className="mb-5 text-sm text-danger">The hub did not answer. Check that Clarriva Hub is running.</p>;
  if (!info) return null;
  const [main, ...others] = info.addresses;
  return (
    <section aria-label="Student address" className="mb-5 bg-surface border border-line rounded-xl p-5">
      {info.firewall_allowed === false && (
        <p role="alert" className="mb-4 text-sm bg-warning/10 border border-warning/30 rounded px-3 py-2.5 text-ink">
          Students cannot reach this laptop: Windows Firewall is blocking them. Run the Clarriva Hub installer again and
          choose Yes when Windows asks. If that does not help, ask the school&apos;s IT person.
        </p>
      )}
      {main ? (
        <div className="flex flex-wrap items-center gap-6">
          <Qr text={main} />
          <div className="space-y-1 min-w-0">
            <p className="text-sm text-muted">Students: join {info.wifi ? <strong className="text-ink">{info.wifi}</strong> : 'the exam Wi-Fi'}, then open</p>
            <p className="text-3xl sm:text-4xl font-mono font-bold text-ink break-all">{bare(main)}</p>
            {others.length > 0 && (
              <p className="text-sm text-muted">If that does not open, try {others.map(bare).join(' or ')}</p>
            )}
            <Link href="/invigilator/sign/" className="inline-block pt-2 text-sm text-muted underline underline-offset-2">Room sign (print or show on a screen)</Link>
          </div>
        </div>
      ) : (
        <p className="text-sm text-ink">No Wi-Fi network found. Join the exam Wi-Fi on this laptop, then reload this page.</p>
      )}
    </section>
  );
}
