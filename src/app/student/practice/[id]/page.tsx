'use client';

import { use, useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { ApiError } from '@/lib/api';
import { practice, attemptTitle, type Attempt, type PracticeQuestion } from '@/lib/practice';
import { MathText } from '@/components/math-text';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

function clock(ms: number) {
  const s = Math.max(0, Math.floor(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

export default function PracticeRunPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [attempt, setAttempt] = useState<Attempt | null>(null);
  const [failed, setFailed] = useState('');
  const [index, setIndex] = useState(0);
  const [picked, setPicked] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [now, setNow] = useState(() => Date.now());

  const load = useCallback(() => {
    practice.get(id).then(setAttempt)
      .catch(err => setFailed(err instanceof ApiError ? err.message : 'We could not load this practice. Refresh to try again.'));
  }, [id]);
  useEffect(load, [load]);

  const mock = attempt?.mode === 'mock';
  const finished = Boolean(attempt?.finished_at);
  const endsAt = attempt?.ends_at ? new Date(attempt.ends_at).getTime() : null;

  // The mock clock. When it runs out, the server ends the mock; reload to show the result.
  useEffect(() => {
    if (!mock || finished || !endsAt) return;
    const t = setInterval(() => {
      setNow(Date.now());
      if (Date.now() > endsAt) { clearInterval(t); practice.finish(id).then(setAttempt).catch(load); }
    }, 1000);
    return () => clearInterval(t);
  }, [mock, finished, endsAt, id, load]);

  if (failed) return <p role="alert" className="text-sm text-danger">{failed}</p>;
  if (!attempt?.questions) return <div role="status" className="h-64 max-w-[760px] rounded bg-line animate-pulse" />;

  const questions = attempt.questions;
  const q = questions[index];
  if (!q) return <p className="text-sm text-muted">This practice has no questions.</p>;
  const revealed = q.answer !== undefined;
  const choice = q.your_choice ?? picked;

  const replace = (next: PracticeQuestion) =>
    setAttempt(a => a && { ...a, questions: a.questions!.map(x => (x.id === next.id ? { ...x, ...next } : x)) });

  async function answer(letter: string) {
    setError('');
    if (mock) {
      replace({ ...q, your_choice: letter });
      try { await practice.answer(id, q.id, letter); }
      catch (err) { setError(err instanceof ApiError ? err.message : 'Your answer was not saved. Check your connection and choose again.'); }
      return;
    }
    setPicked(letter);
  }

  async function check() {
    if (!picked) return;
    setBusy(true);
    setError('');
    try {
      replace(await practice.answer(id, q.id, picked) as PracticeQuestion);
      setPicked('');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not check your answer. Check your connection and try again.');
    } finally { setBusy(false); }
  }

  async function finish() {
    const open = questions.filter(x => !x.your_choice).length;
    if (mock && open && !window.confirm(`You have ${open} unanswered. Finish anyway?`)) return;
    setBusy(true);
    try {
      setAttempt(await practice.finish(id));
      setIndex(0);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not finish. Try again.');
    } finally { setBusy(false); }
  }

  const go = (i: number) => { setIndex(i); setPicked(''); setError(''); };
  const right = questions.filter(x => x.correct).length;
  const done = questions.filter(x => x.your_choice).length;

  return (
    <div className="max-w-[760px]">
      <header className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link href="/student/practice" className="text-[13px] text-muted hover:text-ink">← Past questions</Link>
          <h1 className="text-[18px] font-semibold text-ink leading-tight mt-1">{attemptTitle(attempt)}</h1>
          <p className="text-[13px] text-muted mt-0.5">
            {finished ? `Score: ${attempt.score}/${attempt.total}` : mock ? `${done} of ${questions.length} answered` : `${right} right of ${done} answered`}
          </p>
        </div>
        {mock && !finished && endsAt && (
          <div className={cn('text-lg font-semibold tabular-nums', endsAt - now < 5 * 60000 ? 'text-danger' : 'text-ink')}
            aria-live="polite" aria-label="Time left">{clock(endsAt - now)}</div>
        )}
      </header>

      <nav aria-label="Questions" className="flex flex-wrap gap-1.5 mb-5">
        {questions.map((x, i) => (
          <button key={x.id} type="button" onClick={() => go(i)} aria-current={i === index ? 'step' : undefined}
            className={cn('w-9 h-9 rounded text-[13px] border cursor-pointer',
              i === index ? 'border-brand ring-2 ring-brand' : 'border-line',
              x.correct === true ? 'bg-success/10 text-success' : x.correct === false ? 'bg-danger-soft text-danger'
                : x.your_choice ? 'bg-brand-soft text-brand' : 'bg-surface text-ink')}>
            {attempt.mode === 'year' && x.number ? x.number : i + 1}
          </button>
        ))}
      </nav>

      <article className="border border-line rounded bg-surface p-4 sm:p-5">
        <p className="text-[13px] text-muted mb-2">
          {q.year ? `${attempt.exam.toUpperCase()} ${q.year}, question ${q.number}` : `Question ${index + 1}`}{q.topic ? ` · ${q.topic}` : ''}
        </p>
        {q.passage && (q.passage.length > 300 ? (
          <section aria-label="Passage" className="mb-4 rounded border border-line bg-surface-2 p-3 sm:p-4">
            <h2 className="text-[13px] font-semibold text-ink mb-2">Read the passage</h2>
            <div className="max-h-72 overflow-y-auto pr-1">
              <MathText text={q.passage} className="block text-sm text-ink leading-relaxed" />
            </div>
          </section>
        ) : (
          <MathText text={q.passage} className="block mb-2 text-sm text-muted leading-relaxed" />
        ))}
        <MathText text={q.text} className="block text-[15px] text-ink leading-relaxed" />
        {q.figure && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={q.figure} alt="Diagram for this question" className="mt-3 max-w-full max-h-80 w-auto h-auto rounded border border-line bg-white" />
        )}

        <div role="radiogroup" aria-label="Options" className="mt-4 space-y-2">
          {Object.entries(q.options).map(([letter, text]) => {
            const isAnswer = revealed && q.answer === letter;
            const wrongPick = revealed && choice === letter && q.answer !== letter;
            return (
              <button key={letter} type="button" role="radio" aria-checked={choice === letter}
                disabled={revealed || finished || busy} onClick={() => answer(letter)}
                className={cn('w-full flex items-start gap-3 text-left px-3 py-2.5 rounded border text-sm min-h-11 cursor-pointer disabled:cursor-default',
                  isAnswer ? 'border-success bg-success/10' : wrongPick ? 'border-danger bg-danger-soft'
                    : choice === letter ? 'border-brand bg-brand-soft' : 'border-line hover:bg-surface-2')}>
                <span className="font-semibold text-muted w-4 shrink-0">{letter}</span>
                <MathText text={text} className="text-ink" />
              </button>
            );
          })}
        </div>

        {revealed && (
          <div className="mt-4 border-t border-line pt-4">
            <p className={cn('text-sm font-semibold', q.correct ? 'text-success' : 'text-danger')}>
              {q.correct ? 'Correct.' : q.your_choice ? `Not quite. The answer is ${q.answer}.` : `Not answered. The answer is ${q.answer}.`}
            </p>
            {q.explanation && <MathText text={q.explanation} className="block text-sm text-ink mt-2 leading-relaxed" />}
            <ReportLink question={q.id} />
          </div>
        )}

        {error && <p role="alert" className="text-sm text-danger mt-3">{error}</p>}

        <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
          <Button variant="secondary" onClick={() => go(index - 1)} disabled={index === 0}>Previous</Button>
          <div className="flex gap-2">
            {!mock && !revealed && !finished && <Button onClick={check} disabled={!picked || busy}>Check answer</Button>}
            {index < questions.length - 1
              ? <Button variant={!mock && !revealed && !finished ? 'secondary' : 'primary'} onClick={() => go(index + 1)}>Next</Button>
              : !finished && <Button onClick={finish} disabled={busy}>Finish</Button>}
          </div>
        </div>
      </article>

      {!finished && index < questions.length - 1 && (
        <div className="mt-4 text-right">
          <button type="button" onClick={finish} className="text-sm text-muted hover:text-ink underline-offset-2 hover:underline cursor-pointer">
            Finish now
          </button>
        </div>
      )}
    </div>
  );
}

function ReportLink({ question }: { question: string }) {
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState('');
  const [sent, setSent] = useState('');

  if (sent) return <p className="text-[13px] text-muted mt-3">{sent}</p>;
  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className="text-[13px] text-muted hover:text-ink underline mt-3 cursor-pointer">
        Report a wrong answer or explanation
      </button>
    );
  }
  return (
    <form className="mt-3 space-y-2" onSubmit={async e => {
      e.preventDefault();
      try { await practice.report(question, note); setSent('Thank you. Our team will check it.'); }
      catch (err) { setSent(err instanceof ApiError ? err.message : 'Could not send. Try again later.'); }
    }}>
      <label htmlFor={`report-${question}`} className="block text-[13px] text-ink">What looks wrong?</label>
      <textarea id={`report-${question}`} value={note} onChange={e => setNote(e.target.value)} maxLength={500} rows={2}
        className="w-full rounded border border-line bg-surface px-3 py-2 text-sm text-ink" />
      <Button type="submit" variant="secondary" disabled={!note.trim()}>Send</Button>
    </form>
  );
}
