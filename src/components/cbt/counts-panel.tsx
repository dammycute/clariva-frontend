'use client';

import { useCallback, useEffect, useState } from 'react';
import { request } from '@/lib/api';

export interface Part { key: string; label: string; max: number }
interface Row { id: string; title: string; component: string; status: string; taken: number; students: number; scores_visible: boolean }

/**
 * Every CBT set for this class and subject this term, with a choice of which part of the grade each one
 * counts towards (or none). Several CBTs on the same part are averaged, so a teacher can set as many tests
 * and assignments as they like and tick the ones that count.
 */
export function CountsPanel({ classId, subjectId, term, academicYear, parts, onChanged }: {
  classId: string; subjectId: string; term: string; academicYear: string; parts: Part[]; onChanged: () => void;
}) {
  const [rows, setRows] = useState<Row[] | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState('');

  const load = useCallback(async () => {
    try {
      const q = new URLSearchParams({ class_id: classId, subject_id: subjectId, term, academic_year: academicYear });
      const data = await request<Row[]>('GET', `/grades/assessments/?${q}`);
      setRows(Array.isArray(data) ? data : []);
      setError('');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'The CBT list could not be loaded.');
    }
  }, [classId, subjectId, term, academicYear]);

  useEffect(() => { setRows(null); void load(); }, [load]);

  async function choose(row: Row, component: string) {
    setBusy(row.id); setError('');
    try {
      await request('POST', '/grades/count_assessment/', { exam_id: row.id, class_id: classId, component });
      await load();
      onChanged();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'That could not be changed.');
    } finally {
      setBusy('');
    }
  }

  if (error && rows === null) return <p role="alert" className="text-xs text-danger mb-3">{error}</p>;
  if (!rows || rows.length === 0) return null;

  return (
    <details className="bg-surface border border-line rounded mb-4" open>
      <summary className="px-4 py-2.5 text-sm font-semibold text-ink cursor-pointer">
        CBTs for this subject ({rows.length})
      </summary>
      <div className="px-4 pb-3">
        <p className="text-xs text-muted mb-2">
          Choose what each one counts towards. CBTs on the same part are averaged. A student who did not sit one is
          skipped, not given a zero. Save your typed marks first: changing this reloads the scores.
        </p>
        {error && <p role="alert" className="text-xs text-danger mb-2">{error}</p>}
        <ul className="divide-y divide-line">
          {rows.map(r => (
            <li key={r.id} className="flex items-center justify-between gap-3 py-2 flex-wrap">
              <div className="min-w-0">
                <p className="text-sm text-ink font-medium truncate">{r.title}</p>
                <p className="text-xs text-muted">
                  {r.taken} of {r.students} sat it{r.scores_visible ? '' : ' · scores are held, so not counted yet'}
                </p>
              </div>
              <select value={r.component} disabled={busy === r.id} aria-label={`What ${r.title} counts towards`}
                onChange={e => { void choose(r, e.target.value); }}
                className="text-sm border border-line rounded px-3 py-1.5 bg-surface text-ink outline-none">
                <option value="">Not counted</option>
                {parts.map(p => <option key={p.key} value={p.key}>{p.label} (out of {p.max})</option>)}
              </select>
            </li>
          ))}
        </ul>
      </div>
    </details>
  );
}
