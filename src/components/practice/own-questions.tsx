'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import { ApiError } from '@/lib/api';
import { ownQuestions, practice, type OwnQuestion, type OwnQuestionInput, type Paper } from '@/lib/practice';
import { useAsk } from '@/components/ask';
import { MathText } from '@/components/math-text';
import { Button } from '@/components/ui/button';
import { Modal } from '@/components/ui/modal';
import { TextField } from '@/components/ui/text-field';
import { cn } from '@/lib/utils';

const EXAMS = [{ value: 'waec', label: 'WAEC' }, { value: 'jamb', label: 'JAMB' }, { value: 'neco', label: 'NECO' }];
const LETTERS = ['A', 'B', 'C', 'D', 'E'];
const field = 'w-full h-11 px-3 rounded border border-line bg-surface text-sm text-ink outline-none focus:border-brand';
const area = 'w-full px-3 py-2 rounded border border-line bg-surface text-sm text-ink outline-none focus:border-brand';

/** Tutors and centre admins write their own questions. Only their centre's students practise them. */
export function OwnQuestionsScreen() {
  const { confirm } = useAsk();
  const [list, setList] = useState<OwnQuestion[] | null>(null);
  const [papers, setPapers] = useState<Paper[]>([]);
  const [failed, setFailed] = useState('');
  const [filter, setFilter] = useState({ exam: '', subject: '', search: '' });
  const [editing, setEditing] = useState<OwnQuestion | 'new' | null>(null);

  const load = useCallback(() => {
    const params = Object.fromEntries(Object.entries(filter).filter(([, v]) => v.trim()));
    ownQuestions.list(params).then(r => setList(r.results))
      .catch(err => setFailed(err instanceof ApiError ? err.message : 'We could not load your questions. Refresh to try again.'));
  }, [filter]);
  useEffect(load, [load]);
  useEffect(() => { practice.catalog().then(setPapers).catch(() => {}); }, []);

  const subjects = useMemo(() => [...new Set(papers.map(p => p.subject))].sort(), [papers]);

  async function remove(q: OwnQuestion) {
    if (!(await confirm({ title: 'Delete this question?', tone: 'danger', confirmLabel: 'Delete',
      message: 'Students will not see it again, and their answers to it are removed from their progress.' }))) return;
    try { await ownQuestions.remove(q.id); toast.success('Question deleted.'); load(); } catch { /* shown */ }
  }

  return (
    <div className="max-w-[960px]">
      <header className="mb-6 flex items-start justify-between gap-4">
        <div>
          <h1 className="text-[22px] font-semibold text-ink leading-tight">Our questions</h1>
          <p className="text-[13px] text-muted mt-1">
            Add your own questions. Only your students see them, next to the past questions in practice and when you build a mock.
          </p>
        </div>
        <Button onClick={() => setEditing('new')}>Add a question</Button>
      </header>

      <div className="mb-4 grid grid-cols-1 sm:grid-cols-3 gap-3">
        <select aria-label="Exam" value={filter.exam} onChange={e => setFilter({ ...filter, exam: e.target.value })} className={field}>
          <option value="">All exams</option>
          {EXAMS.map(x => <option key={x.value} value={x.value}>{x.label}</option>)}
        </select>
        <input aria-label="Subject" list="own-subjects" placeholder="All subjects" value={filter.subject}
          onChange={e => setFilter({ ...filter, subject: e.target.value })} className={field} />
        <input aria-label="Search" type="search" placeholder="Search question or topic" value={filter.search}
          onChange={e => setFilter({ ...filter, search: e.target.value })} className={field} />
        <datalist id="own-subjects">{subjects.map(s => <option key={s} value={s} />)}</datalist>
      </div>

      {failed ? <p role="alert" className="text-sm text-danger">{failed}</p>
        : list === null ? <p className="text-sm text-muted">Loading…</p>
        : list.length === 0 ? (
          <div className="rounded border border-line bg-surface p-8 text-center">
            <p className="text-sm text-ink font-medium">No questions yet</p>
            <p className="text-[13px] text-muted mt-1">Add questions from your own notes and tests. Students get them when they practise that subject.</p>
          </div>
        ) : (
          <ul className="space-y-2">
            {list.map(q => (
              <li key={q.id} className="rounded border border-line bg-surface p-4">
                <div className="flex items-start justify-between gap-4">
                  <div className="min-w-0">
                    <p className="text-[12px] text-muted mb-1">
                      {q.exam.toUpperCase()} · {q.subject}{q.topic ? ` · ${q.topic}` : ''}{q.year ? ` · ${q.year}` : ''}
                      <span className={cn('ml-2 px-1.5 py-0.5 rounded text-[11px] font-medium',
                        q.status === 'published' ? 'bg-brand/10 text-brand' : 'bg-surface-2 text-muted')}>
                        {q.status === 'published' ? 'Published' : 'Draft'}
                      </span>
                    </p>
                    <MathText text={q.text} className="text-sm text-ink line-clamp-2" />
                    <p className="text-[12px] text-muted mt-1">Answer: {q.answer}</p>
                  </div>
                  <div className="flex gap-1 shrink-0">
                    <Button variant="secondary" className="h-9" onClick={() => setEditing(q)}>Edit</Button>
                    <Button variant="ghost" className="h-9" onClick={() => remove(q)}>Delete</Button>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}

      {editing && (
        <QuestionForm question={editing === 'new' ? null : editing} papers={papers} subjects={subjects}
          onClose={() => setEditing(null)} onSaved={() => { setEditing(null); load(); }} />
      )}
    </div>
  );
}

function QuestionForm({ question, papers, subjects, onClose, onSaved }: {
  question: OwnQuestion | null; papers: Paper[]; subjects: string[]; onClose: () => void; onSaved: () => void;
}) {
  const [form, setForm] = useState(() => ({
    exam: question?.exam ?? 'waec', subject: question?.subject ?? '', topic: question?.topic ?? '',
    year: question?.year ? String(question.year) : '', text: question?.text ?? '', passage: question?.passage ?? '',
    options: LETTERS.map(l => question?.options[l] ?? ''), answer: question?.answer ?? '',
    explanation: question?.explanation ?? '', publish: question ? question.status === 'published' : true,
  }));
  const [saving, setSaving] = useState(false);
  const topics = papers.find(p => p.exam === form.exam && p.subject === form.subject)?.topics.map(t => t.topic) ?? [];
  const filled = form.options.map((o, i) => (o.trim() ? LETTERS[i] : '')).filter(Boolean);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!filled.includes(form.answer)) { toast.error('Pick the right answer from the options you filled.'); return; }
    const body: OwnQuestionInput = {
      exam: form.exam, subject: form.subject.trim(), topic: form.topic.trim(), year: form.year ? parseInt(form.year, 10) : null,
      text: form.text, passage: form.passage, answer: form.answer, explanation: form.explanation,
      options: Object.fromEntries(form.options.map((o, i) => [LETTERS[i], o]).filter(([, o]) => o.trim())),
      status: form.publish ? 'published' : 'draft',
    };
    setSaving(true);
    try {
      await (question ? ownQuestions.update(question.id, body) : ownQuestions.create(body));
      toast.success(form.publish ? 'Saved. Your students can practise it now.' : 'Saved as a draft.');
      onSaved();
    } catch { /* shown */ }
    finally { setSaving(false); }
  }

  return (
    <Modal title={question ? 'Edit question' : 'Add a question'} onClose={onClose} width={640}>
      <form onSubmit={save} className="p-5 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label htmlFor="oq-exam" className="block text-sm font-medium text-ink mb-1.5">Exam</label>
            <select id="oq-exam" value={form.exam} onChange={e => setForm({ ...form, exam: e.target.value })} className={field}>
              {EXAMS.map(x => <option key={x.value} value={x.value}>{x.label}</option>)}
            </select>
          </div>
          <TextField id="oq-subject" label="Subject" required list="oq-subjects" value={form.subject}
            onChange={e => setForm({ ...form, subject: e.target.value })} />
          <TextField id="oq-year" label="Year (optional)" type="number" min={1980} max={2100} value={form.year}
            onChange={e => setForm({ ...form, year: e.target.value })} />
        </div>
        <datalist id="oq-subjects">{subjects.map(s => <option key={s} value={s} />)}</datalist>
        <TextField id="oq-topic" label="Topic" list="oq-topics" value={form.topic}
          hint="Pick a topic from the list so students find it when they practise by topic."
          onChange={e => setForm({ ...form, topic: e.target.value })} />
        <datalist id="oq-topics">{topics.map(t => <option key={t} value={t} />)}</datalist>
        <div>
          <label htmlFor="oq-text" className="block text-sm font-medium text-ink mb-1.5">Question</label>
          <textarea id="oq-text" required rows={3} value={form.text} onChange={e => setForm({ ...form, text: e.target.value })} className={area} />
          <p className="text-[13px] text-muted mt-1">For maths, put it between $ signs, for example $x^2 + 3x$.</p>
        </div>
        <details open={!!form.passage}>
          <summary className="text-sm text-muted cursor-pointer">Add a passage or instruction (optional)</summary>
          <textarea aria-label="Passage" rows={3} value={form.passage} onChange={e => setForm({ ...form, passage: e.target.value })}
            className={cn(area, 'mt-2')} />
        </details>
        <fieldset>
          <legend className="block text-sm font-medium text-ink mb-1.5">Options (at least A and B)</legend>
          {form.options.map((opt, i) => (
            <div key={LETTERS[i]} className="flex items-center gap-2 mb-1.5">
              <span className="text-[13px] font-semibold text-muted w-5">{LETTERS[i]}.</span>
              <input aria-label={`Option ${LETTERS[i]}`} value={opt} required={i < 2}
                onChange={e => { const options = [...form.options]; options[i] = e.target.value; setForm({ ...form, options }); }}
                className="flex-1 h-10 px-3 rounded border border-line bg-surface text-sm text-ink outline-none focus:border-brand" />
            </div>
          ))}
        </fieldset>
        <div>
          <label htmlFor="oq-answer" className="block text-sm font-medium text-ink mb-1.5">Right answer</label>
          <select id="oq-answer" required value={form.answer} onChange={e => setForm({ ...form, answer: e.target.value })} className={field}>
            <option value="">Choose</option>
            {filled.map(l => <option key={l} value={l}>{l}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="oq-explanation" className="block text-sm font-medium text-ink mb-1.5">Explanation (optional)</label>
          <textarea id="oq-explanation" rows={2} value={form.explanation} onChange={e => setForm({ ...form, explanation: e.target.value })} className={area} />
          <p className="text-[13px] text-muted mt-1">Students see it after they answer.</p>
        </div>
        <label className="flex items-center gap-2 text-sm text-ink">
          <input type="checkbox" checked={form.publish} onChange={e => setForm({ ...form, publish: e.target.checked })} />
          Students can practise it now (untick to keep it as a draft)
        </label>
        <div className="flex justify-end gap-2 pt-2">
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" disabled={saving}>{saving ? 'Saving…' : 'Save'}</Button>
        </div>
      </form>
    </Modal>
  );
}
