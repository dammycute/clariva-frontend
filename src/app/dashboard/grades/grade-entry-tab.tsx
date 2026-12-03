'use client';

import { useGrading } from '@/lib/use-grading';
import { SubjectSplit } from '@/components/subject-split';
import { useLevels } from '@/lib/use-levels';
import { useState, useEffect } from 'react';
import { api, auth } from '@/lib/api';
import { GradeApproval } from '@/components/grade-approval';
import { saveClassGrades, type GradeSaveRow } from '@/lib/grade-save';
import { useSchoolTerm } from '@/lib/use-school-term';
import Link from 'next/link';
import { CountsPanel } from '@/components/cbt/counts-panel';

const MARK_KEYS = ['ca1', 'ca2', 'assignment', 'exam'] as const;

interface Grade {
  id: string; student: string; student_name: string; subject: string; term: string; academic_year: string;
  ca1: number | null; ca2: number | null; assignment: number | null; exam: number | null;
  total: number | null; grade: string | null; results_status?: string;
}
interface Student { id: string; first_name: string; last_name: string; class_group: string | null; }
interface Subject { id: string; name: string; year_group: string | null; }
interface Cls { id: string; name: string; year_group: string | null; }

const TERMS = ['1st Term', '2nd Term', '3rd Term'];

function calcGrade(total: number, maxPossible: number, boundaries: { name: string; min_pct: number }[]): string {
  if (maxPossible === 0 || boundaries.length === 0) return '-';
  const pct = (total / maxPossible) * 100;
  for (const g of [...boundaries].sort((a, b) => b.min_pct - a.min_pct)) {
    if (pct >= g.min_pct) return g.name;
  }
  return boundaries[boundaries.length - 1]?.name || '-';
}

const fullName = (s: { first_name: string; last_name: string }) => `${s.first_name} ${s.last_name}`.trim();

const markOf = (g: Grade, key: string): number | null => {
  const marks: Record<string, number | null> = { ca1: g.ca1, ca2: g.ca2, assignment: g.assignment, exam: g.exam };
  return marks[key] ?? null;
};

