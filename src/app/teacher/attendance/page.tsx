'use client';

import { useState, useEffect, useCallback } from 'react';
import { api, request } from '@/lib/api';
import { today } from '@/lib/dates';

interface Class { id: string; name: string; }
interface Student { id: string; first_name: string; last_name: string; admission_no: string; }

const STATES = ['present', 'absent', 'late'] as const;
const ON: Record<string, string> = {
  present: 'bg-success/10 text-success', late: 'bg-warning/10 text-warning', absent: 'bg-danger-soft text-danger',
};

export default function TeacherAttendancePage() {
  const [classes, setClasses] = useState<Class[]>([]);
  const [selectedClass, setSelectedClass] = useState('');
  const [students, setStudents] = useState<Student[]>([]);
  const [date, setDate] = useState(today);
  const [attendance, setAttendance] = useState<Record<string, string>>({});
  const [alreadySaved, setAlreadySaved] = useState(false);
  const [loading, setLoading] = useState(false);
  const [loadFailed, setLoadFailed] = useState(false);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    api.classes.list({ teacher_id: 'me' }).then(d => setClasses(d as Class[]))
      .catch(() => setNotice({ ok: false, text: 'Your classes could not be loaded.' }));
  }, []);

  const load = useCallback(async (isCurrent: () => boolean) => {
    if (!selectedClass) { setStudents([]); return; }
    setLoading(true);
    setLoadFailed(false);
    try {
      const [stu, att] = await Promise.all([
        api.students.list({ class_id: selectedClass, status: 'active' }),
        api.attendance.list({ class_id: selectedClass, date }),
      ]) as [Student[], { student: string; status: string }[]];
      if (!isCurrent()) return;       // the teacher has already picked another class or day
      const saved = Object.fromEntries(att.map(a => [a.student, a.status]));
      setStudents(stu);
      setAlreadySaved(att.length > 0);
      setAttendance(Object.fromEntries(stu.map(s => [s.id, saved[s.id] || 'present'])));
    } catch {
      // Never show default "present" marks when the saved ones could not be read.
      if (isCurrent()) { setStudents([]); setLoadFailed(true); }
    } finally {
      if (isCurrent()) setLoading(false);
    }
  }, [selectedClass, date]);

  useEffect(() => {
    let current = true;
    setNotice(null);
    void load(() => current);
    return () => { current = false; };
  }, [load]);

  async function saveAll() {
    if (saving || students.length === 0) return;
    setSaving(true);
    setNotice(null);
    try {
      const done = await request<{ created: number; updated: number; unchanged: number }>(
        'POST', '/attendance/mark_class/', {
          class_id: selectedClass, date,
          records: students.map(s => ({ student: s.id, status: attendance[s.id] || 'present' })),
        });
      setAlreadySaved(true);
      setNotice({ ok: true, text: `Saved. ${done.created} new, ${done.updated} corrected, ${done.unchanged} unchanged.` });
    } catch (err) {
      // The choices on screen are kept, so the teacher can try again.
      setNotice({ ok: false, text: `Not saved. ${err instanceof Error ? err.message : 'Please try again.'}` });
    } finally {
      setSaving(false);
    }
  }

  const setAll = (status: string) => setAttendance(Object.fromEntries(students.map(s => [s.id, status])));

  return (
    <div>
      <h1 className="text-xl font-semibold text-ink mb-1">Mark Attendance</h1>
      <p className="text-xs text-muted mb-5">For your assigned classes. You can correct the last 7 days.</p>

      <div className="flex flex-wrap items-center gap-3 mb-4">
        <select value={selectedClass} onChange={e => setSelectedClass(e.target.value)} aria-label="Class"
          disabled={saving} className="text-sm border border-line rounded px-3 py-2 bg-surface outline-none">
          <option value="">Select class</option>
          {classes.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
        <input type="date" value={date} max={today()} onChange={e => setDate(e.target.value)} aria-label="Date"
          disabled={saving} className="text-sm border border-line rounded px-3 py-2 bg-surface outline-none" />
      </div>

      {notice && (
        <p role={notice.ok ? 'status' : 'alert'}
          className={`mb-3 rounded px-3 py-2 text-sm ${notice.ok ? 'bg-success/10 text-success' : 'bg-danger-soft text-danger'}`}>
          {notice.text}
        </p>
      )}

      {selectedClass && (loading ? (
        <p className="p-6 text-sm text-muted">Loading…</p>
      ) : loadFailed ? (
        <p role="alert" className="p-4 rounded bg-danger-soft text-sm text-danger">
          This day could not be loaded, so nothing can be saved. Check your connection and choose the date again.
        </p>
      ) : (
        <div className="bg-surface border border-line rounded overflow-hidden">
          <div className="px-4 py-2.5 border-b border-line bg-page flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold text-ink">
              {students.length} students{alreadySaved ? ' · already marked for this day' : ''}
            </span>
            <div className="flex gap-1.5">
              <button onClick={() => setAll('present')} className="text-xs px-2 py-1 rounded bg-success/10 text-success font-semibold">All Present</button>
              <button onClick={() => setAll('absent')} className="text-xs px-2 py-1 rounded bg-danger-soft text-danger font-semibold">All Absent</button>
              <button onClick={saveAll} disabled={saving || students.length === 0}
                className="text-xs px-3 py-1 rounded bg-brand text-brand-ink font-semibold disabled:opacity-50">
                {saving ? 'Saving…' : 'Save'}
              </button>
            </div>
          </div>
          {students.map(s => (
            <div key={s.id} className="px-4 py-2.5 flex items-center justify-between gap-3 border-b border-line last:border-b-0 hover:bg-page">
              <div className="min-w-0">
                <p className="text-xs font-semibold text-ink truncate">{s.first_name} {s.last_name}</p>
                <p className="text-xs text-muted">{s.admission_no}</p>
              </div>
              <div role="group" aria-label={`Attendance for ${s.first_name} ${s.last_name}`} className="flex gap-1">
                {STATES.map(st => (
                  <button key={st} aria-pressed={attendance[s.id] === st}
                    onClick={() => setAttendance(a => ({ ...a, [s.id]: st }))}
                    className={`text-xs px-2.5 py-1 rounded font-semibold capitalize ${attendance[s.id] === st ? ON[st] : 'bg-surface-2 text-muted'}`}>
                    {st}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}
