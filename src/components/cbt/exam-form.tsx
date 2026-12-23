'use client';

import { useState } from 'react';
import toast from 'react-hot-toast';
import { api, type ExamChoice } from '@/lib/api';
import { Button } from '@/components/ui/button';
import { Modal } from '@/components/ui/modal';
import { TextField } from '@/components/ui/text-field';
import type { Exam, ExamFormat } from './exam-list';
import { useIsCentre } from '@/lib/centre';

export interface GradingComponent { key: string; label: string; max: number; enabled?: boolean }
interface Subject { id: string; name: string; year_group: string | null }
interface Cls { id: string; name: string; year_group: string | null }

/**
 * What is being set. Each kind counts towards one slot of the grade book: a test is Test 1 or Test 2 (the person
 * says which), the assignment and the exam have one slot each, and practice counts towards nothing.
 */
export const KINDS = [
  { id: 'assignment', name: 'Assignment', about: 'Work set to be done and handed in on screen. You can set several; they are averaged.', components: ['assignment'] },
  { id: 'test', name: 'Test', about: 'A test in class time. You choose whether it is Test 1 or Test 2.', components: ['ca1', 'ca2'] },
  { id: 'exam', name: 'Exam', about: 'The end-of-term exam, taken on screen.', components: ['exam'] },
  { id: 'practice', name: 'Practice', about: 'Students can practise. No marks go to the grade book.', components: [''] },
] as const;
export const COMPONENT_NAME: Record<string, string> = { ca1: 'Test 1', ca2: 'Test 2', assignment: 'Assignment', exam: 'Exam', '': 'Practice' };
const kindOf = (component: string | null) => KINDS.find(k => (k.components as readonly string[]).includes(component ?? '__none__'));
const DEFAULT_MINUTES: Record<string, string> = { ca1: '30', ca2: '30', assignment: '45', exam: '60', '': '20' };
const TERMS = ['1st Term', '2nd Term', '3rd Term'];

type Step = 'what' | 'subject' | 'classes' | 'when' | 'check';
const STEPS: { id: Step; title: string }[] = [
  { id: 'what', title: 'What is it?' }, { id: 'subject', title: 'Subject' }, { id: 'classes', title: 'Classes' },
  { id: 'when', title: 'When and how?' }, { id: 'check', title: 'Check' },
];

/** One subject as the school keeps it: a subject belongs to a year group, with the classes that take it. */
interface Rec { id: string; name: string; year_group: string | null; classes: { id: string; name: string }[] }
const key = (name: string) => name.trim().toLowerCase();

export interface FormState {
  title: string; subject: string; subjectName: string; classes: string[]; duration_mins: string; pass_mark: string;
  start_time: string; end_time: string; instructions: string; component: string | null;
  term: string; academic_year: string; release_mode: 'immediate' | 'on_release';
  shuffle_questions: boolean; shuffle_options: boolean; time_limit_enforced: boolean;
  format: ExamFormat; calculator: boolean; show_explanations: boolean;
}

const blank = (): FormState => ({
  title: '', subject: '', subjectName: '', classes: [], duration_mins: '30', pass_mark: '40', start_time: '', end_time: '',
  instructions: '', component: null, term: '', academic_year: '', release_mode: 'on_release',
  shuffle_questions: false, shuffle_options: false, time_limit_enforced: true,
  format: 'standard', calculator: false, show_explanations: false,
});

const fromExam = (e: Exam): FormState => ({
  title: e.title, subject: e.subject || '', subjectName: e.subject_name || '', classes: e.classes || [], duration_mins: String(e.duration_mins),
  pass_mark: String(e.pass_mark), start_time: e.start_time ? e.start_time.slice(0, 16) : '',
  end_time: e.end_time ? e.end_time.slice(0, 16) : '', instructions: e.instructions || '',
  component: e.component ?? '', term: e.term || '', academic_year: e.academic_year || '',
  release_mode: e.release_mode, shuffle_questions: e.shuffle_questions, shuffle_options: e.shuffle_options,
  time_limit_enforced: e.time_limit_enforced,
  format: e.format ?? 'standard', calculator: Boolean(e.calculator), show_explanations: Boolean(e.show_explanations),
});

