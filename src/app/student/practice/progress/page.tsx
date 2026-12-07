'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ApiError } from '@/lib/api';
import { practice, attemptTitle, type Progress, type ScoreRow } from '@/lib/practice';
import { cn } from '@/lib/utils';

function Bar({ row, label }: { row: ScoreRow; label: string }) {
  return (
    <li className="py-3 border-b border-line">
      <div className="flex items-center justify-between gap-3 text-sm">
        <span className="text-ink truncate">{label}</span>
        <span className="text-muted shrink-0 tabular-nums">{row.right}/{row.answered} · {row.percent}%</span>
      </div>
      <div className="mt-1.5 h-2 rounded bg-surface-2 overflow-hidden" aria-hidden="true">
        <div className={cn('h-full rounded', row.percent >= 70 ? 'bg-success' : row.percent >= 50 ? 'bg-warning' : 'bg-danger')}
          style={{ width: `${row.percent}%` }} />
      </div>
    </li>
  );
}

export default function PracticeProgressPage() {
  const [data, setData] = useState<Progress | null>(null);
  const [failed, setFailed] = useState('');

  useEffect(() => {
    practice.progress().then(setData)
      .catch(err => setFailed(err instanceof ApiError ? err.message : 'We could not load your progress. Refresh to try again.'));
  }, []);

  return (
    <div className="max-w-[900px]">
      <header className="mb-6">
        <Link href="/student/practice" className="text-[13px] text-muted hover:text-ink">← Past questions</Link>
        <h1 className="text-[22px] font-semibold text-ink leading-tight mt-1">My progress</h1>
        <p className="text-[13px] text-muted mt-1">Your score in each subject and topic. Timed mocks count once they are finished.</p>
      </header>

      {failed ? <p role="alert" className="text-sm text-danger">{failed}</p>
        : !data ? <div role="status" className="h-48 rounded bg-line animate-pulse" />
        : data.subjects.length === 0 ? (
          <p className="text-sm text-muted border-t border-line pt-6">
            Nothing yet. <Link href="/student/practice" className="text-brand hover:underline">Start practising</Link> and your scores will show here.
          </p>
        ) : (
          <div className="space-y-8">
            {data.weak_topics.length > 0 && (
              <section>
                <h2 className="text-[15px] font-semibold text-ink">Work on these</h2>
                <p className="text-[13px] text-muted">Topics where you got less than half right.</p>
                <ul className="mt-2 border-t border-line">
                  {data.weak_topics.map(t => <Bar key={`${t.exam}${t.subject}${t.topic}`} row={t} label={`${t.subject}: ${t.topic}`} />)}
                </ul>
              </section>
            )}
            <section>
              <h2 className="text-[15px] font-semibold text-ink">Subjects</h2>
              <ul className="mt-2 border-t border-line">
                {data.subjects.map(s => <Bar key={`${s.exam}${s.subject}`} row={s} label={`${s.exam.toUpperCase()} ${s.subject}`} />)}
              </ul>
            </section>
            <section>
              <h2 className="text-[15px] font-semibold text-ink">Topics</h2>
              <ul className="mt-2 border-t border-line">
                {data.topics.map(t => <Bar key={`${t.exam}${t.subject}${t.topic}`} row={t} label={`${t.subject}: ${t.topic}`} />)}
              </ul>
            </section>
            {data.recent.length > 0 && (
              <section>
                <h2 className="text-[15px] font-semibold text-ink">Recent results</h2>
                <ul className="mt-2 border-t border-line">
                  {data.recent.map(a => (
                    <li key={a.id} className="py-3 border-b border-line flex items-center justify-between gap-3 text-sm">
                      <Link href={`/student/practice/${a.id}`} className="text-ink hover:underline truncate">{attemptTitle(a)}</Link>
                      <span className="text-muted shrink-0 tabular-nums">{a.score}/{a.total}</span>
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </div>
        )}
    </div>
  );
}
