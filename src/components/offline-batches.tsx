'use client';

import { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { api, type OfflineBatch } from '@/lib/api';
import { useAsk } from '@/components/ask';
import { LoadError } from '@/components/load-error';

const TERMS = ['1st Term', '2nd Term', '3rd Term'];
const PARTS: { value: string; label: string }[] = [
  { value: 'exam', label: 'Exams' }, { value: 'ca1', label: 'Test 1' }, { value: 'ca2', label: 'Test 2' },
  { value: 'assignment', label: 'Assignments' }, { value: '', label: 'Other CBTs (not graded)' },
];
const partName = (v: string) => PARTS.find(p => p.value === v)?.label ?? v;
const field = 'px-3 py-2.5 rounded border border-line text-sm outline-none focus:border-brand bg-surface';

/**
 * Which batches of exams are sat on the exam hub. A batch is all offline or all online: every exam in it goes
 * to the hub and cannot be started online.
 */
export function OfflineBatches({ defaultYear }: { defaultYear?: string }) {
  const { confirm } = useAsk();
  const [rows, setRows] = useState<OfflineBatch[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [term, setTerm] = useState(TERMS[0]);
  const [year, setYear] = useState(defaultYear || '');
  const [part, setPart] = useState('exam');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setFailed(false);
    try { setRows(await api.hubs.batches.list()); } catch { setFailed(true); }
  }, []);
  useEffect(() => { load(); }, [load]);
  useEffect(() => { if (defaultYear && !year) setYear(defaultYear); }, [defaultYear, year]);

  async function run(work: () => Promise<unknown>, done: string) {
    if (busy) return;
    setBusy(true);
    try { await work(); toast.success(done); await load(); } catch { /* request() already says why */ }
    setBusy(false);
  }

  const add = () => {
    if (!year.trim()) return;
    run(() => api.hubs.batches.create({ term, academic_year: year.trim(), component: part }),
      `${partName(part)}, ${term} ${year.trim()} now sat on the hub`);
  };

  const remove = async (b: OfflineBatch) => {
    if (!(await confirm({ title: 'Bring this batch back online?', confirmLabel: 'Back online', tone: 'brand',
      message: `${partName(b.component)}, ${b.term} ${b.academic_year} will be sat online again and leave the hub at its next sync. Exams already started on the hub stay there.` }))) return;
    run(() => api.hubs.batches.delete(b.id), 'Back online');
  };

  return (
    <div className="mt-5 pt-4 border-t border-line">
      <h3 className="text-sm font-semibold text-ink mb-1">Exams sat on the hub</h3>
      <p className="text-xs text-muted mb-3">
        Choose a batch of exams to sit on the hub instead of online. Every exam in it goes to the hub and cannot be
        started online. All other exams stay online.
      </p>
      {failed ? <LoadError what="your offline batches" onRetry={load} /> : rows === null ? (
        <p className="text-sm text-muted">Loading…</p>
      ) : (
        <ul className="divide-y divide-line mb-3">
          {rows.length === 0 && <li className="text-sm text-muted py-2">None: every exam is sat online.</li>}
          {rows.map(b => (
            <li key={b.id} className="py-2 flex items-center justify-between gap-3">
              <span className="text-sm text-ink">{partName(b.component)} · {b.term} {b.academic_year}</span>
              <button type="button" disabled={busy} onClick={() => remove(b)}
                className="text-xs text-brand cursor-pointer disabled:opacity-50">Back online</button>
            </li>
          ))}
        </ul>
      )}
      <div className="flex flex-wrap gap-2">
        <label className="sr-only" htmlFor="batch-part">Which exams</label>
        <select id="batch-part" value={part} onChange={e => setPart(e.target.value)} className={field}>
          {PARTS.map(p => <option key={p.value} value={p.value}>{p.label}</option>)}
        </select>
        <label className="sr-only" htmlFor="batch-term">Term</label>
        <select id="batch-term" value={term} onChange={e => setTerm(e.target.value)} className={field}>
          {TERMS.map(t => <option key={t}>{t}</option>)}
        </select>
        <label className="sr-only" htmlFor="batch-year">Academic year</label>
        <input id="batch-year" value={year} onChange={e => setYear(e.target.value)} placeholder="2026/2027"
          className={`${field} w-28`} />
        <button type="button" disabled={busy || !year.trim()} onClick={add}
          className="text-sm px-4 py-2.5 rounded bg-brand text-brand-ink hover:opacity-90 disabled:opacity-50 cursor-pointer min-h-[44px]">
          Sit on the hub
        </button>
      </div>
    </div>
  );
}
