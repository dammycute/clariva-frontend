'use client';

import { useCallback, useEffect, useState } from 'react';
import { Modal } from '@/components/ui/modal';
import { Button } from '@/components/ui/button';
import { request } from '@/lib/api';
import { useAsk } from '@/components/ask';

interface Person { id: string; name: string; from_class?: string | null; reason?: string }
interface Preview {
  target_class: string;
  moving: Person[];
  staying: Person[];
  new_class_fees: { name: string; amount: string }[];
}
interface Past { id: string; target_class: string | null; count: number; created_at: string; created_by: string | null; undone: boolean }

const say = (err: unknown) => (err instanceof Error ? err.message : 'Something went wrong. Try again.');
const students = (n: number) => `${n} student${n === 1 ? '' : 's'}`;

/** Choose classes, check who will move, then confirm. Recent promotions can be undone. */
export function PromoteDialog({
  classes, roster, onClose, onChanged,
}: {
  classes: { id: string; name: string }[];
  roster: { id: string; class_group: string | null }[];
  onClose: () => void;
  onChanged: () => void;
}) {
  const { confirm: ask } = useAsk();
  const [source, setSource] = useState('');
  const [target, setTarget] = useState('');
  const [preview, setPreview] = useState<Preview | null>(null);
  const [past, setPast] = useState<Past[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState('');

  const loadPast = useCallback(() => request<Past[]>('GET', '/students/promotions/')
    .then(setPast).catch(err => setError(say(err))), []);
  useEffect(() => { void loadPast(); }, [loadPast]);

  const body = () => ({
    student_ids: roster.filter(s => String(s.class_group) === source).map(s => s.id),
    target_class_id: target,
  });

  /** A changed class makes the old check out of date. */
  function choose(set: (value: string) => void, value: string) {
    set(value);
    setPreview(null);
    setError('');
    setDone('');
  }

  async function run(work: () => Promise<void>) {
    if (busy) return;
    setBusy(true);
    setError('');
    setDone('');
    try { await work(); } catch (err) { setError(say(err)); } finally { setBusy(false); }
  }

  const check = () => run(async () => {
    if (body().student_ids.length === 0) { setError('There are no students in that class.'); return; }
    setPreview(await request<Preview>('POST', '/students/promote_preview/', body()));
  });

  const confirm = () => run(async () => {
    const result = await request<{ promoted: number }>('POST', '/students/promote/', body());
    setPreview(null);
    setDone(`${students(result.promoted)} moved.`);
    onChanged();
    await loadPast();
  });

  const undo = async (row: Past) => {
    if (!(await ask({ title: 'Undo this promotion?', message: `Move these ${students(row.count)} back to the classes they came from?`, confirmLabel: 'Move them back' }))) return;
    void run(async () => {
      const result = await request<{ restored: number; note: string }>('POST', '/students/undo_promotion/', { batch: row.id });
      setPreview(null);
      setDone(`${students(result.restored)} moved back. ${result.note}`);
      onChanged();
      await loadPast();
    });
  };

  const select = 'w-full h-11 px-3 rounded border border-line text-sm bg-surface text-ink outline-none focus:border-brand';

  return (
    <Modal title="Promote students" onClose={onClose} width={480}>
      <div className="p-5 space-y-3.5">
        {([['From class', source, setSource], ['To class', target, setTarget]] as const).map(([label, value, set]) => (
          <label key={label} className="block text-sm font-medium text-ink">
            {label}
            <select value={value} onChange={e => choose(set, e.target.value)} disabled={busy} className={`${select} mt-1.5`}>
              <option value="">Select a class</option>
              {classes.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </label>
        ))}

        {preview && (
          <div className="border border-line rounded p-3 text-sm space-y-2">
            <p className="font-semibold text-ink">{students(preview.moving.length)} will move to {preview.target_class}.</p>
            {preview.moving.length > 0 && (
              <ul className="max-h-32 overflow-y-auto text-xs text-muted">
                {preview.moving.map(p => <li key={p.id}>{p.name}</li>)}
              </ul>
            )}
            {preview.staying.length > 0 && (
              <div className="text-xs">
                <p className="font-semibold text-ink">Staying where they are:</p>
                <ul className="max-h-24 overflow-y-auto text-muted">
                  {preview.staying.map(p => <li key={p.id}>{p.name}: {p.reason}</li>)}
                </ul>
              </div>
            )}
            {preview.moving.length > 0 && preview.new_class_fees.length > 0 && (
              <p className="text-xs text-warning">
                Anyone not yet billed will be billed for: {preview.new_class_fees
                  .map(f => `${f.name} (₦${Number(f.amount).toLocaleString()})`).join(', ')}. Undo does not remove bills.
              </p>
            )}
          </div>
        )}

        {error && <p role="alert" className="text-sm text-danger">{error}</p>}
        {done && <p role="status" className="text-sm text-success">{done}</p>}

        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose}>Close</Button>
          {preview ? (
            <Button onClick={confirm} disabled={busy || preview.moving.length === 0}>
              {busy ? 'Working…' : `Move ${students(preview.moving.length)}`}
            </Button>
          ) : (
            <Button onClick={check} disabled={busy || !source || !target || source === target}>
              {busy ? 'Working…' : 'Check who will move'}
            </Button>
          )}
        </div>

        {past.length > 0 && (
          <div className="border-t border-line pt-3">
            <p className="text-xs font-semibold text-muted mb-1">Recent promotions</p>
            <ul className="divide-y divide-line text-xs">
              {past.map(row => (
                <li key={row.id} className="flex items-center gap-2 py-1.5">
                  <span className="text-muted">
                    {new Date(row.created_at).toLocaleDateString('en-NG', { day: 'numeric', month: 'short', year: 'numeric' })}
                    {' · '}{students(row.count)} to {row.target_class || 'a deleted class'}
                    {row.created_by ? ` · by ${row.created_by}` : ''}
                  </span>
                  {row.undone ? <span className="ml-auto text-muted">Undone</span> : (
                    <button onClick={() => undo(row)} disabled={busy}
                      className="ml-auto text-danger hover:underline disabled:opacity-50">Undo</button>
                  )}
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </Modal>
  );
}
