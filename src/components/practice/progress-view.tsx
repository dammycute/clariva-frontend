'use client';

import Link from 'next/link';
import { attemptTitle, type Progress, type ScoreRow } from '@/lib/practice';
import { cn } from '@/lib/utils';

/** One score with a coloured bar: green from 70%, amber from 50%, red below. */
export function ScoreBar({ row, label }: { row: ScoreRow; label: string }) {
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

/**
 * A student's practice progress: weak topics, subjects, topics and recent results.
 * `own` is true on the student's own page (wording and links to their attempts).
 */
export function ProgressView({ data, own }: { data: Progress; own: boolean }) {
  if (data.subjects.length === 0) {
    return own ? (
      <p className="text-sm text-muted border-t border-line pt-6">
        Nothing yet. <Link href="/student/practice" className="text-brand hover:underline">Start practising</Link> and your scores will show here.
      </p>
    ) : <p className="text-sm text-muted border-t border-line pt-6">This student has not practised yet.</p>;
  }
  return (
    <div className="space-y-8">
      {data.weak_topics.length > 0 && (
        <section>
          <h2 className="text-[15px] font-semibold text-ink">{own ? 'Work on these' : 'Weak topics'}</h2>
          <p className="text-[13px] text-muted">Topics with less than half right.</p>
          <ul className="mt-2 border-t border-line">
            {data.weak_topics.map(t => <ScoreBar key={`${t.exam}${t.subject}${t.topic}`} row={t} label={`${t.subject}: ${t.topic}`} />)}
          </ul>
        </section>
      )}
      <section>
        <h2 className="text-[15px] font-semibold text-ink">Subjects</h2>
        <ul className="mt-2 border-t border-line">
          {data.subjects.map(s => <ScoreBar key={`${s.exam}${s.subject}`} row={s} label={`${s.exam.toUpperCase()} ${s.subject}`} />)}
        </ul>
      </section>
      <section>
        <h2 className="text-[15px] font-semibold text-ink">Topics</h2>
        <ul className="mt-2 border-t border-line">
          {data.topics.map(t => <ScoreBar key={`${t.exam}${t.subject}${t.topic}`} row={t} label={`${t.subject}: ${t.topic}`} />)}
        </ul>
      </section>
      {data.recent.length > 0 && (
        <section>
          <h2 className="text-[15px] font-semibold text-ink">Recent results</h2>
          <ul className="mt-2 border-t border-line">
            {data.recent.map(a => (
              <li key={a.id} className="py-3 border-b border-line flex items-center justify-between gap-3 text-sm">
                {own
                  ? <Link href={`/student/practice/${a.id}`} className="text-ink hover:underline truncate">{attemptTitle(a)}</Link>
                  : <span className="text-ink truncate">{attemptTitle(a)}</span>}
                <span className="text-muted shrink-0 tabular-nums">{a.score}/{a.total}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
