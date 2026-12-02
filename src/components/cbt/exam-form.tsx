'use client';

import { useState } from 'react';
import toast from 'react-hot-toast';
import { api, type ExamChoice } from '@/lib/api';
import { Button } from '@/components/ui/button';
import { Modal } from '@/components/ui/modal';
import { TextField } from '@/components/ui/text-field';
import type { Exam } from './exam-list';

export interface GradingComponent { key: string; label: string; max: number; enabled?: boolean }
interface Subject { id: string; name: string; year_group: string | null }
interface Cls { id: string; name: string; year_group: string | null }

/** What a test or assignment is set as. The end-of-term exam is not taken on screen. */
export const KINDS = [
  { value: 'ca1', name: 'Test 1', about: 'The first test of the term.' },
  { value: 'ca2', name: 'Test 2', about: 'The second test of the term.' },
  { value: 'assignment', name: 'Assignment', about: 'Work set to be done and handed in on screen.' },
  { value: '', name: 'Practice', about: 'Students can practise. No marks go to the grade book.' },
] as const;
const LEGACY = { value: 'exam', name: 'End-of-term exam (set before)', about: 'Kept as it was. New ones cannot be made.' };
const TERMS = ['1st Term', '2nd Term', '3rd Term'];
const DEFAULT_MINUTES: Record<string, string> = { ca1: '30', ca2: '30', assignment: '45', '': '20' };

type Step = 'what' | 'who' | 'when' | 'check';
const STEPS: { id: Step; title: string }[] = [
  { id: 'what', title: 'What is it?' }, { id: 'who', title: 'Who is it for?' },
  { id: 'when', title: 'When and how?' }, { id: 'check', title: 'Check' },
];

export interface FormState {
  title: string; subject: string; classes: string[]; duration_mins: string; pass_mark: string;
  start_time: string; end_time: string; instructions: string; component: string | null;
  term: string; academic_year: string; release_mode: 'immediate' | 'on_release';
  shuffle_questions: boolean; shuffle_options: boolean; time_limit_enforced: boolean;
}

const blank = (): FormState => ({
  title: '', subject: '', classes: [], duration_mins: '30', pass_mark: '40', start_time: '', end_time: '',
  instructions: '', component: null, term: '', academic_year: '', release_mode: 'on_release',
  shuffle_questions: false, shuffle_options: false, time_limit_enforced: true,
});

const fromExam = (e: Exam): FormState => ({
  title: e.title, subject: e.subject || '', classes: e.classes || [], duration_mins: String(e.duration_mins),
  pass_mark: String(e.pass_mark), start_time: e.start_time ? e.start_time.slice(0, 16) : '',
  end_time: e.end_time ? e.end_time.slice(0, 16) : '', instructions: e.instructions || '',
  component: e.component ?? '', term: e.term || '', academic_year: e.academic_year || '',
  release_mode: e.release_mode, shuffle_questions: e.shuffle_questions, shuffle_options: e.shuffle_options,
  time_limit_enforced: e.time_limit_enforced,
});

const sameYear = (a: string | null, b: string | null) => (a ?? '').toLowerCase() === (b ?? '').toLowerCase();

/**
 * Set a test or an assignment in four short steps: what it is, who it is for, when and how, then a
 * check. It is always saved as a draft; questions are added next, and publishing happens there.
 */
