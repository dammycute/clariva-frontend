'use client';

import { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { api, request } from '@/lib/api';
import { useLevels } from '@/lib/use-levels';
import { LoadError } from '@/components/load-error';

interface Cell { class_id: string; teacher_id: string | null; teacher_name: string | null; is_override: boolean; }
interface Grid {
  classes: { id: string; name: string; year_group: string | null; form_teacher: string | null }[];
  subjects: { id: string; name: string; year_group: string | null; default_teacher: string | null; cells: Cell[] }[];
  unmatched_subjects: { id: string; name: string; year_group: string | null }[];
}
interface Teacher { id: string; name: string; }

const NONE = '';

/**
 * Who teaches what, for one level: subjects down the side, classes across the top. A cell shows
 * who teaches that subject in that class today. "All classes" sets one teacher for the whole
 * level; choosing a teacher in one cell gives just that class its own teacher.
 */
export default function TeachingTab() {
  const { names, ready: levelsReady, failed: levelsFailed, retry: retryLevels } = useLevels();
  const [level, setLevel] = useState('');
  const [grid, setGrid] = useState<Grid | null>(null);
  const [teachers, setTeachers] = useState<Teacher[]>([]);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => { if (!level && names.length) setLevel(names[0]); }, [names, level]);

  const load = useCallback(async () => {
    if (!level) return;
    setFailed(false);
    try {
      const [g, staff] = await Promise.all([
        request<Grid>('GET', `/classes/assignments/grid/?year_group=${encodeURIComponent(level)}`),
        api.staff.list(),
      ]);
      setGrid(g);
      setTeachers((staff as { user_id: string; full_name: string; role: string }[])
        .filter(s => s.role === 'Teacher' || s.role === 'Principal')
        .map(s => ({ id: s.user_id, name: s.full_name })));
    } catch {
      setFailed(true);
    }
  }, [level]);

  useEffect(() => { setGrid(null); void load(); }, [load]);

  async function assign(subjectId: string, classes: string[] | 'all', teacher: string | null, done: string) {
    if (busy) return;
    setBusy(true);
    try {
      await request('POST', '/classes/assignments/assign/', { subject: subjectId, classes, teacher });
      toast.success(done);
      await load();
    } catch { /* request() already says why */ }
    setBusy(false);
  }

  async function setFormTeacher(classId: string, teacher: string) {
    if (busy) return;
    setBusy(true);
    try {
      await api.classes.update(classId, { form_teacher: teacher || null } as never);
      toast.success('Form teacher saved');
      await load();
    } catch { /* request() already says why */ }
    setBusy(false);
  }

  if (levelsFailed) return <LoadError what="your levels" onRetry={retryLevels} />;
  if (!levelsReady) return <p className="text-sm text-muted">Loading…</p>;
  if (names.length === 0) {
    return <p className="text-sm text-muted">Switch on at least one level in Settings first.</p>;
  }

  const gaps = grid ? grid.subjects.filter(s => s.cells.some(c => !c.teacher_id)).length : 0;

  return (
    <div>
      <div className="flex flex-wrap items-end gap-3 mb-4">
        <div>
          <label htmlFor="teaching-level" className="block text-xs font-semibold text-muted mb-1">Level</label>
          <select id="teaching-level" value={level} onChange={e => setLevel(e.target.value)}
            className="text-sm border border-line rounded px-3 py-2 bg-surface outline-none min-h-[40px]">
            {names.map(n => <option key={n} value={n}>{n}</option>)}
          </select>
        </div>
        <p className="text-xs text-muted max-w-md">
          Pick a teacher in a box to give that class its own teacher. Use &quot;All classes&quot; to set the same
          teacher for the whole level. Boxes in grey use the subject&apos;s teacher.
        </p>
      </div>

      {failed && <LoadError what="who teaches what" onRetry={load} />}
      {!failed && !grid && <p className="text-sm text-muted">Loading…</p>}

      {grid && grid.classes.length === 0 && (
        <p className="text-sm text-muted bg-surface border border-line rounded p-5">
          There are no {level} classes yet. Create the classes first (Students, then Classes).
        </p>
      )}

      {grid && grid.classes.length > 0 && (
        <>
          {gaps > 0 && (
            <p role="status" className="text-xs text-warning mb-3">
              {gaps} {gaps === 1 ? 'subject has' : 'subjects have'} no teacher in some classes.
            </p>
          )}
          <div className="bg-surface border border-line rounded overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="text-xs font-semibold text-muted bg-page">
                  <th className="text-left px-4 py-3">Subject</th>
                  <th className="text-left px-2 py-3">All classes</th>
                  {grid.classes.map(c => (
                    <th key={c.id} className="text-left px-2 py-3">
                      {c.name}
                      <select aria-label={`Form teacher of ${c.name}`} value={c.form_teacher ?? NONE} disabled={busy}
                        onChange={e => setFormTeacher(c.id, e.target.value)}
                        className="block mt-1 w-full text-xs font-normal border border-line rounded px-2 py-1 bg-surface">
                        <option value={NONE}>No form teacher</option>
                        {teachers.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
                      </select>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {grid.subjects.map(subject => (
                  <tr key={subject.id} className="border-t border-line">
                    <td className="px-4 py-2 font-medium text-ink">{subject.name}</td>
                    <td className="px-2 py-2">
                      <select aria-label={`${subject.name}: same teacher for all ${level} classes`} value={NONE} disabled={busy}
                        onChange={e => { if (e.target.value) void assign(subject.id, 'all', e.target.value, `${subject.name}: one teacher for all ${level}`); }}
                        className="w-full border border-line rounded px-2 py-1 bg-surface">
                        <option value={NONE}>Choose…</option>
                        {teachers.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
                      </select>
                    </td>
                    {grid.classes.map(c => {
                      const cell = subject.cells.find(x => x.class_id === c.id);
                      return (
                        <td key={c.id} className="px-2 py-2">
                          <select aria-label={`${subject.name} in ${c.name}`} value={cell?.teacher_id ?? NONE} disabled={busy}
                            onChange={e => void assign(subject.id, [c.id], e.target.value || null,
                              e.target.value ? `${subject.name} in ${c.name} saved` : `${c.name} uses the subject's teacher again`)}
                            className={`w-full border border-line rounded px-2 py-1 ${cell?.is_override ? 'bg-surface text-ink' : 'bg-page text-muted'}`}>
                            <option value={NONE}>{subject.default_teacher ? "Use the subject's teacher" : 'No teacher'}</option>
                            {teachers.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
                            {cell?.teacher_id && !teachers.some(t => t.id === cell.teacher_id) && (
                              <option value={cell.teacher_id}>{cell.teacher_name}</option>
                            )}
                          </select>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      {grid && grid.unmatched_subjects.length > 0 && (
        <p className="text-xs text-muted mt-4">
          These subjects belong to no level of yours, so they are not shown above:{' '}
          {grid.unmatched_subjects.map(s => `${s.name} (${s.year_group ?? 'no level'})`).join(', ')}.
        </p>
      )}
    </div>
  );
}
