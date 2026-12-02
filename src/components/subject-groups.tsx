'use client';

import { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { api, type SubjectGroup } from '@/lib/api';
import { useLevels } from '@/lib/use-levels';
import { useSchoolTerm } from '@/lib/use-school-term';
import { LoadError } from '@/components/load-error';
import { useAsk } from '@/components/ask';

interface Subject { id: string; name: string; year_group: string | null; }
interface Cls { id: string; name: string; year_group: string | null; }

/**
 * Optional groups of subjects for a level, such as Science, Arts or Commercial in SS1. A group
 * does nothing until you give it to a class: then its subjects are ticked for those students.
 */
export function SubjectGroups() {
  const { confirm } = useAsk();
  const { names, ready, failed: levelsFailed, retry: retryLevels } = useLevels();
  const { academicYear } = useSchoolTerm();
  const [level, setLevel] = useState('');
  const [groups, setGroups] = useState<SubjectGroup[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [classes, setClasses] = useState<Cls[]>([]);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [name, setName] = useState('');
  const [picked, setPicked] = useState<string[]>([]);
  const [target, setTarget] = useState<Record<string, string>>({});

  useEffect(() => { if (!level && names.length) setLevel(names[names.length - 1]); }, [names, level]);

  const load = useCallback(async () => {
    if (!level) return;
    setFailed(false);
    try {
      const [g, s, c] = await Promise.all([
        api.subjectGroups.list({ year_group: level }), api.subjects.list({ year_group: level }), api.classes.list(),
      ]);
      setGroups((g as SubjectGroup[]).filter(x => x.year_group.toLowerCase() === level.toLowerCase()));
      setSubjects(s as Subject[]);
      setClasses((c as Cls[]).filter(x => (x.year_group ?? '').toLowerCase() === level.toLowerCase()));
    } catch { setFailed(true); }
  }, [level]);
  useEffect(() => { void load(); }, [load]);

  async function run(work: () => Promise<unknown>, done: string) {
    if (busy) return;
    setBusy(true);
    try { await work(); toast.success(done); await load(); } catch { /* request() already says why */ }
    setBusy(false);
  }

  if (levelsFailed) return <LoadError what="your levels" onRetry={retryLevels} />;
  if (!ready || names.length === 0) return null;

  const subjectName = (id: string) => subjects.find(s => s.id === id)?.name ?? 'A subject';

  return (
    <section aria-labelledby="subject-groups-heading" className="mt-8">
      <h2 id="subject-groups-heading" className="text-base font-semibold text-ink">Subject groups</h2>
      <p className="text-xs text-muted mb-3">
        For schools that split a level into streams. Make a group, then give it to a class to tick its subjects for those students.
        Schools that do not use streams can ignore this.
      </p>
      <label htmlFor="group-level" className="block text-xs font-semibold text-muted mb-1">Level</label>
      <select id="group-level" value={level} onChange={e => setLevel(e.target.value)}
        className="text-sm border border-line rounded px-3 py-2 bg-surface outline-none min-h-[40px] mb-4">
        {names.map(n => <option key={n} value={n}>{n}</option>)}
      </select>

      {failed && <LoadError what="the subject groups" onRetry={load} />}

      {!failed && groups.length === 0 && <p className="text-sm text-muted mb-3">No groups for {level} yet.</p>}
      <ul className="space-y-3 mb-5">
        {groups.map(g => (
          <li key={g.id} className="bg-surface border border-line rounded p-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-sm font-semibold text-ink">{g.name}</p>
                <p className="text-xs text-muted">{g.subjects.map(subjectName).join(', ') || 'No subjects'}</p>
              </div>
              <button disabled={busy} onClick={async () => {
                if (await confirm({ title: `Delete the group ${g.name}?`, message: 'Subjects already ticked for students stay ticked.', confirmLabel: 'Delete' })) {
                  void run(() => api.subjectGroups.delete(g.id), `${g.name} deleted`);
                }
              }} className="text-xs text-danger hover:underline">Delete</button>
            </div>
            <div className="flex flex-wrap items-center gap-2 mt-3">
              <select aria-label={`Class to give ${g.name} to`} value={target[g.id] ?? ''}
                onChange={e => setTarget(t => ({ ...t, [g.id]: e.target.value }))}
                className="text-sm border border-line rounded px-3 py-2 bg-surface">
                <option value="">Choose a class</option>
                {classes.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
              <button disabled={busy || !target[g.id] || !academicYear}
                onClick={async () => {
                  const cls = classes.find(c => c.id === target[g.id]);
                  if (!cls || !(await confirm({ title: `Give ${g.name} to ${cls.name}?`, message: `Tick the ${g.name} subjects for every active student in ${cls.name} for ${academicYear}.`, confirmLabel: 'Give to class', tone: 'brand' }))) return;
                  void run(async () => {
                    const r = await api.subjectGroups.apply(g.id, { class_id: cls.id, academic_year: academicYear });
                    toast(`${r.subjects_added} subject${r.subjects_added === 1 ? '' : 's'} ticked for ${r.students} students`);
                  }, `${g.name} given to ${cls.name}`);
                }}
                className="text-sm px-3.5 py-2 rounded bg-brand text-brand-ink hover:opacity-90 disabled:opacity-50">
                Give to this class
              </button>
            </div>
          </li>
        ))}
      </ul>

      <form onSubmit={e => {
        e.preventDefault();
        if (!name.trim() || picked.length === 0) return;
        void run(() => api.subjectGroups.create({ name: name.trim(), year_group: level, subjects: picked }), `${name.trim()} saved`)
          .then(() => { setName(''); setPicked([]); });
      }} className="bg-surface border border-line rounded p-4">
        <label htmlFor="group-name" className="block text-xs font-semibold text-muted mb-1">New group for {level}</label>
        <input id="group-name" value={name} onChange={e => setName(e.target.value)} maxLength={60} placeholder="For example Science"
          className="px-3 py-2 rounded border border-line text-sm outline-none focus:border-brand mb-3 w-full max-w-xs" />
        <fieldset>
          <legend className="text-xs font-semibold text-muted mb-1">Subjects in the group</legend>
          <div className="grid sm:grid-cols-2 gap-1.5">
            {subjects.map(s => (
              <label key={s.id} className="flex items-center gap-2 text-sm text-ink">
                <input type="checkbox" checked={picked.includes(s.id)}
                  onChange={e => setPicked(p => e.target.checked ? [...p, s.id] : p.filter(x => x !== s.id))}
                  className="w-4 h-4 accent-brand" />
                {s.name}
              </label>
            ))}
          </div>
        </fieldset>
        <button type="submit" disabled={busy || !name.trim() || picked.length === 0}
          className="mt-3 text-sm px-3.5 py-2 rounded bg-brand text-brand-ink hover:opacity-90 disabled:opacity-50">Save group</button>
      </form>
    </section>
  );
}
