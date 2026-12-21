'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { api, ApiError, type HubHealth } from '@/lib/api';

const REFRESH_MS = 15000;
const DOT: Record<HubHealth['level'], { label: string; dot: string }> = {
  green: { label: 'Good', dot: 'bg-success' },
  amber: { label: 'Check', dot: 'bg-warning' },
  red: { label: 'Fix now', dot: 'bg-danger' },
};

/** The hub's health on the laptop: each check has a dot (with a word, so colour is never the only sign) and one line on what to do. */
export function HealthPage() {
  const [health, setHealth] = useState<HubHealth | null>(null);
  const [problem, setProblem] = useState('');

  const load = useCallback(async () => {
    try {
      setHealth(await api.hubs.local.health());
      setProblem('');
    } catch (err) {
      setProblem(err instanceof ApiError && err.status === 403
        ? 'Open the health page on the hub laptop itself.' : 'Cannot reach the hub. Trying again…');
    }
  }, []);

  useEffect(() => {
    load();
    const timer = window.setInterval(load, REFRESH_MS);
    return () => window.clearInterval(timer);
  }, [load]);

  return (
    <div className="min-h-dvh bg-page">
      <header className="bg-surface border-b border-line px-5 py-3 flex items-center justify-between gap-3">
        <div>
          <p className="text-xs text-muted">Exam hub</p>
          <h1 className="text-lg font-semibold text-ink">Hub health</h1>
        </div>
        <Link href="/invigilator/" className="text-sm text-muted underline underline-offset-2">Invigilator screen</Link>
      </header>
      <main className="max-w-3xl mx-auto px-5 py-6 space-y-4">
        {problem && <p role="alert" className="text-sm text-danger">{problem}</p>}
        {!health && !problem && <p role="status" className="text-sm text-muted">Checking the hub…</p>}
        {health && (
          <>
            <p className="flex items-center gap-2 text-ink" role="status">
              <span aria-hidden className={`inline-block w-3 h-3 rounded-full ${DOT[health.level].dot}`} />
              <strong>{health.level === 'green' ? 'The hub is ready.' : health.level === 'amber' ? 'The hub works, but check the items below.' : 'Something needs fixing before an exam.'}</strong>
            </p>
            <ul className="bg-surface border border-line rounded divide-y divide-line">
              {health.items.map(item => (
                <li key={item.key} className="p-4 flex gap-3">
                  <span aria-hidden className={`mt-1.5 inline-block w-3 h-3 rounded-full shrink-0 ${DOT[item.level].dot}`} />
                  <div>
                    <p className="text-sm text-ink">
                      <span className="font-medium">{item.label}</span>: {item.value}
                      <span className="ml-2 text-xs text-muted">({DOT[item.level].label})</span>
                    </p>
                    {item.advice && <p className="text-[13px] text-muted mt-1">{item.advice}</p>}
                  </div>
                </li>
              ))}
            </ul>
            <p className="text-xs text-muted">Refreshes every 15 seconds.</p>
          </>
        )}
      </main>
    </div>
  );
}
