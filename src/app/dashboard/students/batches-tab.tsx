'use client';

import { useEffect, useState } from 'react';
import { Pencil, Trash2, X } from 'lucide-react';
import { api } from '@/lib/api';
import ConfirmDialog from '@/components/confirm-dialog';

interface Batch { id: string; name: string; form_teacher: string | null; form_teacher_name: string | null }
interface Tutor { id: string; user_id: string; full_name: string; role: string }

/**
 * Batches for a tutorial centre: a name and, if you like, the tutor in charge. A school's classes have year
 * groups, arms and academic years; a centre's batch (JAMB 2027 Morning, WAEC Crash Course) has none of that.
 */
export default function BatchesTab() {
  const [batches, setBatches] = useState<Batch[]>([]);
  const [tutors, setTutors] = useState<Tutor[]>([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [tutor, setTutor] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [remove, setRemove] = useState<Batch | null>(null);

  async function load() {
    setLoading(true);
    try { setBatches(await api.classes.list() as unknown as Batch[]); } finally { setLoading(false); }
  }

  useEffect(() => {
    load();
    api.staff.list().then(list => setTutors((list as Tutor[]).filter(s => s.role === 'Teacher'))).catch(() => undefined);
  }, []);

  function show(batch?: Batch) {
    setEditing(batch?.id ?? null);
    setName(batch?.name ?? '');
    setTutor(batch?.form_teacher ?? '');
    setError('');
    setOpen(true);
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const clean = name.trim();
    if (!clean) { setError('Give the batch a name.'); return; }
    if (batches.some(b => b.id !== editing && b.name.toLowerCase() === clean.toLowerCase())) {
      setError('You already have a batch with that name.'); return;
    }
    setSaving(true); setError('');
    try {
      const body = { name: clean, form_teacher: tutor || null } as never;
      if (editing) await api.classes.update(editing, body); else await api.classes.create(body);
      setOpen(false);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save the batch.');
    } finally { setSaving(false); }
  }

  async function destroy(id: string) {
    try { await api.classes.delete(id); } catch { /* the reason is shown, for example that the batch has students */ }
    setRemove(null);
    load();
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-4">
        <p className="text-xs text-muted">{batches.length} {batches.length === 1 ? 'batch' : 'batches'}</p>
        <button onClick={() => show()} className="text-sm px-3.5 py-2 rounded bg-brand text-brand-ink hover:opacity-90">+ New batch</button>
      </div>

      <div className="bg-surface border border-line rounded overflow-x-auto">
        {loading ? (
          <div className="p-8 text-center text-sm text-muted">Loading batches…</div>
        ) : batches.length === 0 ? (
          <div className="p-8 text-center text-sm text-muted">
            No batches yet. A batch is a group that learns together, like JAMB 2027 Morning or WAEC Crash Course.
          </div>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="text-xs font-semibold text-muted bg-page">
                <th className="text-left px-4 py-3">Batch</th>
                <th className="text-left px-4 py-3">Tutor in charge</th>
                <th className="text-right px-4 py-3">Actions</th>
              </tr>
            </thead>
            <tbody>
              {batches.map(b => (
                <tr key={b.id} className="border-t border-line hover:bg-page">
                  <td className="px-4 py-3 font-semibold">{b.name}</td>
                  <td className="px-4 py-3 text-muted">{b.form_teacher_name || '-'}</td>
                  <td className="px-4 py-3">
                    <div className="flex gap-1 justify-end">
                      <button onClick={() => show(b)} aria-label={`Edit ${b.name}`} className="text-xs px-2 py-1 rounded border border-line bg-surface hover:bg-surface-2"><Pencil size={16} aria-hidden="true" /></button>
                      <button onClick={() => setRemove(b)} aria-label={`Delete ${b.name}`} className="text-xs px-2 py-1 rounded border border-danger-soft bg-surface text-danger hover:bg-danger-soft"><Trash2 size={16} aria-hidden="true" /></button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <ConfirmDialog open={!!remove} title="Delete batch" message={`Delete ${remove?.name}? This cannot be undone.`}
        onConfirm={() => remove && destroy(remove.id)} onCancel={() => setRemove(null)} />

      {open && (
        <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center">
          <form onSubmit={save} className="bg-surface rounded w-[440px] max-w-[95vw] p-5">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base font-semibold text-ink">{editing ? 'Edit batch' : 'New batch'}</h2>
              <button type="button" onClick={() => setOpen(false)} className="text-muted hover:text-ink" aria-label="Close"><X size={16} aria-hidden="true" /></button>
            </div>
            <label htmlFor="batch-name" className="block text-xs font-semibold text-muted mb-1">Batch name</label>
            <input id="batch-name" value={name} onChange={e => setName(e.target.value)} autoFocus maxLength={100}
              placeholder="e.g. JAMB 2027 Morning" className="w-full h-10 px-3 rounded border border-line bg-surface text-sm text-ink mb-4" />
            <label htmlFor="batch-tutor" className="block text-xs font-semibold text-muted mb-1">Tutor in charge (optional)</label>
            <select id="batch-tutor" value={tutor} onChange={e => setTutor(e.target.value)}
              className="w-full h-10 px-3 rounded border border-line bg-surface text-sm text-ink">
              <option value="">No one yet</option>
              {tutors.map(t => <option key={t.id} value={t.user_id || t.id}>{t.full_name}</option>)}
            </select>
            {error && <p role="alert" className="mt-3 text-sm text-danger">{error}</p>}
            <div className="mt-5 flex justify-end gap-2">
              <button type="button" onClick={() => setOpen(false)} className="h-10 px-4 rounded border border-line text-sm text-muted hover:text-ink">Cancel</button>
              <button disabled={saving} className="h-10 px-4 rounded bg-brand text-brand-ink text-sm font-medium hover:opacity-90 disabled:opacity-50">
                {saving ? 'Saving…' : 'Save'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
