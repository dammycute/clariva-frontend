'use client';
import { useGrading } from '@/lib/use-grading';
import { SubjectSplit } from '@/components/subject-split';
import { CountsPanel } from '@/components/cbt/counts-panel';
import { useState, useEffect } from 'react';
import { api, auth, request } from '@/lib/api';
import { saveClassGrades, type GradeSaveRow } from '@/lib/grade-save';
import { TERM_NAMES, useSchoolTerm } from '@/lib/use-school-term';
import { markProblem } from '@/lib/mark-check';
import { TermLoadError } from '@/components/term-error';
import { LoadError } from '@/components/load-error';
import ConfirmDialog from '@/components/confirm-dialog';

const MARK_KEYS = ['ca1', 'ca2', 'assignment', 'exam'] as const;
type MarkKey = typeof MARK_KEYS[number];

interface Subject { id: string; name: string; year_group: string | null; }
interface Cls { id: string; name: string; year_group: string | null; form_teacher?: string | null; }
interface Student { id: string; first_name: string; last_name: string; admission_no: string; }
interface Grade {
  id?: string; student: string; subject: string;
  ca1: number | null; ca2: number | null; assignment: number | null; exam: number | null;
  total: number | null; grade: string | null; results_status?: string; rejection_note?: string | null;
}
interface GradeConfig { components: { key: string; label: string; max: number; enabled: boolean }[]; }

const fullName = (s: { first_name: string; last_name: string }) => `${s.first_name} ${s.last_name}`.trim();

const blankGrade = (student: string, subject: string): Grade => ({
  student, subject, ca1: null, ca2: null, assignment: null, exam: null,
  total: null, grade: null, results_status: 'draft',
});

const STATUS_WORDS: Record<string, string> = {
  submitted: 'Waiting for approval', approved: 'Approved', rejected: 'Sent back',
};

const markOf = (g: Grade, key: string): number | null => {
  const marks: Record<string, number | null> = { ca1: g.ca1, ca2: g.ca2, assignment: g.assignment, exam: g.exam };
  return marks[key] ?? null;
};

