'use client';

import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { api, type ExamOfficer } from '@/lib/api';

interface StaffRow { user_id: string; full_name?: string; first_name?: string; last_name?: string; role?: string }

/**
 * For an exam sat on the hub: the teacher who holds the second unlock code. The principal holds the first.
 * Both codes must be typed on the hub to open the exam. Shows nothing for an exam sat online.
 */
export function HubOfficerPicker({ examId }: { examId: string }) {
  const [state, setState] = useState<ExamOfficer | null>(null);
  const [teachers, setTeachers] = useState<StaffRow[]>([]);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api.hubs.officer(examId).then(s => {
      setState(s);
      if (s.offline) api.staff.list().then(list => setTeachers((list as StaffRow[]).filter(t => t.role === 'Teacher'))).catch(() => undefined);
    }).catch(() => setState(null));
  }, [examId]);

  if (!state?.offline) return null;

  async function pick(id: string) {
    if (!id || busy) return;
    setBusy(true);
    try {
      setState(await api.hubs.setOfficer(examId, id));
      toast.success('Exam teacher set. They will find their unlock code under My account.');
    } catch { /* request() already says why */ }
    setBusy(false);
  }

  const name = (t: StaffRow) => t.full_name || `${t.first_name ?? ''} ${t.last_name ?? ''}`.trim() || 'Teacher';
  return (
    <div className="mb-5 bg-surface border border-line rounded p-4">
      <h2 className="text-sm font-semibold text-ink mb-1">Opening this exam on the hub</h2>
      <p className="text-xs text-muted mb-3">
        The exam opens on the hub only when two codes are typed together: one held by{' '}
        {state.principals.length ? state.principals.join(', ') : 'the principal'}, one held by the exam teacher.
        Each person finds their code under My account.
      </p>
      <label htmlFor="exam-officer" className="block text-xs font-semibold text-muted mb-1">Exam teacher</label>
      <select id="exam-officer" disabled={busy} value={state.officer?.id ?? ''} onChange={e => pick(e.target.value)}
        className="w-full max-w-sm px-3 py-2.5 rounded border border-line text-sm outline-none focus:border-brand bg-surface">
        <option value="" disabled>Choose a teacher…</option>
        {state.officer && !teachers.some(t => t.user_id === state.officer?.id) && (
          <option value={state.officer.id}>{state.officer.name}</option>
        )}
        {teachers.map(t => <option key={t.user_id} value={t.user_id}>{name(t)}</option>)}
      </select>
      {!state.officer && <p className="text-xs text-warning mt-2">Until a teacher is chosen, this exam cannot be opened on the hub.</p>}
    </div>
  );
}
