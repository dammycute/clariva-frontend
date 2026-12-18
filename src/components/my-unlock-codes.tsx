'use client';

import { useEffect, useState } from 'react';
import { api, type UnlockCode } from '@/lib/api';

const when = (iso: string) => new Date(iso).toLocaleString('en-NG', { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });

/**
 * The exam-hub unlock codes this person holds. Shows nothing when they hold none.
 * Each exam needs two people: the principal's code and the exam teacher's code, typed together on the hub.
 */
export function MyUnlockCodes() {
  const [codes, setCodes] = useState<UnlockCode[]>([]);
  const [shown, setShown] = useState(false);

  useEffect(() => { api.hubs.myCodes().then(r => setCodes(r.codes)).catch(() => undefined); }, []);
  if (codes.length === 0) return null;

  return (
    <section className="bg-surface border border-line rounded p-5 space-y-3">
      <h2 className="text-sm font-semibold text-ink">Exam hub unlock codes</h2>
      <p className="text-xs text-muted">
        On exam day, type your code on the hub laptop together with the other code holder. Keep it to yourself:
        nobody else should see it before the exam.
      </p>
      {!shown ? (
        <button type="button" onClick={() => setShown(true)} className="text-sm text-brand cursor-pointer">Show my codes</button>
      ) : (
        <ul className="divide-y divide-line">
          {codes.map(c => (
            <li key={`${c.exam_id}-${c.as}`} className="py-2">
              <p className="text-sm text-ink">{c.title}{c.start_time && <span className="text-muted"> · {when(c.start_time)}</span>}</p>
              <p className="text-xs text-muted">As {c.as}: <span className="font-mono text-base text-ink tracking-widest">{c.code}</span></p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
