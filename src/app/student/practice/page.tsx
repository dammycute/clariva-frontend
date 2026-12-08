'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ApiError } from '@/lib/api';
import { practice, attemptTitle, MODE_LABELS, type Attempt, type Mode, type Paper } from '@/lib/practice';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

const field = 'h-11 w-full rounded border border-line bg-surface px-3 text-sm text-ink';

export default function PracticePage() {
  const router = useRouter();
  const [papers, setPapers] = useState<Paper[] | null>(null);
  const [recent, setRecent] = useState<Attempt[]>([]);
  const [failed, setFailed] = useState('');
  const [paperKey, setPaperKey] = useState('');
  const [mode, setMode] = useState<Mode>('year');
  const [year, setYear] = useState('');
  const [section, setSection] = useState('');
  const [topic, setTopic] = useState('');   // '' = every topic in the section
  const [error, setError] = useState('');
  const [starting, setStarting] = useState(false);

  useEffect(() => {
    practice.catalog().then(list => {
      setPapers(list);
      if (list[0]) setPaperKey(`${list[0].exam}|${list[0].subject}`);
    }).catch(err => setFailed(err instanceof ApiError ? err.message : 'We could not load the past questions. Refresh to try again.'));
    practice.recent().then(setRecent).catch(() => undefined);
  }, []);

  const paper = papers?.find(p => `${p.exam}|${p.subject}` === paperKey);
  const group = paper?.sections.find(g => g.section === section) ?? paper?.sections[0];

  async function start() {
    if (!paper) return;
    setError('');
    setStarting(true);
    try {
      const attempt = await practice.start({
        exam: paper.exam, subject: paper.subject, mode,
        ...(mode === 'year' ? { year: Number(year || paper.years[0]?.year) } : {}),
        ...(mode === 'topic' ? (topic ? { topic } : { section: group?.section }) : {}),
      });
      router.push(`/student/practice/${attempt.id}`);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not start. Check your connection and try again.');
      setStarting(false);
    }
  }

  return (
    <div className="max-w-[900px]">
      <header className="mb-6 flex items-end justify-between gap-4">
        <div>
          <h1 className="text-[22px] font-semibold text-ink leading-tight">Past questions</h1>
          <p className="text-[13px] text-muted mt-1">Practise real WAEC and JAMB questions. Every answer comes with an explanation.</p>
        </div>
        <Link href="/student/practice/progress" className="text-sm text-brand hover:underline shrink-0">My progress</Link>
      </header>

      {failed ? (
        <p role="alert" className="text-sm text-danger">{failed}</p>
      ) : papers === null ? (
        <div role="status" className="h-48 rounded bg-line animate-pulse" />
      ) : papers.length === 0 ? (
        <p className="text-sm text-muted border-t border-line pt-6">No past questions are ready yet.</p>
      ) : (
        <section className="border border-line rounded bg-surface p-4 sm:p-5 space-y-4">
          <div>
            <label htmlFor="paper" className="block text-sm font-medium text-ink mb-1.5">Exam and subject</label>
            <select id="paper" value={paperKey} onChange={e => { setPaperKey(e.target.value); setYear(''); setSection(''); setTopic(''); }} className={field}>
              {papers.map(p => (
                <option key={`${p.exam}|${p.subject}`} value={`${p.exam}|${p.subject}`}>
                  {p.exam_name} {p.subject} ({p.questions} questions)
                </option>
              ))}
            </select>
          </div>

          <fieldset>
            <legend className="block text-sm font-medium text-ink mb-1.5">How do you want to practise?</legend>
            <div className="grid grid-cols-3 gap-2">
              {(Object.keys(MODE_LABELS) as Mode[]).map(m => (
                <label key={m} className={cn(
                  'flex items-center justify-center min-h-11 px-2 rounded border text-sm cursor-pointer text-center has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-brand',
                  mode === m ? 'border-brand bg-brand-soft text-brand font-medium' : 'border-line text-ink hover:bg-surface-2',
                )}>
                  <input type="radio" name="mode" value={m} checked={mode === m} onChange={() => setMode(m)} className="sr-only" />
                  {MODE_LABELS[m]}
                </label>
              ))}
            </div>
          </fieldset>

          {paper && mode === 'year' && (
            <div>
              <label htmlFor="year" className="block text-sm font-medium text-ink mb-1.5">Year</label>
              <select id="year" value={year} onChange={e => setYear(e.target.value)} className={field}>
                {paper.years.map(y => <option key={y.year} value={y.year}>{y.year} ({y.questions} questions)</option>)}
              </select>
              <p className="text-[13px] text-muted mt-1.5">The whole paper in order. You see the answer after each question.</p>
            </div>
          )}
          {paper && group && mode === 'topic' && (
            <div className="space-y-4">
              <div>
                <label htmlFor="section" className="block text-sm font-medium text-ink mb-1.5">Syllabus section</label>
                <select id="section" value={group.section} onChange={e => { setSection(e.target.value); setTopic(''); }} className={field}>
                  {paper.sections.map(g => <option key={g.section} value={g.section}>{g.section} ({g.questions})</option>)}
                </select>
              </div>
              <div>
                <label htmlFor="topic" className="block text-sm font-medium text-ink mb-1.5">Topic</label>
                <select id="topic" value={topic} onChange={e => setTopic(e.target.value)} className={field}>
                  <option value="">All topics in this section ({group.questions})</option>
                  {group.topics.map(t => <option key={t.topic} value={t.topic}>{t.topic} ({t.questions})</option>)}
                </select>
                <p className="text-[13px] text-muted mt-1.5">Up to 20 questions from all years. You see the answer after each question.</p>
              </div>
            </div>
          )}
          {paper && mode === 'mock' && (
            <p className="text-[13px] text-muted">
              {Math.min(paper.mock.questions, paper.questions)} questions in {paper.mock.minutes} minutes, like the real exam.
              Answers and explanations show when you finish.
            </p>
          )}

          {error && <p role="alert" className="text-sm text-danger">{error}</p>}
          <Button onClick={start} disabled={starting || !paper} className="w-full sm:w-auto">
            {starting ? 'Starting…' : 'Start'}
          </Button>
        </section>
      )}

      {recent.length > 0 && (
        <section className="mt-8">
          <h2 className="text-[15px] font-semibold text-ink mb-2">Recent</h2>
          <ul className="border-t border-line">
            {recent.map(a => (
              <li key={a.id} className="py-3 border-b border-line flex items-center justify-between gap-4">
                <div className="min-w-0">
                  <div className="text-sm text-ink truncate">{attemptTitle(a)}</div>
                  <div className="text-[13px] text-muted">
                    {a.finished_at ? `Score ${a.score}/${a.total}` : 'Not finished'} · {new Date(a.started_at).toLocaleDateString('en-NG')}
                  </div>
                </div>
                <Link href={`/student/practice/${a.id}`} className="text-sm text-brand hover:underline shrink-0">
                  {a.finished_at ? 'Review' : 'Continue'}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
