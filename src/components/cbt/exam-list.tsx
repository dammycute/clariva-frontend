'use client';

import { useState, useEffect } from 'react';
import toast from 'react-hot-toast';
import Link from 'next/link';
import { api, auth, type ExamChoice } from '@/lib/api';
import { Button } from '@/components/ui/button';
import { Modal } from '@/components/ui/modal';
import { useSchoolTerm } from '@/lib/use-school-term';
import { ExamForm, COMPONENT_NAME, type GradingComponent } from './exam-form';

export interface Exam {
  id: string; title: string; subject: string | null; subject_name: string | null;
  classes: string[]; class_names: string[]; class_name: string | null;
  duration_mins: number; pass_mark: number; question_count: number; total_marks: number;
  start_time: string | null; end_time: string | null;
  status: string; instructions: string | null; is_open: boolean;
  shuffle_questions: boolean; shuffle_options: boolean; time_limit_enforced: boolean;
  release_mode: 'immediate' | 'on_release'; results_released: boolean; component: string | null;
  term: string | null; academic_year: string | null;
  /** Tutorial centres: 'jamb' (several subjects, scored out of 400), 'waec', or 'standard'. */
  format?: ExamFormat; calculator?: boolean; show_explanations?: boolean;
}

export type ExamFormat = 'standard' | 'jamb' | 'waec';

interface Subject { id: string; name: string; year_group: string | null; }
interface Class { id: string; name: string; year_group: string | null; }

/** "Live" is not stored. It is worked out from the start and end times. */
export function statusLabel(e: Pick<Exam, 'status' | 'is_open'>): { text: string; tone: string } {
  if (e.status === 'published') {
    return e.is_open ? { text: 'Live now', tone: 'text-success' } : { text: 'Published, not open', tone: 'text-brand' };
  }
  if (e.status === 'closed') return { text: 'Closed', tone: 'text-warning' };
  if (e.status === 'archived') return { text: 'Archived', tone: 'text-muted' };
  return { text: 'Draft', tone: 'text-muted' };
}

/** "Counts as Test 1 (CA 1) · out of 15 · 1st Term 2026/2027", or a note that nothing is posted. */
function countsAsText(exam: Exam, grading: GradingComponent[]): string {
  if (!exam.component) return 'Practice only: no marks go to the grade book';
  const comp = grading.find(g => g.key === exam.component);
  const kind = COMPONENT_NAME[exam.component] ?? 'Exam';
  const label = comp?.label ? `${kind} (${comp.label})` : kind;
  return [`Counts as ${label}`, comp?.max ? `out of ${comp.max}` : null,
    [exam.term, exam.academic_year].filter(Boolean).join(' ') || null].filter(Boolean).join(' · ');
}

