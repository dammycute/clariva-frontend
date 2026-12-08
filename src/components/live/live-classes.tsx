'use client';

import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import toast from 'react-hot-toast';
import { api, ApiError } from '@/lib/api';
import { liveClasses, STATUS_LABEL, when, type AttendanceRow, type LiveClass } from '@/lib/liveclass';
import { Button } from '@/components/ui/button';
import { Modal } from '@/components/ui/modal';
import { TextField } from '@/components/ui/text-field';
import { cn } from '@/lib/utils';

const field = 'w-full h-11 px-3 rounded border border-line bg-surface text-sm text-ink outline-none focus:border-brand';

/** Live classes: tutors and admins schedule and run them (`staff`), students join their batch's classes. */
export function LiveClassesScreen({ staff, base }: { staff: boolean; base: string }) {
  const router = useRouter();
  const [upcoming, setUpcoming] = useState<LiveClass[] | null>(null);
  const [past, setPast] = useState<LiveClass[]>([]);
  const [failed, setFailed] = useState('');
  const [scheduling, setScheduling] = useState(false);
  const [register, setRegister] = useState<{ title: string; rows: AttendanceRow[] } | null>(null);
  const [busy, setBusy] = useState('');

  const load = useCallback(() => {
    Promise.all([liveClasses.list('upcoming'), liveClasses.list('past')])
      .then(([u, p]) => { setUpcoming(u); setPast(p); })
      .catch(err => setFailed(err instanceof ApiError ? err.message : 'We could not load the live classes. Refresh to try again.'));
  }, []);
  useEffect(load, [load]);

  async function run(c: LiveClass, what: 'start' | 'end') {
    setBusy(c.id);
    try {
      await (what === 'start' ? liveClasses.start(c.id) : liveClasses.end(c.id));
      if (what === 'start') router.push(`${base}/${c.id}`);
      else { toast.success(c.status === 'live' ? 'Class ended.' : 'Class cancelled.'); load(); }
    } catch { /* shown */ }
    finally { setBusy(''); }
  }

  async function openRegister(c: LiveClass) {
    try {
      const res = await liveClasses.attendance(c.id);
      setRegister({ title: `${c.title}: ${res.present} of ${res.students.length} came`, rows: res.students });
    } catch { /* shown */ }
  }

  async function watch(c: LiveClass) {
    try { window.open((await liveClasses.recording(c.id)).url, '_blank', 'noopener'); } catch { /* shown */ }
  }

  return (
    <div className="max-w-[960px]">
      <header className="mb-6 flex items-start justify-between gap-4">
        <div>
          <h1 className="text-[22px] font-semibold text-ink leading-tight">Live classes</h1>
          <p className="text-[13px] text-muted mt-1">
            {staff ? 'Teach your batches live inside Clarriva. Only students of the batch can join, up to 50 per class.'
              : 'Join your batch\'s classes here when they are live. Missed one? Watch the recording.'}
          </p>
        </div>
        {staff && <Button onClick={() => setScheduling(true)}>Schedule a class</Button>}
      </header>

      {failed ? <p role="alert" className="text-sm text-danger">{failed}</p>
        : !upcoming ? <div role="status" className="h-48 rounded bg-line animate-pulse" />
        : (
          <div className="space-y-8">
            <section>
              <h2 className="text-[15px] font-semibold text-ink mb-2">Coming up</h2>
              {upcoming.length === 0 ? <p className="text-sm text-muted border-t border-line pt-3">No classes scheduled.</p> : (
                <ul className="border-t border-line">
                  {upcoming.map(c => (
                    <li key={c.id} className="py-3 border-b border-line flex items-center gap-3 flex-wrap">
                      <div className="flex-1 min-w-[200px]">
                        <p className="text-sm text-ink font-medium">{c.title}</p>
                        <p className="text-[13px] text-muted">{when(c.starts_at)} · {c.minutes} min · {c.batch_name}{c.tutor_name && ` · ${c.tutor_name}`}</p>
                      </div>
                      <span className={cn('text-[12px] px-2 py-0.5 rounded', c.status === 'live' ? 'bg-danger text-brand-ink' : 'bg-surface-2 text-muted')}>
                        {STATUS_LABEL[c.status]}
                      </span>
                      {c.status === 'live' && <Button onClick={() => router.push(`${base}/${c.id}`)}>Join</Button>}
                      {staff && c.status === 'scheduled' && <Button onClick={() => run(c, 'start')} disabled={busy === c.id}>Start</Button>}
                      {staff && c.status === 'live' && <Button variant="secondary" onClick={() => run(c, 'end')} disabled={busy === c.id}>End</Button>}
                      {staff && c.status === 'scheduled' && <Button variant="secondary" onClick={() => run(c, 'end')} disabled={busy === c.id}>Cancel</Button>}
                      {staff && c.status === 'live' && <Button variant="secondary" onClick={() => openRegister(c)}>Who is here</Button>}
                    </li>
                  ))}
                </ul>
              )}
            </section>
            <section>
              <h2 className="text-[15px] font-semibold text-ink mb-2">Past classes</h2>
              {past.length === 0 ? <p className="text-sm text-muted border-t border-line pt-3">None yet.</p> : (
                <ul className="border-t border-line">
                  {past.map(c => (
                    <li key={c.id} className="py-3 border-b border-line flex items-center gap-3 flex-wrap">
                      <div className="flex-1 min-w-[200px]">
                        <p className="text-sm text-ink">{c.title}</p>
                        <p className="text-[13px] text-muted">{when(c.starts_at)} · {c.batch_name} · {STATUS_LABEL[c.status]}</p>
                      </div>
                      {c.has_recording && <Button variant="secondary" onClick={() => watch(c)}>Watch recording</Button>}
                      {staff && c.status === 'ended' && <Button variant="secondary" onClick={() => openRegister(c)}>Attendance</Button>}
                    </li>
                  ))}
                </ul>
              )}
            </section>
            {!staff && <p className="text-[13px] text-muted">On a slow network? Inside the class, tick &ldquo;Low data&rdquo; to get the voice and slides only.</p>}
          </div>
        )}

      {scheduling && <ScheduleForm onClose={() => setScheduling(false)} onSaved={() => { setScheduling(false); load(); }} />}

      {register && (
        <Modal onClose={() => setRegister(null)} title={register.title}>
          {register.rows.length === 0 ? <p className="text-sm text-muted">No students in this batch.</p> : (
            <table className="w-full text-sm">
              <thead><tr className="text-left text-[12px] text-muted border-b border-line">
                <th className="py-2 font-medium">Student</th><th className="py-2 font-medium">Came</th><th className="py-2 font-medium text-right">Minutes</th>
              </tr></thead>
              <tbody>
                {register.rows.map(r => (
                  <tr key={r.id} className="border-b border-line">
                    <td className="py-2">{r.name}{r.in_class && <span className="ml-2 text-[12px] text-success">in class now</span>}</td>
                    <td className={cn('py-2', r.present ? 'text-success' : 'text-danger')}>{r.present ? 'Yes' : 'No'}</td>
                    <td className="py-2 text-right tabular-nums">{r.minutes}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Modal>
      )}
    </div>
  );
}

function ScheduleForm({ onClose, onSaved }: { onClose: () => void; onSaved: () => void }) {
  const [batches, setBatches] = useState<{ id: string; name: string }[]>([]);
  const [form, setForm] = useState({ batch: '', title: '', subject: '', starts_at: '', minutes: '60' });
  const [saving, setSaving] = useState(false);
  useEffect(() => { api.classes.list().then(list => setBatches(list.map(c => ({ id: c.id, name: c.name })))).catch(() => {}); }, []);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      await liveClasses.create({ batch: form.batch, title: form.title.trim(), subject: form.subject.trim(),
        starts_at: new Date(form.starts_at).toISOString(), minutes: parseInt(form.minutes, 10) || 60 });
      toast.success('Class scheduled. Students of the batch can see it now.');
      onSaved();
    } catch { /* shown */ }
    finally { setSaving(false); }
  }

  return (
    <Modal onClose={onClose} title="Schedule a live class">
      <form onSubmit={save} className="space-y-3">
        <div>
          <label htmlFor="lc-batch" className="block text-sm font-medium text-ink mb-1.5">Batch</label>
          <select id="lc-batch" required value={form.batch} onChange={e => setForm({ ...form, batch: e.target.value })} className={field}>
            <option value="">Choose a batch</option>
            {batches.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}
          </select>
        </div>
        <TextField id="lc-title" label="Title students will see" required value={form.title} placeholder="Physics: Waves and sound"
          onChange={e => setForm({ ...form, title: e.target.value })} />
        <TextField id="lc-subject" label="Subject (optional)" value={form.subject} onChange={e => setForm({ ...form, subject: e.target.value })} />
        <div className="grid grid-cols-2 gap-3">
          <TextField id="lc-start" label="Starts at" type="datetime-local" required value={form.starts_at}
            onChange={e => setForm({ ...form, starts_at: e.target.value })} />
          <TextField id="lc-minutes" label="Length (minutes)" type="number" min={15} max={120} required value={form.minutes}
            onChange={e => setForm({ ...form, minutes: e.target.value })} />
        </div>
        <p className="text-[13px] text-muted">Each centre has about 2 hours of live class a day. Classes are recorded when recording is switched on.</p>
        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" disabled={saving}>{saving ? 'Saving…' : 'Schedule'}</Button>
        </div>
      </form>
    </Modal>
  );
}