const FORMATS: [ExamFormat, string, string][] = [
  ['standard', 'Normal test', 'Any questions, one subject.'],
  ['jamb', 'JAMB mock', 'Up to four subjects with one timer. Each subject is scored out of 100, so four give a score out of 400.'],
  ['waec', 'WAEC / NECO objective paper', 'One subject, multiple-choice questions.'],
];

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
  const centre = useIsCentre();

  // Every subject record, whoever is asking: a teacher's choices come from the server, an admin's from the school.
  const records: Rec[] = choices
    ? choices.map(c => ({ id: c.subject, name: c.name, year_group: c.year_group, classes: c.classes.map(k => ({ id: k.id, name: k.name })) }))
    : subjects.map(x => ({ id: x.id, name: x.name, year_group: x.year_group,
        classes: classes.filter(c => sameYear(c.year_group, x.year_group)).map(c => ({ id: c.id, name: c.name })) }));
  // Each subject is listed once by name. A changed exam keeps its own subject record.
  const names = [...new Map(records.filter(r => !exam || r.id === exam.subject).map(r => [key(r.name), r.name])).values()]
    .sort((x, y) => x.localeCompare(y));
  const group = records.filter(r => key(r.name) === key(form.subjectName) && (!exam || r.id === exam.subject));
  const recOf = (classId: string) => group.find(r => r.classes.some(c => c.id === classId));
  const subject = group[0] ? { id: group[0].id, name: group[0].name, year_group: group.length === 1 ? group[0].year_group : null } : undefined;
  const kind = form.component === null ? undefined
    : { name: COMPONENT_NAME[form.component] ?? 'Test', group: kindOf(form.component) };
  const scale = componentsFor(group[0]?.id ?? form.subject);
  const outOf = (key: string) => scale.find(g => g.key === key && g.enabled !== false)?.max;
  const schoolTerm = form.term || term;

  const suggestion = (s: Subject | undefined, k: typeof kind) =>
    [s?.year_group, s?.name, k?.name].filter(Boolean).join(' ') + (schoolTerm ? `, ${schoolTerm}` : '');

  function chooseKind(value: string) {
    set({
      component: value,
      ...(exam ? {} : { duration_mins: DEFAULT_MINUTES[value] ?? '30' }),
      ...(titleTouched ? {} : { title: suggestion(subject, { name: COMPONENT_NAME[value] ?? 'Test', group: kindOf(value) }) }),
    });
  }

  function chooseSubject(name: string) {
    const recs = records.filter(r => key(r.name) === key(name) && (!exam || r.id === exam.subject));
    const mine = recs.flatMap(r => r.classes.map(c => c.id));
    const one = recs.length === 1 ? recs[0] : undefined;
    const label = [one?.year_group, recs[0]?.name, kind?.name].filter(Boolean).join(' ') + (schoolTerm ? `, ${schoolTerm}` : '');
    set({ subject: recs[0]?.id ?? '', subjectName: recs[0]?.name ?? '', classes: exam ? form.classes.filter(c => mine.includes(c)) : mine,
      ...(titleTouched ? {} : { title: label }) });
  }

  const toggleClass = (id: string) =>
    set({ classes: form.classes.includes(id) ? form.classes.filter(c => c !== id) : [...form.classes, id] });

  const problem: Record<Step, string> = {
    what: form.component === null ? 'Choose what you are setting.' : '',
    subject: !form.subjectName ? 'Choose a subject.' : '',
    classes: form.classes.length === 0 ? 'Choose at least one class.' : !form.title.trim() ? 'Give it a name.' : '',
    when: !(parseInt(form.duration_mins, 10) >= 1) ? 'Time allowed must be at least 1 minute.' : '',
    check: '',
  };
  const index = STEPS.findIndex(s => s.id === step);
  const goNext = () => { if (!problem[step]) setStep(STEPS[index + 1].id); };

  async function save() {
    const firstBad = STEPS.find(x => problem[x.id]);
    if (firstBad) { setStep(firstBad.id); return; }
    setSaving(true);
    try {
      const base = {
        duration_mins: parseInt(form.duration_mins, 10), pass_mark: parseInt(form.pass_mark, 10) || 0,
        start_time: form.start_time ? new Date(form.start_time).toISOString() : null,
        end_time: form.end_time ? new Date(form.end_time).toISOString() : null,
        instructions: form.instructions, component: form.component || null,
        term: form.component ? (form.term || null) : null,
        academic_year: form.component ? (form.academic_year || null) : null,
        release_mode: form.release_mode, shuffle_questions: form.shuffle_questions,
        shuffle_options: form.shuffle_options, time_limit_enforced: form.time_limit_enforced,
        format: form.format, calculator: form.calculator, show_explanations: form.show_explanations,
      };
      if (exam) {
        await api.exams.update(exam.id, { ...base, title: form.title.trim(), subject: form.subject, classes: form.classes } as never);
        toast.success('Saved.');
      } else {
        // The classes may belong to more than one year group, and each year group has its own subject
        // record. One draft is made for each, since their questions will differ.
        const byRecord = new Map<string, string[]>();
        for (const classId of form.classes) {
          const rec = recOf(classId);
          if (rec) byRecord.set(rec.id, [...(byRecord.get(rec.id) ?? []), classId]);
        }
        for (const [subjectId, ids] of byRecord) {
          const rec = records.find(r => r.id === subjectId);
          const title = byRecord.size > 1 && rec?.year_group ? `${form.title.trim()} (${rec.year_group})` : form.title.trim();
          await api.exams.create({ ...base, title, subject: subjectId, classes: ids } as never);
        }
        toast.success(byRecord.size > 1
          ? `Saved ${byRecord.size} drafts, one for each year group. Open each to add the questions, then publish.`
          : 'Saved as a draft. Open it to add the questions, then publish it.');
      }
      onSaved();
      onClose();
    } catch { /* the server's reason is already shown */ }
    finally { setSaving(false); }
  }


  return (
    <Modal title={exam ? 'Settings' : 'New CBT'} onClose={onClose} width={640} dismissible={!!exam}>
      <div className="px-5 pb-5">
        <ol className="flex flex-wrap gap-x-4 gap-y-1 my-3 text-[13px]" aria-label="Steps">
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

        <div className="max-h-[min(52vh,480px)] overflow-y-auto pr-1">
        {step === 'what' && (
          <fieldset>
            <legend className="text-sm font-medium text-ink mb-2">What are you setting?</legend>
            <div className="grid sm:grid-cols-2 gap-2.5">
              {KINDS.map(k => {
                const on = kindOf(form.component)?.id === k.id;
                const max = k.components[0] ? outOf(k.components[0]) : undefined;
                return (
                  <label key={k.id} className={`block rounded border p-3 cursor-pointer ${on ? 'border-brand bg-brand-soft' : 'border-line hover:bg-surface-2'}`}>
                    <input type="radio" name="exam-kind" className="sr-only" checked={on} onChange={() => chooseKind(k.components[0])} />
                    <span className="block text-sm font-semibold text-ink">{k.name}</span>
                    <span className="block text-[13px] text-muted mt-0.5">{k.about}</span>
                    {k.components[0] && k.components.length === 1 && <span className="block text-[13px] text-muted mt-1">Counts towards the grade book{max ? `, out of ${max}` : ''}.</span>}
                  </label>
                );
              })}
            </div>
            {kindOf(form.component)?.components.length === 2 && (
              <div role="radiogroup" aria-label="Which test" className="mt-4">
                <p className="text-sm font-medium text-ink mb-1.5">Which part of the grade does it count towards?</p>
                <div className="flex flex-wrap gap-2">
                  {kindOf(form.component)!.components.map(c => (
                    <label key={c} className={`flex items-center gap-2 px-3 min-h-9 rounded border text-sm cursor-pointer ${
                      form.component === c ? 'border-brand bg-brand-soft font-medium text-ink' : 'border-line text-ink hover:bg-surface-2'}`}>
                      <input type="radio" name="which-test" className="accent-brand" checked={form.component === c} onChange={() => chooseKind(c)} />
                      {COMPONENT_NAME[c]}{outOf(c) ? `, out of ${outOf(c)}` : ''}
                    </label>
                  ))}
                </div>
                <p className="text-[13px] text-muted mt-1.5">Set as many tests as you like. Tests on the same part are averaged, and you can change this later in the grade book.</p>
              </div>
            )}
          </fieldset>
        )}

        {step === 'subject' && (
          <div>
            {choices ? (
              <fieldset>
                <legend className="block text-sm font-medium text-ink mb-1.5">Subject</legend>
                {names.length === 0 ? (
                  <p className="text-[13px] text-muted">There is no subject you can set a test for yet. Ask your school admin to set who teaches what.</p>
                ) : (
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {names.map(n => {
                      const on = key(form.subjectName) === key(n);
                      return (
                        <label key={n} className={`block rounded border px-3 py-2.5 cursor-pointer ${on ? 'border-brand bg-brand-soft' : 'border-line hover:bg-surface-2'}`}>
                          <input type="radio" name="exam-subject" className="sr-only" checked={on} onChange={() => chooseSubject(n)} />
                          <span className="block text-sm font-semibold text-ink">{n}</span>
                        </label>
                      );
                    })}
                  </div>
                )}
              </fieldset>
            ) : (
              <div>
                <label htmlFor="exam-subject" className="block text-sm font-medium text-ink mb-1.5">Subject</label>
                <select id="exam-subject" value={form.subjectName} onChange={e => chooseSubject(e.target.value)}
                  className="w-full h-11 px-3 rounded border border-line bg-surface text-sm text-ink outline-none focus:border-brand">
                  <option value="">Choose a subject</option>
                  {names.map(n => <option key={n} value={n}>{n}</option>)}
                </select>
              </div>
            )}
            <p className="text-[13px] text-muted mt-2">You choose the classes on the next page.</p>
          </div>
        )}

        {step === 'classes' && (
          <div className="space-y-4">
            <fieldset>
              <legend className="block text-sm font-medium text-ink mb-1.5">Classes taking {subject?.name}</legend>
              {group.every(r => r.classes.length === 0) ? (
                <p className="text-[13px] text-muted">No classes take {subject?.name} yet. Create the classes first.</p>
              ) : (
                <div className="space-y-2.5">
                  {group.map(r => (
                    <div key={r.id}>
                      {group.length > 1 && <p className="text-xs font-semibold text-muted mb-1">{r.year_group ?? 'Other classes'}</p>}
                      <div className="flex flex-wrap gap-2">
                        {r.classes.map(c => (
                          <label key={c.id} className={`flex items-center gap-2 px-3 min-h-9 rounded border text-sm cursor-pointer ${
                            form.classes.includes(c.id) ? 'border-brand bg-brand-soft text-ink font-medium' : 'border-line text-ink hover:bg-surface-2'}`}>
                            <input type="checkbox" className="accent-brand" checked={form.classes.includes(c.id)} onChange={() => toggleClass(c.id)} />
                            {c.name}
                          </label>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}
              <p className="text-[13px] text-muted mt-1.5">
                Only students in these classes can see and take it.
                {group.length > 1 && !exam && ' Each year group gets its own draft, because the questions will differ.'}
              </p>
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
            {centre && (
              <fieldset>
                <legend className="text-sm font-medium text-ink mb-1.5">Exam style</legend>
                {FORMATS.map(([value, label, hint]) => (
                  <label key={value} className="flex items-start gap-2 text-sm py-1 cursor-pointer">
                    <input type="radio" name="format" className="accent-brand mt-1" checked={form.format === value}
                      onChange={() => set({
                        format: value,
                        // The real exams: JAMB is 2 hours for all four subjects; a WAEC objective paper about 90 minutes.
                        ...(value === 'jamb' && form.duration_mins === '30' ? { duration_mins: '120' } : {}),
                        ...(value === 'waec' && form.duration_mins === '30' ? { duration_mins: '90' } : {}),
                      })} />
                    <span>{label}<span className="block text-[13px] text-muted">{hint}</span></span>
                  </label>
                ))}
              </fieldset>
            )}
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
                  {([['shuffle_questions', 'Shuffle the questions'], ['shuffle_options', 'Shuffle the answer options'],
                    ['calculator', 'Show a calculator on screen'],
                    ['show_explanations', 'Let students see the answers and explanations once scores are shown']] as const).map(([key, label]) => (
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
            <div><dt className="text-muted text-[13px]">Subject and classes</dt><dd>{subject?.name}: {group.flatMap(r => r.classes).filter(c => form.classes.includes(c.id)).map(c => c.name).join(', ')}</dd></div>
            <div><dt className="text-muted text-[13px]">Time</dt><dd>{form.duration_mins} minutes{form.start_time ? `, opens ${form.start_time.replace('T', ' ')}` : ''}{form.end_time ? `, closes ${form.end_time.replace('T', ' ')}` : ''}</dd></div>
            <div><dt className="text-muted text-[13px]">Scores</dt><dd>{form.release_mode === 'on_release' ? 'Held until you release them' : 'Shown right after they finish'}</dd></div>
            <p className="text-[13px] text-muted pt-2">
              {exam ? 'Saving changes does not publish it.' : 'It is saved as a draft. Next you add the questions, then publish it so students can see it.'}
            </p>
          </dl>
        )}

        </div>

        {problem[step] && step !== 'check' && <p role="status" className="text-[13px] text-warning mt-3">{problem[step]}</p>}

        <div className="flex justify-between gap-2 mt-4 pt-3 border-t border-line">
          <Button variant="secondary" onClick={() => (index === 0 ? onClose() : setStep(STEPS[index - 1].id))}>{index === 0 ? 'Cancel' : 'Back'}</Button>
          {step !== 'check'
            ? <Button onClick={goNext} disabled={Boolean(problem[step])}>Next</Button>
            : <Button onClick={save} disabled={saving}>{saving ? 'Saving…' : exam ? 'Save changes' : 'Save as a draft'}</Button>}
        </div>
      </div>
    </Modal>
  );
}