export default function TeacherGradesPage() {
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [classes, setClasses] = useState<Cls[]>([]);
  const [formTeacherClasses, setFormTeacherClasses] = useState<Cls[]>([]);
  const [selectedSubject, setSelectedSubject] = useState('');
  const [selectedClass, setSelectedClass] = useState('');
  const [students, setStudents] = useState<Student[]>([]);
  const [grades, setGrades] = useState<Record<string, Grade>>({});
  const [saving, setSaving] = useState(false);
  const { term, academicYear, setTerm, setAcademicYear, failed: termFailed, retry: retryTerm } = useSchoolTerm();
  // What was typed, exactly as typed, for boxes changed since the last save.
  const [typed, setTyped] = useState<Record<string, string>>({});
  const [leaveAsk, setLeaveAsk] = useState<(() => void) | null>(null);
  const [message, setMessage] = useState('');
  const [failed, setFailed] = useState<string[]>([]);
  const [saveFailed, setSaveFailed] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);   // bumped when the CBT choices change the scores

  const selectedYearGroup = classes.find(c => String(c.id) === selectedClass)?.year_group || null;
  const { grading: cfg0, failed: gradingFailed, retry: retryGrading } = useGrading(selectedYearGroup, selectedSubject || null);
  const cfg: GradeConfig = cfg0 ?? { components: [] };
  const components = (cfg.components || []).filter(
    c => c.enabled !== false && (MARK_KEYS as readonly string[]).includes(c.key),
  );
  const clampMap = Object.fromEntries(components.map(c => [c.key, c.max]));
  const dirty = Object.keys(typed).length > 0;
  const problems = Object.entries(typed).filter(([k, text]) => markProblem(text, clampMap[k.split(':')[1]] ?? 100));

  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => { e.preventDefault(); };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  /** Changing class, subject or term with unsaved marks asks first. */
  function guarded(change: () => void) {
    if (dirty) setLeaveAsk(() => change);
    else change();
  }

  useEffect(() => {
    (async () => {
      const me = await auth.me();
      const [mySubs, cls] = await Promise.all([
        api.subjects.list({ teacher_id: 'me' }) as Promise<Subject[]>,
        api.classes.list({ teacher_id: 'me' }) as unknown as Promise<Cls[]>,
      ]);
      setClasses(cls);
      // The list also holds classes taught but not led, so a form class is one this teacher leads.
      const mine = cls.filter(c => c.form_teacher && String(c.form_teacher) === String(me.id));
      setFormTeacherClasses(mine);

      const seen = new Set(mySubs.map(s => s.id));
      const allSubs = [...mySubs];
      const ftYgs = [...new Set(mine.map(c => c.year_group).filter(Boolean))] as string[];
      if (ftYgs.length > 0) {
        const ygSubs = (await Promise.all(ftYgs.map(yg => api.subjects.list({ year_group: yg }) as Promise<Subject[]>))).flat();
        for (const s of ygSubs) {
          if (!seen.has(s.id)) { seen.add(s.id); allSubs.push(s); }
        }
      }
      setSubjects(allSubs);
    })();
  }, []);

  useEffect(() => {
    if (!selectedClass || !selectedSubject || !term || !academicYear) { setStudents([]); return; }
    setTyped({});
    (async () => {
      const stu = await api.students.list({ class_id: selectedClass, status: 'active' }) as Student[];
      setStudents(stu);
      // Only the term this page saves as: loading every term would mix them and could relabel
      // another term's row with this term's marks.
      const gr = await api.grades.list({
        subject: selectedSubject, class_id: selectedClass, term, academic_year: academicYear,
      }) as Grade[];
      const map: Record<string, Grade> = {};
      gr.forEach(g => { map[g.student] = g; });
      stu.forEach(s => {
        if (!map[s.id]) map[s.id] = blankGrade(s.id, selectedSubject);
      });
      setGrades(map);
    })();
  }, [selectedClass, selectedSubject, term, academicYear, reloadKey]);

  async function saveAll(): Promise<boolean> {
    if (problems.length > 0) {
      setSaveFailed(true);
      setMessage('Some marks are not valid. Fix the boxes marked in red, then save.');
      return false;
    }
    setSaving(true); setMessage(''); setFailed([]); setSaveFailed(false);
    const rows: GradeSaveRow[] = [];
    for (const s of students) {
      const g = grades[s.id];
      if (!g) continue;
      // A student with nothing typed is not a result, so no empty grade is sent for them.
      if (!g.id && !components.some(comp => markOf(g, comp.key) != null)) continue;
      const row: GradeSaveRow = { student: s.id };
      for (const comp of components) row[comp.key] = markOf(g, comp.key);
      rows.push(row);
    }
    try {
      const result = await saveClassGrades(selectedSubject, term, academicYear, rows);
      setMessage(result.message);
      if (!result.ok) {
        setSaveFailed(true);
        setFailed(Object.entries(result.rows).map(([id, why]) => {
          const student = students.find(s => s.id === id);
          return `${student ? fullName(student) : 'A student'} (${why})`;
        }));
        return false;                // no reload: what was typed stays on the screen
      }
      setTyped({});
      try {
        const gr = await api.grades.list({
          subject: selectedSubject, class_id: selectedClass, term, academic_year: academicYear,
        }) as Grade[];
        const map: Record<string, Grade> = {};
        gr.forEach(g => { map[g.student] = g; });
        students.forEach(s => { if (!map[s.id]) map[s.id] = blankGrade(s.id, selectedSubject); });
        setGrades(map);
      } catch {
        setMessage(`${result.message} The list could not be refreshed, so reload the page.`);
      }
      return true;
    } finally {
      setSaving(false);
    }
  }

  async function submitToPrincipal() {
    if (!selectedClass || !selectedSubject) return;
    setMessage('');
    // Only saved marks can be sent, so anything typed since the last save is saved first.
    if (dirty && !(await saveAll())) return;
    try {
      const data = await request<{ submitted: number }>('POST', '/grades/submit_class/', {
        class_id: selectedClass, term, academic_year: academicYear, subject_id: selectedSubject,
      });
      setMessage(`Sent ${data.submitted} mark${data.submitted === 1 ? '' : 's'} to the principal for approval.`);
      setGrades(prev => Object.fromEntries(Object.entries(prev).map(([id, g]) =>
        [id, g.results_status !== 'approved' && g.id ? { ...g, results_status: 'submitted' } : g])));
    } catch (err: unknown) { setMessage(err instanceof Error ? err.message : 'Submit failed'); }
  }

  function updateGrade(studentId: string, field: MarkKey, value: string) {
    setTyped(prev => ({ ...prev, [`${studentId}:${field}`]: value }));
    const g = { ...grades[studentId] };
    const maximum = clampMap[field] ?? 100;
    const number = value.trim() !== '' && markProblem(value, maximum) === null ? Number(value) : null;
    g[field] = number;
    const entered = MARK_KEYS.map(key => g[key]).filter((v): v is number => v != null);
    g.total = entered.length > 0 ? entered.reduce((a, b) => a + b, 0) : null;
    setGrades({ ...grades, [studentId]: g });
  }

  const selectedCls = classes.find(c => String(c.id) === selectedClass);
  const isFormTeacher = selectedCls && formTeacherClasses.find(c => String(c.id) === selectedClass);

  return (
    <div>
      <h1 className="text-xl font-semibold text-ink mb-1">Grade Entry</h1>
      <p className="text-xs text-muted mb-5">Enter grades for your subjects</p>
      {termFailed && <TermLoadError onRetry={retryTerm} />}

      <div className="flex items-center gap-3 mb-4 flex-wrap">
        <select value={term} onChange={e => guarded(() => setTerm(e.target.value))} aria-label="Term"
          className="text-sm border border-line rounded px-3 py-2 bg-surface outline-none">
          {TERM_NAMES.map(t => <option key={t}>{t}</option>)}
        </select>
        <input value={academicYear} onChange={e => guarded(() => setAcademicYear(e.target.value))} aria-label="Academic year"
          className="text-sm border border-line rounded px-3 py-2 bg-surface outline-none w-[120px]" />
        <select value={selectedSubject} onChange={e => guarded(() => setSelectedSubject(e.target.value))} aria-label="Subject"
          className="text-sm border border-line rounded px-3 py-2 bg-surface outline-none">
          <option value="">Select subject</option>
          {subjects.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
        </select>
        <select value={selectedClass} onChange={e => guarded(() => { setSelectedClass(e.target.value); setSelectedSubject(''); })} aria-label="Class"
          className="text-sm border border-line rounded px-3 py-2 bg-surface outline-none">
          <option value="">Select class</option>
          {classes.map(c => <option key={c.id} value={c.id}>
            {c.name}{formTeacherClasses.some(f => f.id === c.id) ? ' (Form Teacher)' : ''}
          </option>)}
        </select>
        <button onClick={() => { void saveAll(); }} disabled={!selectedClass || !selectedSubject || saving || !term}
          className="text-sm px-4 py-2 rounded bg-brand text-brand-ink hover:opacity-90 disabled:opacity-50">
          {saving ? 'Saving…' : 'Save All Grades'}
        </button>
        {selectedSubject && (
          <button onClick={submitToPrincipal} disabled={saving}
            className="text-sm px-4 py-2 rounded bg-warning text-brand-ink hover:opacity-90 disabled:opacity-50">
            Send to principal
          </button>
        )}
        {dirty && <span className="text-xs text-warning">You have unsaved marks.</span>}
      </div>

      {Object.values(grades).some(g => g.results_status === 'rejected' && g.rejection_note) && (
        <div role="status" className="px-3 py-2 mb-3 bg-warning/10 border border-warning/30 rounded text-xs text-warning">
          <p className="font-semibold">The principal sent these marks back:</p>
          <p>{Object.values(grades).find(g => g.results_status === 'rejected' && g.rejection_note)?.rejection_note}</p>
        </div>
      )}

      {components.length > 0 && (
        <div className="flex flex-wrap gap-3 mb-3 text-xs text-muted">
          {components.map(comp => (
            <span key={comp.key}>{comp.label}: <strong className="text-ink">/{comp.max}</strong></span>
          ))}
          {cfg0 && selectedSubject && <SubjectSplit subjectId={selectedSubject} scale={cfg0} onChanged={retryGrading} />}
        </div>
      )}

      {selectedClass && selectedSubject && components.length > 0 && (
        <CountsPanel classId={selectedClass} subjectId={selectedSubject} term={term} academicYear={academicYear}
          parts={components} onChanged={() => setReloadKey(k => k + 1)} />
      )}

      {isFormTeacher && (
        <div className="px-3 py-1.5 mb-3 bg-brand-soft border border-brand/30 rounded text-xs text-brand">
          You are the form teacher - all year-group subjects are available for grade entry.
        </div>
      )}

      {message && <div role="status" className={`px-4 py-2 rounded text-xs mb-3 ${saveFailed ? 'bg-danger-soft text-danger' : 'bg-success/10 text-success'}`}>{message}</div>}

      {failed.length > 0 && (
        <div className="bg-danger-soft border border-danger/30 rounded p-3 mb-3 text-xs text-danger">
          <p className="font-semibold mb-1">Fix these, then save again:</p>
          <ul className="list-disc pl-5 space-y-0.5">
            {failed.map(name => <li key={name}>{name}</li>)}
          </ul>
        </div>
      )}

      {selectedClass && gradingFailed && <LoadError what="the marking scale for this class" onRetry={retryGrading} />}

      {selectedClass && selectedSubject && cfg0 && components.length === 0 && (
        <div className="bg-warning/10 border border-warning/30 text-warning rounded p-4 text-xs mb-4">
          No marking components are switched on in your school&apos;s grading settings.
        </div>
      )}

      {selectedClass && selectedSubject && components.length > 0 && (
        <div className="bg-surface border border-line rounded overflow-x-auto">
          <table className="w-full text-xs">
            <thead><tr className="text-xs font-semibold text-muted bg-page">
              <th className="text-left px-4 py-3">Student</th>
              {components.map(comp => (
                <th key={comp.key} className="text-center px-2 py-3">{comp.label}<br/><span className="text-xs font-normal">({comp.max})</span></th>
              ))}
              <th className="text-center px-2 py-3">Total</th><th className="text-center px-2 py-3">Grade</th><th className="text-center px-2 py-3">Status</th>
            </tr></thead>
            <tbody>{students.map(s => {
              const g = grades[s.id];
              return (<tr key={s.id} className="hover:bg-page border-t border-line">
                <td className="px-4 py-2 font-semibold">{fullName(s)}</td>
                {components.map(comp => (
                  <td key={comp.key} className="px-2 py-2">
                    {(() => {
                      const key = `${s.id}:${comp.key}`;
                      const why = markProblem(typed[key], comp.max);
                      return (<>
                        <input type="text" inputMode="decimal"
                          value={typed[key] ?? markOf(g ?? blankGrade(s.id, selectedSubject), comp.key) ?? ''}
                          aria-label={`${comp.label} for ${fullName(s)}`}
                          aria-invalid={why ? true : undefined}
                          onChange={e => updateGrade(s.id, comp.key as MarkKey, e.target.value)}
                          className={`w-full px-2 py-1.5 rounded border text-center text-sm outline-none focus:border-brand ${why ? 'border-danger bg-danger-soft' : 'border-line'}`} />
                        {why && <p role="alert" className="text-xs text-danger mt-0.5">{why}</p>}
                      </>);
                    })()}
                  </td>
                ))}
                <td className="px-2 py-2 text-center font-semibold">{g?.total ?? '-'}</td>
                <td className="px-2 py-2 text-center">{g?.grade || '-'}</td>
                <td className="px-2 py-2 text-center">
                  {g?.results_status && g.results_status !== 'draft' ? (
                    <span className={`px-2 py-0.5 rounded text-xs font-semibold ${g.results_status === 'approved' ? 'bg-success/10 text-success' : g.results_status === 'submitted' ? 'bg-warning/10 text-warning' : 'bg-danger-soft text-danger'}`}>{STATUS_WORDS[g.results_status] ?? g.results_status}</span>
                  ) : <span className="text-muted">-</span>}
                </td>
              </tr>);
            })}</tbody>
          </table>
        </div>
      )}
      <ConfirmDialog open={leaveAsk !== null} title="Leave without saving?"
        message="You typed marks that are not saved. If you go on, they will be lost."
        confirmLabel="Leave without saving"
        onCancel={() => setLeaveAsk(null)}
        onConfirm={() => { const go = leaveAsk; setLeaveAsk(null); go?.(); }} />
    </div>
  );
}
