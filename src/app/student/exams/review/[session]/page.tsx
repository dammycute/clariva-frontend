'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { api, ApiError, type ExamReview } from '@/lib/api';
import { MathText } from '@/components/math-text';
import { cn } from '@/lib/utils';

/** A student goes through a finished exam: their answer, the right answer and the explanation. */
export default function ExamReviewPage() {
  const session = useParams()?.session as string;
  const [data, setData] = useState<ExamReview | null>(null);
  const [failed, setFailed] = useState('');
  const [wrongOnly, setWrongOnly] = useState(false);

  useEffect(() => {
    api.examSessions.review(session).then(setData)
      .catch(err => setFailed(err instanceof ApiError ? err.message : 'We could not load your answers. Refresh to try again.'));
  }, [session]);

  const shown = data ? data.questions.filter(q => !wrongOnly || !q.correct) : [];
  const right = data ? data.questions.filter(q => q.correct).length : 0;

  return (
    <div className="max-w-[820px]">
      <header className="mb-6">
        <Link href="/student/exams" className="text-[13px] text-muted hover:text-ink">← Exams</Link>
        <h1 className="text-[22px] font-semibold text-ink leading-tight mt-1">{data?.exam ?? 'Your answers'}</h1>
        {data && <p className="text-[13px] text-muted mt-1">{right} of {data.questions.length} right.</p>}
      </header>

      {failed ? <p role="alert" className="text-sm text-danger">{failed}</p>
        : !data ? <div role="status" className="h-48 rounded bg-line animate-pulse" />
        : (
          <>
            <label className="flex items-center gap-2 text-sm mb-4 cursor-pointer">
              <input type="checkbox" className="accent-brand" checked={wrongOnly} onChange={e => setWrongOnly(e.target.checked)} />
              Show only the ones I got wrong
            </label>
            <ol className="space-y-4">
              {shown.map(q => (
                <li key={q.id} className="bg-surface border border-line rounded p-5">
                  <p className="text-[13px] text-muted mb-2">
                    Question {data.questions.indexOf(q) + 1}{q.section && ` · ${q.section}`} ·{' '}
                    <span className={q.correct ? 'text-success' : 'text-danger'}>{q.correct ? 'Right' : q.your_answer ? 'Wrong' : 'Not answered'}</span>
                  </p>
                  <div className="text-[15px] text-ink leading-relaxed whitespace-pre-wrap"><MathText text={q.body} /></div>
                  {q.image_url && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={q.image_url} alt="Picture for this question" className="max-w-full h-auto rounded border border-line mt-3" />
                  )}
                  {q.options && (
                    <ul className="mt-3 space-y-1.5">
                      {q.options.map((opt, i) => {
                        const isAnswer = opt === q.answer;
                        const isMine = opt === q.your_answer;
                        return (
                          <li key={i} className={cn('px-3 py-2 rounded border text-sm',
                            isAnswer ? 'border-success bg-success/10' : isMine ? 'border-danger bg-danger-soft' : 'border-line')}>
                            <span className="font-semibold mr-2">{String.fromCharCode(65 + i)}.</span><MathText text={opt} />
                            {isAnswer && <span className="ml-2 text-[12px] text-success">Right answer</span>}
                            {isMine && !isAnswer && <span className="ml-2 text-[12px] text-danger">Your answer</span>}
                          </li>
                        );
                      })}
                    </ul>
                  )}
                  {!q.options && (
                    <p className="text-sm mt-3">
                      Your answer: <span className="text-ink">{q.your_answer || '—'}</span> · Right answer: <span className="text-success">{q.answer}</span>
                    </p>
                  )}
                  {q.explanation && (
                    <div className="mt-3 text-sm text-ink bg-surface-2 rounded p-3">
                      <span className="font-medium">Why: </span><MathText text={q.explanation} />
                    </div>
                  )}
                </li>
              ))}
            </ol>
          </>
        )}
    </div>
  );
}
