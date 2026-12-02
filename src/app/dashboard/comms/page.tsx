'use client';

import { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { Megaphone } from 'lucide-react';
import { api } from '@/lib/api';
import { Button } from '@/components/ui/button';
import { Modal } from '@/components/ui/modal';
import { TextField } from '@/components/ui/text-field';
import { LoadError } from '@/components/load-error';

interface Announcement {
  id: string; title: string; body: string; audience: string | null;
  created_by_name: string | null; published_at: string | null; created_at: string;
}

const AUDIENCES = [
  { value: 'All', label: 'Everyone', about: 'Teachers, students and parents.' },
  { value: 'Teachers Only', label: 'Staff only', about: 'Teachers, principal, bursar and admins.' },
  { value: 'Students Only', label: 'Students only', about: 'Students.' },
  { value: 'Parents Only', label: 'Parents only', about: 'Parents and guardians.' },
] as const;
const audienceLabel = (value: string | null) => AUDIENCES.find(a => a.value === (value || 'All'))?.label ?? 'Everyone';

/** Write an announcement, choose who it is for, and publish it. People read it under "Announcements". */
export default function CommsPage() {
  const [items, setItems] = useState<Announcement[]>([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [editing, setEditing] = useState<{ id: string | null; title: string; body: string; audience: string } | null>(null);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true); setFailed(false);
    try { setItems((await api.announcements.list()) as Announcement[]); }
    catch { setFailed(true); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { void load(); }, [load]);

  async function save(publishNow: boolean) {
    if (!editing || !editing.title.trim() || !editing.body.trim()) return;
    setSaving(true);
    try {
      const body = { title: editing.title.trim(), body: editing.body.trim(), audience: editing.audience };
      const saved = (editing.id ? await api.announcements.update(editing.id, body) : await api.announcements.create(body)) as Announcement;
      if (publishNow && !saved.published_at) await api.announcements.publish(saved.id);
      toast.success(publishNow ? 'Published. People can read it now.' : 'Saved as a draft. Nobody can see it yet.');
      setEditing(null);
      void load();
    } catch { /* the server's reason is already shown */ }
    finally { setSaving(false); }
  }

  async function toggle(a: Announcement) {
    try {
      await (a.published_at ? api.announcements.unpublish(a.id) : api.announcements.publish(a.id));
      toast.success(a.published_at ? 'Hidden. It is a draft again.' : 'Published. People can read it now.');
      void load();
    } catch { /* shown */ }
  }

  return (
    <div className="max-w-[1120px]">
      <header className="flex items-end justify-between gap-4 mb-6">
        <div>
          <h1 className="text-[22px] font-semibold text-ink leading-tight">Announcements</h1>
          <p className="text-[13px] text-muted mt-1">{items.filter(a => a.published_at).length} published · {items.length} in all</p>
        </div>
        <Button onClick={() => setEditing({ id: null, title: '', body: '', audience: 'All' })}>New announcement</Button>
      </header>

      <div className="bg-surface border border-line rounded overflow-hidden">
        {failed ? <LoadError what="the announcements" onRetry={() => void load()} />
          : loading ? <div role="status" className="p-6 text-sm text-muted">Loading…</div>
          : items.length === 0 ? (
            <div className="p-10 max-w-md">
              <Megaphone size={22} aria-hidden="true" className="mb-2 text-muted" />
              <h2 className="text-base font-semibold text-ink mb-1">No announcements yet</h2>
              <p className="text-sm text-muted">Write one and choose who it is for. Published announcements show up under &ldquo;Announcements&rdquo; for those people.</p>
            </div>
          ) : (
            <ul className="divide-y divide-line">
              {items.map(a => (
                <li key={a.id} className="px-4 py-3 flex items-start justify-between gap-4">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h2 className="text-sm font-semibold text-ink">{a.title}</h2>
                      <span className={`text-xs px-1.5 py-0.5 rounded ${a.published_at ? 'bg-success/10 text-success font-semibold' : 'bg-surface-2 text-muted'}`}>
                        {a.published_at ? 'Published' : 'Draft'}
                      </span>
                    </div>
                    <p className="text-[13px] text-muted mt-1 line-clamp-2">{a.body}</p>
                    <p className="text-xs text-muted mt-1">For {audienceLabel(a.audience).toLowerCase()} · {a.created_by_name || 'System'} · {new Date(a.created_at).toLocaleDateString('en-NG')}</p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0 text-[13px]">
                    <button onClick={() => setEditing({ id: a.id, title: a.title, body: a.body, audience: a.audience || 'All' })}
                      className="text-brand hover:underline cursor-pointer">Edit</button>
                    <button onClick={() => toggle(a)} className="text-muted hover:text-ink hover:underline cursor-pointer">
                      {a.published_at ? 'Hide' : 'Publish'}
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
      </div>

      {editing && (
        <Modal title={editing.id ? 'Edit announcement' : 'New announcement'} onClose={() => setEditing(null)} width={560} dismissible={false}>
          <div className="px-5 pb-5 space-y-4">
            <TextField id="news-title" label="Title" value={editing.title} onChange={e => setEditing({ ...editing, title: e.target.value })} />
            <div>
              <label htmlFor="news-body" className="block text-sm font-medium text-ink mb-1.5">Message</label>
              <textarea id="news-body" rows={5} value={editing.body} onChange={e => setEditing({ ...editing, body: e.target.value })}
                className="w-full px-3 py-2 rounded border border-line bg-surface text-sm text-ink outline-none focus:border-brand" />
            </div>
            <fieldset>
              <legend className="text-sm font-medium text-ink mb-1.5">Who is it for?</legend>
              <div className="grid sm:grid-cols-2 gap-2">
                {AUDIENCES.map(a => (
                  <label key={a.value} className={`block rounded border p-2.5 cursor-pointer ${editing.audience === a.value ? 'border-brand bg-brand-soft' : 'border-line hover:bg-surface-2'}`}>
                    <input type="radio" name="news-audience" className="sr-only" checked={editing.audience === a.value} onChange={() => setEditing({ ...editing, audience: a.value })} />
                    <span className="block text-sm font-semibold text-ink">{a.label}</span>
                    <span className="block text-[13px] text-muted">{a.about}</span>
                  </label>
                ))}
              </div>
            </fieldset>
            <p className="text-[13px] text-muted">When you publish, people see it under &ldquo;Announcements&rdquo;. Parents and students also get an email only if you switched school emails on in Settings.</p>
            <div className="flex justify-between gap-2">
              <Button variant="secondary" onClick={() => setEditing(null)}>Cancel</Button>
              <div className="flex gap-2">
                <Button variant="secondary" onClick={() => save(false)} disabled={saving || !editing.title.trim() || !editing.body.trim()}>Save as draft</Button>
                <Button onClick={() => save(true)} disabled={saving || !editing.title.trim() || !editing.body.trim()}>{saving ? 'Saving…' : 'Publish'}</Button>
              </div>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