/** The list of tests and assignments, with create and edit. `base` is the portal this page lives in. */
export function ExamList({ base, ownSubjectsOnly = false }: { base: string; ownSubjectsOnly?: boolean }) {
  const [exams, setExams] = useState<Exam[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [classes, setClasses] = useState<Class[]>([]);
  const [choices, setChoices] = useState<ExamChoice[] | undefined>(undefined);
  const [copying, setCopying] = useState<Exam | null>(null);
  const [copyClasses, setCopyClasses] = useState<string[]>([]);
  const [copyBusy, setCopyBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const schoolTerm = useSchoolTerm();
  const [grading, setGrading] = useState<GradingComponent[]>([]);
  // Each section can be marked its own way, so the "out of" comes from the subject's year group.
  const [scales, setScales] = useState<Record<string, GradingComponent[]>>({});
  const componentsFor = (subjectId: string | null | undefined) => {
    const yg = subjects.find(s => s.id === subjectId)?.year_group;
    return (yg && scales[yg]) || grading;
  };

  useEffect(() => { void loadAll(); }, []);

  async function loadAll() {
    setLoading(true);
    try {
      // The school's score setup, so each exam can say "out of 15". The list still works without it.
      auth.me().then(me => (me.school_id ? api.gradingConfig.get(me.school_id) : null))
        .then(g => setGrading(((g as { components?: GradingComponent[] } | null)?.components) || []))
        .catch(() => {});
      const [e, s, c] = await Promise.all([
        api.exams.list(),
        ownSubjectsOnly ? api.subjects.list({ teacher_id: 'me' }) : api.subjects.list(),
        api.classes.list(),
      ]);
      setExams(e as Exam[]);
      setSubjects(s as Subject[]);
      setClasses(c as Class[]);
      void loadScales(s as Subject[]);
      api.exams.choices().then(setChoices).catch(() => setChoices(undefined));
    } finally { setLoading(false); }
  }

  async function loadScales(list: Subject[]) {
    try {
      const me = await auth.me();
      if (!me.school_id) return;
      const groups = [...new Set(list.map(s => s.year_group).filter(Boolean))] as string[];
      const found = await Promise.all(groups.map(async yg => {
        const scale = await api.gradingConfig.forYearGroup(me.school_id!, yg);
        return [yg, scale.components] as const;
      }));
      setScales(Object.fromEntries(found));
    } catch { /* the school default is shown instead */ }
  }

  function openAdd() { setEditId(null); setShowForm(true); }
  function openEdit(exam: Exam) { setEditId(exam.id); setShowForm(true); }

  function handleDuplicate(exam: Exam) { setCopying(exam); setCopyClasses(exam.classes); }

  async function makeCopy() {
    if (!copying || copyClasses.length === 0) return;
    setCopyBusy(true);
    try {
      await api.exams.duplicate(copying.id, copyClasses);
      toast.success('Copied as a draft.');
      setCopying(null);
      void loadAll();
    } catch { /* the server's reason is already shown */ }
    finally { setCopyBusy(false); }
  }

  const copyOptions = copying ? (choices?.find(c => c.subject === copying.subject)?.classes
    ?? classes.filter(c => copying.classes.includes(c.id)).map(c => ({ id: c.id, name: c.name }))) : [];

  return (
    <div className="max-w-[1120px]">
      <header className="flex items-end justify-between gap-4 mb-6">
        <div>
          <h1 className="text-[22px] font-semibold text-ink leading-tight">CBT</h1>
          <p className="text-[13px] text-muted mt-1">
            Tests, assignments and exams on screen · {exams.length} in all · {exams.filter(e => e.status === 'published').length} published
          </p>
        </div>
        <Button onClick={openAdd}>New CBT</Button>
      </header>

      <div className="bg-surface border border-line rounded overflow-hidden">
        {loading ? (
          <div role="status" className="p-6 space-y-3 animate-pulse">
            {[0, 1, 2].map(i => <div key={i} className="h-10 rounded bg-surface-2" />)}
          </div>
        ) : exams.length === 0 ? (
          <div className="p-10 max-w-md">
            <h2 className="text-base font-semibold text-ink mb-1">No tests or assignments yet</h2>
            <p className="text-sm text-muted">Set a test or an assignment, add the questions, then publish it for the classes you chose.</p>
          </div>
        ) : (
          <ul className="divide-y divide-line">
            {exams.map(exam => {
              const st = statusLabel(exam);
              return (
                <li key={exam.id} className="px-4 py-3 flex items-start justify-between gap-4 hover:bg-surface-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-3 flex-wrap">
                      <Link href={`${base}/cbt/${exam.id}`} className="text-sm font-semibold text-ink hover:underline">{exam.title}</Link>
                      <span className={`text-[13px] font-medium ${st.tone}`}>{st.text}</span>
                    </div>
                    <p className="text-[13px] text-muted mt-0.5">
                      {exam.subject_name || 'No subject'} · {exam.class_name || 'No class chosen'} · {exam.duration_mins} min · {exam.question_count} questions · {exam.total_marks} marks · pass mark {exam.pass_mark}%
                    </p>
                    <p className="text-[13px] text-muted">{countsAsText(exam, componentsFor(exam.subject))}</p>
                    <p className="text-[13px] text-muted">
                      {exam.release_mode === 'on_release'
                        ? (exam.results_released ? 'Results released' : 'Results held until you release them')
                        : 'Students see their score right after submitting'}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0 text-[13px]">
                    <Link href={`${base}/cbt/${exam.id}`} className="text-brand hover:underline">Questions</Link>
                    <Link href={`${base}/cbt/results/${exam.id}`} className="text-brand hover:underline">Results</Link>
                    <button onClick={() => openEdit(exam)} className="text-brand hover:underline cursor-pointer">Settings</button>
                    <button onClick={() => handleDuplicate(exam)} className="text-muted hover:text-ink hover:underline cursor-pointer">Copy</button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {copying && (
        <Modal title="Copy this CBT" onClose={() => setCopying(null)} width={480}>
          <div className="px-5 pb-5 space-y-4">
            <p className="text-sm text-muted">&ldquo;{copying.title}&rdquo; is copied with all its questions as a new draft. Choose the classes it is for.</p>
            <fieldset>
              <legend className="sr-only">Classes</legend>
              <div className="flex flex-wrap gap-2">
                {copyOptions.map(c => (
                  <label key={c.id} className={`flex items-center gap-2 px-3 min-h-9 rounded border text-sm cursor-pointer ${
                    copyClasses.includes(c.id) ? 'border-brand bg-brand-soft font-medium' : 'border-line hover:bg-surface-2'}`}>
                    <input type="checkbox" className="accent-brand" checked={copyClasses.includes(c.id)}
                      onChange={() => setCopyClasses(prev => prev.includes(c.id) ? prev.filter(x => x !== c.id) : [...prev, c.id])} />
                    {c.name}
                  </label>
                ))}
              </div>
            </fieldset>
            <div className="flex justify-end gap-2">
              <Button variant="secondary" onClick={() => setCopying(null)}>Cancel</Button>
              <Button onClick={makeCopy} disabled={copyBusy || copyClasses.length === 0}>{copyBusy ? 'Copying…' : 'Make a copy'}</Button>
            </div>
          </div>
        </Modal>
      )}

      {showForm && (
        <ExamForm exam={editId ? exams.find(e => e.id === editId) ?? null : null}
          subjects={subjects} classes={classes} choices={choices} componentsFor={componentsFor}
          term={schoolTerm.term} year={schoolTerm.academicYear}
          onClose={() => setShowForm(false)} onSaved={() => void loadAll()} />
      )}
    </div>
  );
}
