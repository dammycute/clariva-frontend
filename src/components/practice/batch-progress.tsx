'use client';

import { useEffect, useState } from 'react';
import { ApiError } from '@/lib/api';
import { practice, type BatchProgress, type BatchSummary, type Progress } from '@/lib/practice';
import { ProgressView, ScoreBar } from '@/components/practice/progress-view';
import { cn } from '@/lib/utils';

const failure = (err: unknown, what: string) =>
  err instanceof ApiError ? err.message : `We could not load ${what}. Refresh to try again.`;

function lastSeen(when: string | null): string {
  if (!when) return 'Never';
  const days = Math.floor((Date.now() - new Date(when).getTime()) / 86_400_000);
  return days <= 0 ? 'Today' : days === 1 ? 'Yesterday' : `${days} days ago`;
}

/** Tutors and centre admins: how each batch is doing in past questions practice. */
export function BatchProgressScreen() {
  const [batches, setBatches] = useState<BatchSummary[] | null>(null);
  const [batchId, setBatchId] = useState('');
  const [batch, setBatch] = useState<BatchProgress | null>(null);
  const [student, setStudent] = useState<Progress | null>(null);
  const [failed, setFailed] = useState('');

  useEffect(() => {
    practice.batches().then(list => {
      setBatches(list);
      const first = list.find(b => b.students > 0) ?? list[0];
      if (first) setBatchId(first.id);
    }).catch(err => setFailed(failure(err, 'the batches')));
  }, []);

  useEffect(() => {
    if (!batchId) return;
    setBatch(null);
    setStudent(null);
    practice.batch(batchId).then(setBatch).catch(err => setFailed(failure(err, 'this batch')));
  }, [batchId]);

  const openStudent = (id: string) => {
    setFailed('');
    practice.progress(id).then(setStudent).catch(err => setFailed(failure(err, 'this student')));
  };

  return (
    <div className="max-w-[1000px]">
      <header className="mb-6">
        <h1 className="text-[22px] font-semibold text-ink leading-tight">Practice progress</h1>
        <p className="text-[13px] text-muted mt-1">
          How each batch is doing in past questions practice. Timed mocks count once they are finished.
        </p>
      </header>

      {failed && <p role="alert" className="text-sm text-danger mb-4">{failed}</p>}

      {!batches ? (!failed && <div role="status" className="h-48 rounded bg-line animate-pulse" />)
        : batches.length === 0 ? (
          <p className="text-sm text-muted border-t border-line pt-6">There are no batches yet. Add a batch and its students first.</p>
        ) : (
          <>
            <label className="block text-[13px] font-medium text-ink mb-1" htmlFor="batch">Batch</label>
            <select id="batch" value={batchId} onChange={e => setBatchId(e.target.value)}
              className="h-10 w-full max-w-sm rounded border border-line bg-surface px-3 text-sm text-ink">
              {batches.map(b => (
                <option key={b.id} value={b.id}>
                  {b.name} ({b.students} students, {b.active_this_week} practised this week)
                </option>
              ))}
            </select>

            {student ? (
              <section className="mt-6">
                <button type="button" onClick={() => setStudent(null)} className="text-[13px] text-muted hover:text-ink">
                  ← {batch?.batch.name ?? 'Batch'}
                </button>
                <h2 className="text-[18px] font-semibold text-ink mt-1 mb-4">{student.student.name}</h2>
                <ProgressView data={student} own={false} />
              </section>
            ) : !batch ? (!failed && <div role="status" className="mt-6 h-48 rounded bg-line animate-pulse" />) : (
              <div className="mt-6 space-y-8">
                {batch.weak_topics.length > 0 && (
                  <section>
                    <h2 className="text-[15px] font-semibold text-ink">Weak topics for the batch</h2>
                    <p className="text-[13px] text-muted">Topics where the batch got less than half right. Good ones to teach again.</p>
                    <ul className="mt-2 border-t border-line">
                      {batch.weak_topics.map(t => <ScoreBar key={`${t.exam}${t.subject}${t.topic}`} row={t} label={`${t.subject}: ${t.topic}`} />)}
                    </ul>
                  </section>
                )}
                {batch.subjects.length > 0 && (
                  <section>
                    <h2 className="text-[15px] font-semibold text-ink">Subjects</h2>
                    <ul className="mt-2 border-t border-line">
                      {batch.subjects.map(s => <ScoreBar key={`${s.exam}${s.subject}`} row={s} label={`${s.exam.toUpperCase()} ${s.subject}`} />)}
                    </ul>
                  </section>
                )}
                <section>
                  <h2 className="text-[15px] font-semibold text-ink">Students</h2>
                  {batch.students.length === 0 ? (
                    <p className="text-sm text-muted mt-2">No students in this batch yet.</p>
                  ) : (
                    <div className="mt-2 overflow-x-auto">
                      <table className="w-full text-sm">
                        <thead>
                          <tr className="text-left text-[12px] text-muted border-b border-line">
                            <th className="py-2 pr-3 font-medium">Student</th>
                            <th className="py-2 pr-3 font-medium text-right">Answered</th>
                            <th className="py-2 pr-3 font-medium text-right">Score</th>
                            <th className="py-2 pr-3 font-medium text-right">Finished</th>
                            <th className="py-2 font-medium">Last practised</th>
                          </tr>
                        </thead>
                        <tbody>
                          {batch.students.map(s => (
                            <tr key={s.id} className="border-b border-line">
                              <td className="py-2.5 pr-3">
                                <button type="button" onClick={() => openStudent(s.id)} className="text-ink hover:underline text-left">
                                  {s.name}
                                </button>
                                {s.admission_no && <span className="block text-[12px] text-muted">{s.admission_no}</span>}
                              </td>
                              <td className="py-2.5 pr-3 text-right tabular-nums">{s.answered}</td>
                              <td className={cn('py-2.5 pr-3 text-right tabular-nums',
                                s.answered === 0 ? 'text-muted' : s.percent >= 70 ? 'text-success' : s.percent >= 50 ? 'text-warning' : 'text-danger')}>
                                {s.answered === 0 ? '–' : `${s.percent}%`}
                              </td>
                              <td className="py-2.5 pr-3 text-right tabular-nums">{s.finished}</td>
                              <td className="py-2.5 text-muted">{lastSeen(s.last_active)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </section>
              </div>
            )}
          </>
        )}
    </div>
  );
}