export default function GradeEntryTab({ onRefresh }: { onRefresh: () => void }) {
  const levelList = useLevels();
  const YEAR_GROUPS = levelList.names;
  const [clsList, setClsList] = useState<Cls[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [existingGrades, setExistingGrades] = useState<Grade[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [selectedClass, setSelectedClass] = useState('');
  const [selectedSubject, setSelectedSubject] = useState('');
  const { term, academicYear, setTerm, setAcademicYear } = useSchoolTerm();
  const [marks, setMarks] = useState<Record<string, Record<string, string>>>({});
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [failed, setFailed] = useState<string[]>([]);
  const [saveFailed, setSaveFailed] = useState(false);

  async function loadAll() {
    setLoading(true);
    setError('');
    try {
      const [clsRes, subRes] = await Promise.all([api.classes.list(), api.subjects.list()]);
      setClsList(clsRes as Cls[]);
      setSubjects(subRes as Subject[]);

    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load data');
    } finally {
      setLoading(false);
    }
  }
  useEffect(() => { loadAll(); }, []);

  // Only the class on the screen: its students, and its grades for this subject and term. Loading the whole
  // school's grades for every term made this page slower every term.
  useEffect(() => {
    if (!selectedClass) { setStudents([]); return; }
    let live = true;
    api.students.list({ class_id: selectedClass, status: 'active' })
      .then(s => { if (live) setStudents(s as Student[]); })
      .catch(() => { if (live) setError('The students of this class could not be loaded. Try again.'); });
    return () => { live = false; };
  }, [selectedClass]);

  const gradeParams = () => ({ class_id: selectedClass, subject: selectedSubject, term, academic_year: academicYear });
  // The boxes appear only once the grades for what is on the screen have arrived, so a late answer can never wipe
  // marks that were already typed.
  const gradeKey = [selectedClass, selectedSubject, term, academicYear].join('|');
  const [gradesFor, setGradesFor] = useState('');
  async function reloadGrades() { setExistingGrades(await api.grades.list(gradeParams()) as Grade[]); }
  useEffect(() => {
    if (!selectedClass || !selectedSubject || !term) { setExistingGrades([]); setGradesFor(''); return; }
    let live = true;
    api.grades.list(gradeParams())
      .then(g => { if (live) { setExistingGrades(g as Grade[]); setGradesFor(gradeKey); } })
      .catch(() => { if (live) setError('The grades could not be loaded. Try again.'); });
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedClass, selectedSubject, term, academicYear]);

  const selectedCls = clsList.find(c => String(c.id) === selectedClass);
  const yg = selectedCls?.year_group || '';
  const { grading, retry: retryGrading } = useGrading(yg || null, selectedSubject || null);
  const activeComponents = (grading?.components || []).filter(
    c => c.enabled !== false && (MARK_KEYS as readonly string[]).includes(c.key),
  );
  const totalMaxPossible = activeComponents.reduce((sum, c) => sum + c.max, 0);

  const classStudents = students.filter(s => String(s.class_group) === selectedClass);
  const ygSubjects = subjects.filter(s => s.year_group === yg);

  useEffect(() => {
    if (!selectedSubject || !term) return;
    const existing = existingGrades.filter(
      g => g.subject === selectedSubject && g.term === term && g.academic_year === academicYear,
    );
    const map: Record<string, Record<string, string>> = {};
    for (const g of existing) {
      const entry: Record<string, string> = {};
      for (const comp of activeComponents) {
        const value = markOf(g, comp.key);
        entry[comp.key] = value != null ? String(value) : '';
      }
      map[g.student] = entry;
    }
    setMarks(map);
  }, [selectedClass, selectedSubject, term, academicYear, existingGrades, grading]);

  function updateMark(studentId: string, field: string, value: string) {
    setMarks(prev => ({
      ...prev,
      [studentId]: { ...(prev[studentId] || {}), [field]: value },
    }));
  }

  /** Empty boxes stay empty (a blank mark is not a zero). */
  function enteredTotal(studentId: string): number {
    const s = marks[studentId];
    if (!s) return 0;
    return activeComponents.reduce((sum, comp) => sum + (parseFloat(s[comp.key]) || 0), 0);
  }

  function getGradeValue(studentId: string): string {
    return calcGrade(enteredTotal(studentId), totalMaxPossible, grading?.grade_boundaries || []);
  }

  function isBlank(value: string | undefined): boolean {
    return value == null || value.trim() === '';
  }

  async function handleSave() {
    setMessage('');
    setFailed([]);
    const rows: GradeSaveRow[] = [];
    for (const student of classStudents) {
      const s = marks[student.id];
      if (!s) continue;
      const existing = existingGrades.some(
        g => g.student === student.id && g.subject === selectedSubject
          && g.term === term && g.academic_year === academicYear,
      );
      if (!existing && activeComponents.every(comp => isBlank(s[comp.key]))) continue;
      const row: GradeSaveRow = { student: student.id };
      for (const comp of activeComponents) row[comp.key] = isBlank(s[comp.key]) ? null : Number(s[comp.key]);
      rows.push(row);
    }

    setSaving(true);
    try {
      // The server checks the mark limits, works out the totals and keeps subject lists in step.
      const result = await saveClassGrades(selectedSubject, term, academicYear, rows);
      setMessage(result.message);
      if (!result.ok) {
        setFailed(Object.entries(result.rows).map(([id, why]) => {
          const student = classStudents.find(s => s.id === id);
          return `${student ? fullName(student) : 'A student'} (${why})`;
        }));
        setSaveFailed(true);
        return;                      // no reload: what was typed stays on the screen
      }
      setSaveFailed(false);
      try {
        await reloadGrades();
        onRefresh();
      } catch {
        setMessage(`${result.message} The list could not be refreshed, so reload the page.`);
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <div>
      <div className="flex items-center gap-3 mb-4 flex-wrap">
        <select value={selectedClass} onChange={e => { setSelectedClass(e.target.value); setSelectedSubject(''); }}
          aria-label="Class"
          className="text-sm border border-line rounded px-3 py-2 bg-surface text-ink outline-none">
          <option value="">Select class</option>
          {YEAR_GROUPS.map(yg => (
            <optgroup key={yg} label={yg}>
              {clsList.filter(c => c.year_group === yg).map(c => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </optgroup>
          ))}
        </select>
        {ygSubjects.length > 0 && (
          <select value={selectedSubject} onChange={e => setSelectedSubject(e.target.value)}
            aria-label="Subject"
            className="text-sm border border-line rounded px-3 py-2 bg-surface text-ink outline-none">
            <option value="">Select subject</option>
            {ygSubjects.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        )}
        <select value={term} onChange={e => setTerm(e.target.value)} aria-label="Term"
          className="text-sm border border-line rounded px-3 py-2 bg-surface text-ink outline-none">
          {TERMS.map(t => <option key={t} value={t}>{t}</option>)}
        </select>
        <input value={academicYear} onChange={e => setAcademicYear(e.target.value)} aria-label="Academic year"
          className="text-sm border border-line rounded px-3 py-2 bg-surface text-ink outline-none w-[130px]" />
        {auth.getRole() === 'school_admin' && (
          <Link href="/dashboard/grades?tab=settings"
            className="text-sm px-4 py-2 rounded border border-line text-ink hover:bg-surface-2">
            Edit grading system
          </Link>
        )}
        {selectedSubject && (
          <button onClick={handleSave} disabled={saving || classStudents.length === 0}
            className="text-sm px-4 py-2 rounded bg-brand text-brand-ink hover:opacity-90 disabled:opacity-50">
            {saving ? 'Saving…' : 'Save Grades'}
          </button>
        )}
      </div>

      {selectedSubject && auth.getRole() === 'school_admin' && (
        <GradeApproval
          classId={selectedClass} subjectId={selectedSubject} term={term} academicYear={academicYear}
          grades={existingGrades.filter(g => g.subject === selectedSubject && g.term === term
            && g.academic_year === academicYear && classStudents.some(s => s.id === g.student))}
          onDone={() => { reloadGrades().catch(() => {}); }}
        />
      )}

      {selectedSubject && activeComponents.length > 0 && (
        <CountsPanel classId={selectedClass} subjectId={selectedSubject} term={term} academicYear={academicYear}
          parts={activeComponents}
          onChanged={() => { reloadGrades().catch(() => {}); }} />
      )}

      {message && (
        <div role="status" className={`px-4 py-2 rounded text-xs mb-3 ${saveFailed ? 'bg-danger-soft text-danger' : 'bg-success/10 text-success'}`}>
          {message}
        </div>
      )}

      {failed.length > 0 && (
        <div className="bg-danger-soft border border-danger/30 rounded p-3 mb-3 text-xs text-danger">
          <p className="font-semibold mb-1">Fix these, then save again:</p>
          <ul className="list-disc pl-5 space-y-0.5">
            {failed.map(name => <li key={name}>{name}</li>)}
          </ul>
        </div>
      )}

      {grading && activeComponents.length > 0 && (
        <div className="flex flex-wrap gap-3 mb-3 text-xs text-muted">
          {activeComponents.map(comp => (
            <span key={comp.key}>{comp.label}: <strong className="text-ink">/{comp.max}</strong></span>
          ))}
          <span>Total: <strong className="text-ink">/{totalMaxPossible}</strong></span>
          {selectedSubject && <SubjectSplit subjectId={selectedSubject} scale={grading} onChanged={retryGrading} />}
        </div>
      )}

      {error && (
        <div className="bg-danger-soft border border-danger/30 text-danger rounded p-6 text-center mb-4">
          <p className="text-sm mb-3">{error}</p>
          <button onClick={loadAll} className="text-sm px-4 py-2 rounded bg-danger text-brand-ink hover:bg-danger">Try Again</button>
        </div>
      )}

      {!loading && activeComponents.length === 0 && !error && (
        <div className="bg-warning/10 border border-warning/30 text-warning rounded p-4 text-xs mb-4">
          No marking components are switched on in your grading settings. An administrator must turn them on first.
        </div>
      )}

      <div className="bg-surface border border-line rounded overflow-x-auto">
        {loading ? <div className="p-8 text-center text-sm text-muted">Loading…</div>
        : !selectedClass ? (
          <div className="p-8 text-center text-sm text-muted">Select a class and subject to enter grades.</div>
        ) : !selectedSubject ? (
          <div className="p-8 text-center text-sm text-muted">{ygSubjects.length === 0 ? 'No subjects for this year group.' : 'Select a subject.'}</div>
        ) : classStudents.length === 0 ? (
          <div className="p-8 text-center text-sm text-muted">No active students in this class.</div>
        ) : gradesFor !== gradeKey ? (
          <div role="status" className="p-8 text-center text-sm text-muted">Loading grades…</div>
        ) : (
          <table className="w-full text-xs">
            <thead>
              <tr className="text-xs font-semibold text-muted bg-page">
                <th className="text-left px-4 py-3">#</th><th className="text-left px-4 py-3">Student</th>
                {activeComponents.map(comp => (
                  <th key={comp.key} className="text-center px-2 py-3">{comp.label}<br/><span className="text-xs font-normal">({comp.max})</span></th>
                ))}
                <th className="text-center px-2 py-3">Total<br/><span className="text-xs font-normal">({totalMaxPossible})</span></th>
                <th className="text-center px-2 py-3">Grade</th>
              </tr>
            </thead>
            <tbody>
              {classStudents.map((student, idx) => {
                const total = enteredTotal(student.id);
                const gradeLetter = getGradeValue(student.id);
                const s = marks[student.id] || {};
                return (
                  <tr key={student.id} className="hover:bg-page border-t border-line">
                    <td className="px-4 py-2 text-muted">{idx + 1}</td>
                    <td className="px-4 py-2 font-semibold">{fullName(student)}</td>
                    {activeComponents.map(comp => (
                      <td key={comp.key} className="px-2 py-2">
                        <input type="number" min="0" max={comp.max} value={s[comp.key] || ''}
                          aria-label={`${comp.label} for ${fullName(student)}`}
                          onChange={e => updateMark(student.id, comp.key, e.target.value)}
                          className="w-full px-2 py-1.5 rounded border border-line text-center text-sm outline-none focus:border-brand" />
                      </td>
                    ))}
                    <td className="px-2 py-2 text-center font-semibold">{total > 0 ? total : '-'}</td>
                    <td className="px-2 py-2 text-center">
                      {total > 0 && (
                        <span className={`px-2 py-0.5 rounded text-xs font-semibold ${
                          gradeLetter === 'F9' || gradeLetter === 'F' ? 'bg-danger-soft text-danger' :
                          gradeLetter === 'A1' || gradeLetter === 'A' ? 'bg-success/10 text-success' :
                          'bg-warning/10 text-warning'
                        }`}>{gradeLetter}</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
