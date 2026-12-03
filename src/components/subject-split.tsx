'use client';

import { useState } from 'react';
import { request, ApiError, type GradingScale } from '@/lib/api';
import { Modal } from '@/components/ui/modal';
import { Button } from '@/components/ui/button';

type Part = GradingScale['components'][number];

/**
 * Lets a subject's teacher choose how the marks are split for their own subject (for example CA 30 and exam 70,
 * where the school uses 40 and 60). The total must stay the school's total, so results stay comparable.
 */
export function SubjectSplit({ subjectId, scale, onChanged }: {
  subjectId: string; scale: GradingScale & { school_components?: Part[] }; onChanged: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [parts, setParts] = useState<Part[]>([]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const total = scale.total_possible;
  const sum = parts.filter(p => p.enabled).reduce((a, p) => a + (Number(p.max) || 0), 0);

  function show() {
    setParts(scale.components.map(p => ({ ...p })));
    setError('');
    setOpen(true);
  }

  function change(key: string, patch: Partial<Part>) {
    setParts(ps => ps.map(p => (p.key === key ? { ...p, ...patch } : p)));
  }

  async function run(method: 'PUT' | 'DELETE') {
    setBusy(true); setError('');
    try {
      await request(method, `/exams/subject-grading/${subjectId}/`,
        method === 'PUT' ? { components: parts.map(p => ({ ...p, max: Number(p.max) || 0 })) } : undefined);
      setOpen(false);
      onChanged();
    } catch (e) {
      setError(e instanceof ApiError || e instanceof Error ? e.message : 'The split could not be saved.');
    } finally { setBusy(false); }
  }

  return (
    <>
      <button type="button" onClick={show} className="text-xs underline underline-offset-2 text-brand cursor-pointer">
        {scale.is_custom ? 'Change this subject’s split' : 'Set a different split for this subject'}
      </button>
      {open && (
        <Modal title="Marks split for this subject" onClose={() => setOpen(false)} width={460}>
          <div className="px-5 pb-5 pt-3">
            <p className="text-sm text-muted">
              Choose how the {total} marks are shared. Only this subject changes. Grade letters stay the school’s.
            </p>
            <div className="mt-4 space-y-2">
              {parts.map(p => (
                <div key={p.key} className="flex items-center gap-3">
                  <label className="flex items-center gap-2 w-40 text-sm text-ink">
                    <input type="checkbox" checked={p.enabled} onChange={e => change(p.key, { enabled: e.target.checked, max: e.target.checked ? p.max : 0 })} />
                    {p.label}
                  </label>
                  <input type="number" min={0} max={1000} aria-label={`${p.label} marks`} disabled={!p.enabled}
                    value={p.enabled ? p.max : ''} onChange={e => change(p.key, { max: Number(e.target.value) })}
                    className="w-24 h-9 px-2 border border-line rounded bg-surface text-sm" />
                </div>
              ))}
            </div>
            <p role="status" className={`mt-3 text-sm ${sum === total ? 'text-success' : 'text-danger'}`}>
              Total: {sum} of {total}{sum === total ? '' : ' (it must be exactly ' + total + ')'}
            </p>
            {error && <p role="alert" className="mt-2 text-sm text-danger">{error}</p>}
            <div className="mt-5 flex flex-wrap gap-2 justify-end">
              {scale.is_custom && (
                <Button variant="secondary" onClick={() => run('DELETE')} disabled={busy}>Use the school’s split</Button>
              )}
              <Button onClick={() => run('PUT')} disabled={busy || sum !== total}>{busy ? 'Saving…' : 'Save'}</Button>
            </div>
          </div>
        </Modal>
      )}
    </>
  );
}
