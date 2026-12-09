'use client';

import { useCallback, useEffect, useState } from 'react';
import { Check, ChevronDown, ChevronUp, FileUp, Trash2 } from 'lucide-react';
import { bank, BANK_SUBJECTS, type BankPaper, type BankQuestion, type BankUploadReport } from '@/lib/practice';

const FIELD = 'h-10 px-3 rounded border border-line bg-surface text-sm text-ink';
const BUTTON = 'h-10 px-4 rounded text-sm font-medium cursor-pointer disabled:opacity-50 inline-flex items-center gap-1.5';
const LETTERS = ['A', 'B', 'C', 'D', 'E'];
const THIS_YEAR = new Date().getFullYear();

export default function QuestionBankPage() {
  const [papers, setPapers] = useState<BankPaper[]>([]);
  const [rows, setRows] = useState<BankQuestion[]>([]);
  const [count, setCount] = useState(0);
  const [exam, setExam] = useState('');
  const [subject, setSubject] = useState('');
  const [year, setYear] = useState('');
  const [status, setStatus] = useState('draft');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    const q = new URLSearchParams({ page_size: '50' });
    if (exam) q.set('exam', exam);
    if (subject) q.set('subject', subject);
    if (year) q.set('year', year);
    if (status) q.set('status', status);
    try {
      const [list, summary] = await Promise.all([bank.list(q.toString()), bank.papers()]);
      setRows(list.results); setCount(list.count); setPapers(summary); setError('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load the questions.');
    } finally { setLoading(false); }
  }, [exam, subject, year, status]);

  useEffect(() => { load(); }, [load]);

  const drafts = papers.reduce((sum, p) => sum + p.drafts, 0);
  const total = papers.reduce((sum, p) => sum + p.total, 0);

  return (
    <div className="max-w-[1000px]">
      <header className="mb-5">
        <h1 className="text-[22px] font-semibold text-ink leading-tight">Past questions bank</h1>
        <p className="text-[13px] text-muted mt-1">
          {total} questions in the shared bank · {drafts} waiting for a check. Every centre sees the published ones.
        </p>
      </header>

      <Upload onDone={load} />

      <div className="flex flex-wrap gap-3 my-5">
        <select aria-label="Exam" value={exam} onChange={e => setExam(e.target.value)} className={FIELD}>
          <option value="">All exams</option><option value="waec">WAEC</option><option value="jamb">JAMB</option>
        </select>
        <select aria-label="Subject" value={subject} onChange={e => setSubject(e.target.value)} className={FIELD}>
          <option value="">All subjects</option>
          {BANK_SUBJECTS.map(s => <option key={s}>{s}</option>)}
        </select>
        <input aria-label="Year" value={year} onChange={e => setYear(e.target.value.replace(/\D/g, '').slice(0, 4))}
          placeholder="Year" inputMode="numeric" className={`${FIELD} w-24`} />
        <select aria-label="Status" value={status} onChange={e => setStatus(e.target.value)} className={FIELD}>
          <option value="draft">Waiting for a check</option><option value="published">Published</option><option value="">All</option>
        </select>
      </div>

      {error && <div role="alert" className="mb-4 text-sm text-danger bg-danger-soft border border-danger/30 rounded px-3 py-2">{error}</div>}
      {loading ? <p className="text-sm text-muted">Loading…</p> : rows.length === 0 ? (
        <p className="text-sm text-muted">No questions here.</p>
      ) : (
        <>
          <p className="text-[12px] text-muted mb-2">Showing {rows.length} of {count}.</p>
          <ul className="space-y-2">
            {rows.map(q => <Row key={q.id} q={q} onChange={load} />)}
          </ul>
        </>
      )}
    </div>
  );
}

function Upload({ onDone }: { onDone: () => void }) {
  const [exam, setExam] = useState('waec');
  const [subject, setSubject] = useState('');
  const [year, setYear] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [fileKey, setFileKey] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [report, setReport] = useState<BankUploadReport | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!file || !subject || !year) { setError('Pick the subject, the year and a PDF file.'); return; }
    setBusy(true); setError(''); setReport(null);
    const form = new FormData();
    form.set('exam', exam); form.set('subject', subject); form.set('year', year); form.set('file', file);
    try {
      setReport(await bank.upload(form));
      setFile(null);
      setFileKey(k => k + 1);
      onDone();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'The upload failed.');
    } finally { setBusy(false); }
  }

  return (
    <section className="border border-line rounded-lg bg-surface p-4">
      <h2 className="text-[15px] font-semibold text-ink mb-1">Upload a past paper (PDF)</h2>
      <p className="text-[12.5px] text-muted mb-3">
        Questions, options, pictures and an answer key are read from the PDF. This works for PDFs with real text, not scans.
        Everything is saved as a draft. Check each one, set the answer if it is missing, then publish.
      </p>
      <form onSubmit={submit} className="flex flex-wrap items-end gap-3">
        <select aria-label="Exam" value={exam} onChange={e => setExam(e.target.value)} className={FIELD}>
          <option value="waec">WAEC</option><option value="jamb">JAMB</option>
        </select>
        <select aria-label="Subject" value={subject} onChange={e => setSubject(e.target.value)} className={FIELD}>
          <option value="">Subject…</option>
          {BANK_SUBJECTS.map(s => <option key={s}>{s}</option>)}
        </select>
        <input aria-label="Year" value={year} onChange={e => setYear(e.target.value.replace(/\D/g, '').slice(0, 4))}
          placeholder={`Year, e.g. ${THIS_YEAR - 1}`} inputMode="numeric" className={`${FIELD} w-40`} />
        <input key={fileKey} type="file" accept="application/pdf,.pdf" aria-label="PDF file"
          onChange={e => setFile(e.target.files?.[0] ?? null)} className="text-sm text-ink max-w-[240px]" />
        <button disabled={busy} className={`${BUTTON} bg-brand text-brand-ink hover:opacity-90`}>
          <FileUp size={15} />{busy ? 'Reading the PDF…' : 'Upload'}
        </button>
      </form>
      {error && <p role="alert" className="mt-3 text-sm text-danger">{error}</p>}
      {report && (
        <div role="status" className="mt-3 text-sm text-ink bg-success/10 border border-success/30 rounded px-3 py-2">
          Found {report.found} questions and saved {report.saved} as drafts.
          {report.answer_key ? ' The answer key was read.' : ' No answer key was found: set each answer yourself.'}
          {report.with_picture > 0 && ` ${report.with_picture} have a picture.`}
          {report.kept_published > 0 && ` ${report.kept_published} already published, left as they are.`}
          {report.pictures_lost > 0 && ` ${report.pictures_lost} pictures could not be saved (picture storage is not set up).`}
          {report.skipped_no_options > 0 && ` ${report.skipped_no_options} numbered items without options were skipped (essay questions).`}
        </div>
      )}
    </section>
  );
}