export function ExamForm({ exam, subjects, classes, choices, componentsFor, term, year, onClose, onSaved }: {
  exam: Exam | null; subjects: Subject[]; classes: Cls[];
  /** What the server allows this person to set: subjects with the classes that take them (and they teach). */
  choices?: ExamChoice[];
  componentsFor: (subjectId: string | null | undefined) => GradingComponent[];
  term: string; year: string; onClose: () => void; onSaved: () => void;
}) {
  const [form, setForm] = useState<FormState>(exam ? fromExam(exam) : blank());
  const [step, setStep] = useState<Step>('what');
  const [saving, setSaving] = useState(false);
  const [titleTouched, setTitleTouched] = useState(Boolean(exam));
  const set = (patch: Partial<FormState>) => setForm(f => ({ ...f, ...patch }));

  const subject = subjects.find(s => s.id === form.subject)
    ?? (choices?.find(c => c.subject === form.subject) ? { id: form.subject, name: choices!.find(c => c.subject === form.subject)!.name, year_group: choices!.find(c => c.subject === form.subject)!.year_group } : undefined);
  const allowed = choices?.find(c => c.subject === form.subject)?.classes;
  const forClasses = allowed
    ? (classes.length ? classes.filter(c => allowed.some(a => a.id === c.id)) : allowed.map(a => ({ id: a.id, name: a.name, year_group: null })))
    : classes.filter(c => !subject || sameYear(c.year_group, subject.year_group));
  const kind = form.component === null ? undefined
    : [...KINDS, LEGACY].find(k => k.value === form.component);
  const scale = componentsFor(form.subject);
  const outOf = (key: string) => scale.find(g => g.key === key && g.enabled !== false)?.max;
  const schoolTerm = form.term || term;

  const suggestion = (s: Subject | undefined, k: typeof kind) =>
    [s?.year_group, s?.name, k?.name].filter(Boolean).join(' ') + (schoolTerm ? `, ${schoolTerm}` : '');

  function chooseKind(value: string) {
    set({
      component: value,
      ...(exam ? {} : { duration_mins: DEFAULT_MINUTES[value] ?? '30' }),
      ...(titleTouched ? {} : { title: suggestion(subject, KINDS.find(k => k.value === value)) }),
    });
  }

  function chooseSubject(id: string) {
    const s = subjects.find(x => x.id === id) ?? (choices?.find(c => c.subject === id)
      ? { id, name: choices!.find(c => c.subject === id)!.name, year_group: choices!.find(c => c.subject === id)!.year_group } : undefined);
    const offered = choices?.find(c => c.subject === id)?.classes.map(c => c.id);
    const mine = offered ?? classes.filter(c => s && sameYear(c.year_group, s.year_group)).map(c => c.id);
    set({ subject: id, classes: exam ? form.classes.filter(c => mine.includes(c)) : mine,
      ...(titleTouched ? {} : { title: suggestion(s, kind) }) });
  }

  const toggleClass = (id: string) =>
    set({ classes: form.classes.includes(id) ? form.classes.filter(c => c !== id) : [...form.classes, id] });

  const problem: Record<Step, string> = {
    what: form.component === null ? 'Choose what you are setting.' : '',
    who: !form.subject ? 'Choose a subject.' : form.classes.length === 0 ? 'Choose at least one class.' : !form.title.trim() ? 'Give it a name.' : '',
    when: !(parseInt(form.duration_mins, 10) >= 1) ? 'Time allowed must be at least 1 minute.' : '',
    check: '',
  };
  const index = STEPS.findIndex(s => s.id === step);
  const goNext = () => { if (!problem[step]) setStep(STEPS[index + 1].id); };

  async function save() {
    const firstBad = STEPS.find(s => problem[s.id]);
    if (firstBad) { setStep(firstBad.id); return; }
    setSaving(true);
    try {
      const payload = {
        title: form.title.trim(), subject: form.subject, classes: form.classes,
        duration_mins: parseInt(form.duration_mins, 10), pass_mark: parseInt(form.pass_mark, 10) || 0,
        start_time: form.start_time ? new Date(form.start_time).toISOString() : null,
        end_time: form.end_time ? new Date(form.end_time).toISOString() : null,
        instructions: form.instructions, component: form.component || null,
        term: form.component ? (form.term || null) : null,
        academic_year: form.component ? (form.academic_year || null) : null,
        release_mode: form.release_mode, shuffle_questions: form.shuffle_questions,
        shuffle_options: form.shuffle_options, time_limit_enforced: form.time_limit_enforced,
      };
      if (exam) await api.exams.update(exam.id, payload as never);
      else await api.exams.create(payload as never);
      toast.success(exam ? 'Saved.' : 'Saved as a draft. Open it to add the questions, then publish it.');
      onSaved();
      onClose();
    } catch { /* the server's reason is already shown */ }
    finally { setSaving(false); }
  }

  const options = exam?.component === 'exam' ? [...KINDS, LEGACY] : [...KINDS];

  return (
    <Modal title={exam ? 'Settings' : 'New test or assignment'} onClose={onClose} width={640} dismissible={false}>
      <div className="px-5 pb-5">
        <ol className="flex flex-wrap gap-x-4 gap-y-1 mb-4 text-[13px]" aria-label="Steps">
          {STEPS.map((s, i) => (
            <li key={s.id}>
              <button type="button" onClick={() => { if (i <= index || !STEPS.slice(0, i).some(p => problem[p.id])) setStep(s.id); }}
                aria-current={s.id === step ? 'step' : undefined}
                className={`cursor-pointer ${s.id === step ? 'font-semibold text-ink' : 'text-muted hover:text-ink'}`}>
                {i + 1}. {s.title}
              </button>
            </li>
          ))}
        </ol>

        {step === 'what' && (
          <fieldset>
            <legend className="text-sm font-medium text-ink mb-2">What are you setting?</legend>
            <div className="grid sm:grid-cols-2 gap-2.5">
              {options.map(o => {
                const max = o.value ? outOf(o.value) : undefined;
                const on = form.component === o.value;
                return (
                  <label key={o.name} className={`block rounded border p-3 cursor-pointer ${on ? 'border-brand bg-brand-soft' : 'border-line hover:bg-surface-2'}`}>
                    <input type="radio" name="exam-kind" className="sr-only" checked={on} onChange={() => chooseKind(o.value)} />
                    <span className="block text-sm font-semibold text-ink">{o.name}</span>
                    <span className="block text-[13px] text-muted mt-0.5">{o.about}</span>
                    {o.value && <span className="block text-[13px] text-muted mt-1">Counts towards the grade book{max ? `, out of ${max}` : ''}.</span>}
                  </label>
                );
              })}
            </div>
          </fieldset>
        )}

        {step === 'who' && (
          <div className="space-y-4">
            {choices ? (
              <fieldset>
                <legend className="block text-sm font-medium text-ink mb-1.5">Subject</legend>
                {choices.length === 0 ? (
                  <p className="text-[13px] text-muted">There is no subject you can set a test for yet. Ask your school admin to set who teaches what.</p>
                ) : (
                  <div className="grid sm:grid-cols-2 gap-2">
                    {choices.map(c => {
                      const on = form.subject === c.subject;
                      return (
                        <label key={c.subject} className={`block rounded border p-2.5 cursor-pointer ${on ? 'border-brand bg-brand-soft' : 'border-line hover:bg-surface-2'}`}>
                          <input type="radio" name="exam-subject" className="sr-only" checked={on} onChange={() => chooseSubject(c.subject)} />
                          <span className="block text-sm font-semibold text-ink">{c.name}{c.year_group ? ` (${c.year_group})` : ''}</span>
                          <span className="block text-[13px] text-muted">{c.classes.map(k => k.name).join(', ')}</span>
                        </label>
                      );
                    })}
                  </div>
                )}
              </fieldset>
            ) : (
            <div>
              <label htmlFor="exam-subject" className="block text-sm font-medium text-ink mb-1.5">Subject</label>
              <select id="exam-subject" value={form.subject} onChange={e => chooseSubject(e.target.value)}
                className="w-full h-11 px-3 rounded border border-line bg-surface text-sm text-ink outline-none focus:border-brand">
                <option value="">Choose a subject</option>
                {subjects.map(s => <option key={s.id} value={s.id}>{s.name}{s.year_group ? ` (${s.year_group})` : ''}</option>)}
              </select>
            </div>
            )}
            <fieldset>
              <legend className="block text-sm font-medium text-ink mb-1.5">Classes</legend>
              {!subject ? (
                <p className="text-[13px] text-muted">Choose a subject first. Only classes that take it are shown.</p>
              ) : forClasses.length === 0 ? (
                <p className="text-[13px] text-muted">There are no {subject.year_group} classes yet. Create the classes first.</p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {forClasses.map(c => (
                    <label key={c.id} className={`flex items-center gap-2 px-3 min-h-9 rounded border text-sm cursor-pointer ${
                      form.classes.includes(c.id) ? 'border-brand bg-brand-soft text-ink font-medium' : 'border-line text-ink hover:bg-surface-2'}`}>
                      <input type="checkbox" className="accent-brand" checked={form.classes.includes(c.id)} onChange={() => toggleClass(c.id)} />
                      {c.name}
                    </label>
                  ))}
                </div>
              )}
              <p className="text-[13px] text-muted mt-1.5">Only students in these classes can see and take it.</p>
            </fieldset>
            <TextField id="exam-title" label="Name students will see" value={form.title}
              onChange={e => { setTitleTouched(true); set({ title: e.target.value }); }} />
          </div>
        )}

        {step === 'when' && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <TextField id="exam-duration" label="Time allowed (minutes)" type="number" min={1} value={form.duration_mins}
                onChange={e => set({ duration_mins: e.target.value })} />
              <label className="flex items-end gap-2 pb-3 text-sm cursor-pointer">
                <input type="checkbox" className="accent-brand" checked={form.time_limit_enforced}
                  onChange={e => set({ time_limit_enforced: e.target.checked })} />
                Stop students when time is up
              </label>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <TextField id="exam-start" label="Opens at (optional)" type="datetime-local" value={form.start_time}
                onChange={e => set({ start_time: e.target.value })} />
              <TextField id="exam-end" label="Closes at (optional)" type="datetime-local" value={form.end_time}
                onChange={e => set({ end_time: e.target.value })} />
            </div>
            <p className="text-[13px] text-muted -mt-2">Leave both empty to open it by hand when you publish it.</p>
            <fieldset>
              <legend className="text-sm font-medium text-ink mb-1.5">When do students see their score?</legend>
              {([['on_release', 'Hold the scores until I release them (recommended)'], ['immediate', 'Show the score right after they finish']] as const).map(([value, label]) => (
                <label key={value} className="flex items-center gap-2 text-sm py-1 cursor-pointer">
                  <input type="radio" name="release" className="accent-brand" checked={form.release_mode === value} onChange={() => set({ release_mode: value })} />
                  {label}
                </label>
              ))}
              <p className="text-[13px] text-muted mt-1">Held scores also keep the grade book unchanged until you release them. A student always sees &ldquo;submitted&rdquo; straight away.</p>
            </fieldset>
            <details className="border border-line rounded p-3">
              <summary className="text-sm font-medium cursor-pointer">More options</summary>
              <div className="space-y-3 mt-3">
                <div className="grid grid-cols-3 gap-3">
                  <TextField id="exam-pass" label="Pass mark (%)" type="number" min={0} max={100} value={form.pass_mark}
                    onChange={e => set({ pass_mark: e.target.value })} />
                  <div>
                    <label htmlFor="exam-term" className="block text-sm font-medium text-ink mb-1.5">Term</label>
                    <select id="exam-term" value={form.term} onChange={e => set({ term: e.target.value })}
                      className="w-full h-11 px-3 rounded border border-line bg-surface text-sm text-ink outline-none focus:border-brand">
                      <option value="">{term ? `This term (${term})` : 'Current term'}</option>
                      {TERMS.map(t => <option key={t} value={t}>{t}</option>)}
                    </select>
                  </div>
                  <TextField id="exam-year" label="Academic year" placeholder={year || 'Current year'} value={form.academic_year}
                    onChange={e => set({ academic_year: e.target.value })} />
                </div>
                <div className="flex flex-wrap gap-x-5 gap-y-2 text-sm">
                  {([['shuffle_questions', 'Shuffle the questions'], ['shuffle_options', 'Shuffle the answer options']] as const).map(([key, label]) => (
                    <label key={key} className="flex items-center gap-2 cursor-pointer">
                      <input type="checkbox" className="accent-brand" checked={form[key]} onChange={e => set({ [key]: e.target.checked })} />
                      {label}
                    </label>
                  ))}
                </div>
                <div>
                  <label htmlFor="exam-instructions" className="block text-sm font-medium text-ink mb-1.5">Instructions for students</label>
                  <textarea id="exam-instructions" value={form.instructions} onChange={e => set({ instructions: e.target.value })} rows={3}
                    className="w-full px-3 py-2 rounded border border-line bg-surface text-sm text-ink outline-none focus:border-brand" />
                </div>
              </div>
            </details>
          </div>
        )}

        {step === 'check' && (
          <dl className="space-y-2 text-sm">
            <div><dt className="text-muted text-[13px]">Name</dt><dd className="text-ink font-medium">{form.title}</dd></div>
            <div><dt className="text-muted text-[13px]">It is</dt><dd>{kind?.name}{form.component && outOf(form.component) ? `, counts towards the grade book out of ${outOf(form.component)}` : kind && !form.component ? ', no marks go to the grade book' : ''}</dd></div>
            <div><dt className="text-muted text-[13px]">Subject and classes</dt><dd>{subject?.name}: {classes.filter(c => form.classes.includes(c.id)).map(c => c.name).join(', ')}</dd></div>
            <div><dt className="text-muted text-[13px]">Time</dt><dd>{form.duration_mins} minutes{form.start_time ? `, opens ${form.start_time.replace('T', ' ')}` : ''}{form.end_time ? `, closes ${form.end_time.replace('T', ' ')}` : ''}</dd></div>
            <div><dt className="text-muted text-[13px]">Scores</dt><dd>{form.release_mode === 'on_release' ? 'Held until you release them' : 'Shown right after they finish'}</dd></div>
            <p className="text-[13px] text-muted pt-2">
              {exam ? 'Saving changes does not publish it.' : 'It is saved as a draft. Next you add the questions, then publish it so students can see it.'}
            </p>
          </dl>
        )}

        {problem[step] && step !== 'check' && <p role="status" className="text-[13px] text-warning mt-3">{problem[step]}</p>}

        <div className="flex justify-between gap-2 mt-5">
          <Button variant="secondary" onClick={() => (index === 0 ? onClose() : setStep(STEPS[index - 1].id))}>{index === 0 ? 'Cancel' : 'Back'}</Button>
          {step !== 'check'
            ? <Button onClick={goNext} disabled={Boolean(problem[step])}>Next</Button>
            : <Button onClick={save} disabled={saving}>{saving ? 'Saving…' : exam ? 'Save changes' : 'Save as a draft'}</Button>}
        </div>
      </div>
    </Modal>
  );
}
