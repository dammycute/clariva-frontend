'use client';
import { useState, useEffect } from 'react';
import { api, auth, request } from '@/lib/api';

const MARK_KEYS = ['ca1', 'ca2', 'assignment', 'exam'] as const;
type MarkKey = typeof MARK_KEYS[number];

interface Subject { id: string; name: string; year_group: string | null; }
interface Cls { id: string; name: string; year_group: string | null; form_teacher?: string | null; }
interface Student { id: string; first_name: string; last_name: string; admission_no: string; }
interface Grade {
  id?: string; student: string; subject: string;
  ca1: number | null; ca2: number | null; assignment: number | null; exam: number | null;
  total: number | null; grade: string | null; results_status?: string;
}
interface GradeConfig { components: { key: string; label: string; max: number; enabled: boolean }[]; }

const fullName = (s: { first_name: string; last_name: string }) => `${s.first_name} ${s.last_name}`.trim();

const blankGrade = (student: string, subject: string): Grade => ({
  student, subject, ca1: null, ca2: null, assignment: null, exam: null,
  total: null, grade: null, results_status: 'draft',
});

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
  const [term] = useState('1st Term');
  const [academicYear] = useState('2025/2026');
  const [message, setMessage] = useState('');
  const [failed, setFailed] = useState<string[]>([]);
  const [cfg, setCfg] = useState<GradeConfig>({ components: [] });

  const components = (cfg.components || []).filter(
    c => c.enabled !== false && (MARK_KEYS as readonly string[]).includes(c.key),
  );
  const clampMap = Object.fromEntries(components.map(c => [c.key, c.max]));

  useEffect(() => {
    (async () => {
      const me = await auth.me();
      const [mySubs, cls] = await Promise.all([
        api.subjects.list({ teacher_id: 'me' }) as Promise<Subject[]>,
        api.classes.list({ teacher_id: 'me' }) as unknown as Promise<Cls[]>,
      ]);
      setClasses(cls);
      setFormTeacherClasses(cls.filter(c => c.form_teacher));

      if (me?.school_id) {
        try {
          const gc = await api.gradingConfig.get(me.school_id) as unknown as GradeConfig;
          setCfg(gc);
        } catch { /* use defaults */ }
      }

      const seen = new Set(mySubs.map(s => s.id));
      const allSubs = [...mySubs];
      const ftYgs = [...new Set(cls.filter(c => c.form_teacher).map(c => c.year_group).filter(Boolean))] as string[];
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
    if (!selectedClass || !selectedSubject) { setStudents([]); return; }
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
  }, [selectedClass, selectedSubject, term, academicYear]);

  async function saveAll() {
    setSaving(true); setMessage(''); setFailed([]);
    try {
      let saved = 0;
      const problems: string[] = [];
      const unsaved = new Set<string>();
      for (const s of students) {
        const g = grades[s.id];
        if (!g) continue;
        // A student with nothing typed is not a result, so no empty grade is sent for them.
        if (!g.id && !components.some(comp => markOf(g, comp.key) != null)) continue;
        const payload: Record<string, unknown> = {
          student: s.id, subject: selectedSubject, term, academic_year: academicYear,
        };
        for (const comp of components) payload[comp.key] = markOf(g, comp.key);
        try {
          if (g.id) await request('PATCH', `/grades/${g.id}/`, payload);
          else await request('POST', '/grades/', payload);
          saved++;
        } catch (err) {
          unsaved.add(s.id);
          problems.push(`${fullName(s)} (${err instanceof Error ? err.message : 'refused'})`);
        }
      }
      setFailed(problems);
      setMessage(problems.length > 0
        ? `Saved ${saved} grade(s). ${problems.length} not saved.`
        : `Saved ${saved} grade(s).`);

      try {
        const gr = await api.grades.list({
          subject: selectedSubject, class_id: selectedClass, term, academic_year: academicYear,
        }) as Grade[];
        const map: Record<string, Grade> = {};
        gr.forEach(g => { map[g.student] = g; });
        students.forEach(s => { if (!map[s.id]) map[s.id] = blankGrade(s.id, selectedSubject); });
        // Nothing typed is thrown away: a student whose save failed keeps what was entered.
        for (const id of unsaved) { if (grades[id]) map[id] = grades[id]; }
        setGrades(map);
      } catch {
        setMessage(m => `${m} The list could not be refreshed, so the marks on screen are what you typed.`);
      }
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Save failed');
    } finally {
      setSaving(false);
    }
  }

  async function submitToPrincipal() {
    if (!selectedClass || !selectedSubject) return;
    setMessage('');
    try {
      const data = await request<{ submitted: number }>('POST', '/grades/submit_class/', {
        class_id: selectedClass, term, academic_year: academicYear, subject_id: selectedSubject,
      });
      setMessage(`Submitted ${data.submitted} grade(s) for principal review.`);
    } catch (err: unknown) { setMessage(err instanceof Error ? err.message : 'Submit failed'); }
  }

  function updateGrade(studentId: string, field: MarkKey, value: string) {
    const g = { ...grades[studentId] };
    const maximum = clampMap[field] ?? 100;
    const number = value === '' ? null : Math.min(Math.max(Number(value) || 0, 0), maximum);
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

      <div className="flex items-center gap-3 mb-4 flex-wrap">
        <select value={selectedSubject} onChange={e => setSelectedSubject(e.target.value)} aria-label="Subject"
          className="text-sm border border-line rounded px-3 py-2 bg-surface outline-none">
          <option value="">Select subject</option>
          {subjects.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
        </select>
        <select value={selectedClass} onChange={e => { setSelectedClass(e.target.value); setSelectedSubject(''); }} aria-label="Class"
          className="text-sm border border-line rounded px-3 py-2 bg-surface outline-none">
          <option value="">Select class</option>
          {classes.map(c => <option key={c.id} value={c.id}>
            {c.name}{c.form_teacher ? ' (Form Teacher)' : ''}
          </option>)}
        </select>
        <button onClick={saveAll} disabled={!selectedClass || !selectedSubject || saving}
          className="text-sm px-4 py-2 rounded bg-brand text-brand-ink hover:opacity-90 disabled:opacity-50">
          {saving ? 'Saving…' : 'Save All Grades'}
        </button>
        {selectedSubject && (
          <button onClick={submitToPrincipal} disabled={saving}
            className="text-sm px-4 py-2 rounded bg-warning text-brand-ink hover:opacity-90 disabled:opacity-50">
            Submit to Principal
          </button>
        )}
      </div>

      {components.length > 0 && (
        <div className="flex flex-wrap gap-3 mb-3 text-xs text-muted">
          {components.map(comp => (
            <span key={comp.key}>{comp.label}: <strong className="text-ink">/{comp.max}</strong></span>
          ))}
        </div>
      )}

      {isFormTeacher && (
        <div className="px-3 py-1.5 mb-3 bg-brand-soft border border-brand/30 rounded text-xs text-brand">
          You are the form teacher - all year-group subjects are available for grade entry.
        </div>
      )}

      {message && <div className={`px-4 py-2 rounded text-xs mb-3 ${failed.length > 0 ? 'bg-danger-soft text-danger' : 'bg-success/10 text-success'}`}>{message}</div>}

      {failed.length > 0 && (
        <div className="bg-danger-soft border border-danger/30 rounded p-3 mb-3 text-xs text-danger">
          <p className="font-semibold mb-1">These students were not saved:</p>
          <ul className="list-disc pl-5 space-y-0.5">
            {failed.map(name => <li key={name}>{name}</li>)}
          </ul>
        </div>
      )}

      {selectedClass && selectedSubject && components.length === 0 && (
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
                    <input type="number" min="0" max={comp.max}
                      value={markOf(g ?? blankGrade(s.id, selectedSubject), comp.key) ?? ''}
                      aria-label={`${comp.label} for ${fullName(s)}`}
                      onChange={e => updateGrade(s.id, comp.key as MarkKey, e.target.value)}
                      className="w-full px-2 py-1.5 rounded border border-line text-center text-sm outline-none focus:border-brand" />
                  </td>
                ))}
                <td className="px-2 py-2 text-center font-semibold">{g?.total ?? '-'}</td>
                <td className="px-2 py-2 text-center">{g?.grade || '-'}</td>
                <td className="px-2 py-2 text-center">
                  {g?.results_status && g.results_status !== 'draft' ? (
                    <span className={`px-2 py-0.5 rounded text-xs font-semibold ${g.results_status === 'approved' ? 'bg-success/10 text-success' : g.results_status === 'submitted' ? 'bg-warning/10 text-warning' : 'bg-danger-soft text-danger'}`}>{g.results_status}</span>
                  ) : <span className="text-muted">-</span>}
                </td>
              </tr>);
            })}</tbody>
          </table>
        </div>
      )}
    </div>
  );
}