function Row({ q, onChange }: { q: BankQuestion; onChange: () => void }) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState(q);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const set = (patch: Partial<BankQuestion>) => setDraft(d => ({ ...d, ...patch }));
  const setOption = (letter: string, text: string) => set({ options: { ...draft.options, [letter]: text } });

  async function run(action: () => Promise<unknown>) {
    setBusy(true); setError('');
    try { await action(); onChange(); } catch (err) {
      setError(err instanceof Error ? err.message : 'That did not work.');
    } finally { setBusy(false); }
  }
  const save = () => bank.save(q.id, {
    text: draft.text, options: draft.options, answer: draft.answer, topic: draft.topic, explanation: draft.explanation,
  });

  return (
    <li className="border border-line rounded-lg bg-surface">
      <button onClick={() => setOpen(!open)} className="w-full text-left p-3 flex items-start gap-3 cursor-pointer">
        <span className="text-[12px] text-muted w-28 shrink-0">{q.exam.toUpperCase()} {q.year} · Q{q.number}<br />{q.subject}</span>
        <span className="flex-1 min-w-0">
          <span className="block text-sm text-ink line-clamp-2">{q.text || '(no text)'}</span>
          {q.problem && <span className="block text-[12px] text-warning mt-1">{q.problem}</span>}
        </span>
        <span className={`text-[11px] px-2 py-0.5 rounded-full ${q.status === 'published' ? 'bg-success/10 text-success' : 'bg-warning/10 text-warning'}`}>
          {q.status === 'published' ? 'Published' : 'Draft'}
        </span>
        {open ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
      </button>
      {open && (
        <div className="border-t border-line p-3 space-y-3">
          {q.figure_url && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={q.figure_url} alt={`Picture for question ${q.number}`} className="max-h-72 rounded border border-line bg-white" />
          )}
          <label className="block text-[12px] text-muted">Question
            <textarea value={draft.text} onChange={e => set({ text: e.target.value })} rows={3}
              className="mt-1 w-full rounded border border-line bg-surface p-2 text-sm text-ink" />
          </label>
          <div className="grid sm:grid-cols-2 gap-2">
            {LETTERS.map(letter => (
              <label key={letter} className="flex items-center gap-2 text-[12px] text-muted">
                <span className="w-4">{letter}</span>
                <input value={draft.options[letter] ?? ''} onChange={e => setOption(letter, e.target.value)}
                  className="flex-1 h-9 px-2 rounded border border-line bg-surface text-sm text-ink" />
              </label>
            ))}
          </div>
          <div className="flex flex-wrap gap-3">
            <label className="text-[12px] text-muted">Right answer
              <select value={draft.answer} onChange={e => set({ answer: e.target.value })} className={`${FIELD} ml-2`}>
                <option value="">Not set</option>
                {LETTERS.filter(l => draft.options[l]).map(l => <option key={l}>{l}</option>)}
              </select>
            </label>
            <label className="text-[12px] text-muted flex-1 min-w-[200px]">Topic
              <input value={draft.topic} onChange={e => set({ topic: e.target.value })}
                className="ml-2 h-10 px-3 rounded border border-line bg-surface text-sm text-ink w-[70%]" />
            </label>
          </div>
          <label className="block text-[12px] text-muted">Explanation (optional)
            <textarea value={draft.explanation} onChange={e => set({ explanation: e.target.value })} rows={2}
              className="mt-1 w-full rounded border border-line bg-surface p-2 text-sm text-ink" />
          </label>
          {error && <p role="alert" className="text-sm text-danger">{error}</p>}
          <div className="flex flex-wrap gap-2">
            <button disabled={busy} onClick={() => run(save)} className={`${BUTTON} border border-line text-ink hover:bg-surface-2`}>Save</button>
            {q.status === 'draft' && (
              <button disabled={busy} onClick={() => run(async () => { await save(); await bank.publish(q.id); })}
                className={`${BUTTON} bg-brand text-brand-ink hover:opacity-90`}><Check size={15} />Save and publish</button>
            )}
            <button disabled={busy} onClick={() => { if (confirm('Delete this question? This cannot be undone.')) run(() => bank.remove(q.id)); }}
              className={`${BUTTON} border border-danger/40 text-danger hover:bg-danger-soft ml-auto`}><Trash2 size={15} />Delete</button>
          </div>
        </div>
      )}
    </li>
  );
}
