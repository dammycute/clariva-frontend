'use client';

import { useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import { request } from '@/lib/api';
import { Button } from '@/components/ui/button';
import { Modal } from '@/components/ui/modal';
import { LoadError } from '@/components/load-error';
import { useLevels } from '@/lib/use-levels';

interface Preview { will_create: { name: string; level: string }[]; already_exist: string[]; count: number; created: boolean }

/**
 * Make the classes for every level in one go. Type the arms for each level ("A-C", "3" or "Gold, Blue"),
 * see exactly what will be made, then make it. Classes that already exist are kept. Nothing is made
 * until the last button.
 */
export function ClassBuilder({ existing, onClose, onDone }: {
  existing: { name: string; year_group: string | null }[]; onClose: () => void; onDone: () => void;
}) {
  const { levels, ready, failed, retry } = useLevels();
  const [arms, setArms] = useState<Record<string, string>>({});
  const [single, setSingle] = useState<Record<string, boolean>>({});          // a level with one class and no arms
  const [same, setSame] = useState('');
  const [preview, setPreview] = useState<{ for: string; data: Preview } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const entries = useMemo(() => levels
    .filter(l => single[l.name] || (arms[l.name] ?? '').trim())
    .map(l => (single[l.name] ? { level: l.name, arms: '', single: true } : { level: l.name, arms: arms[l.name].trim() })), [levels, arms, single]);
  const key = JSON.stringify(entries);
  const fresh = preview?.for === key;

  async function look() {
    setBusy(true); setError('');
    try {
      const data = await request<Preview>('POST', '/classes/build/', { levels: entries, preview: true });
      setPreview({ for: key, data });
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not check that.'); setPreview(null); }
    finally { setBusy(false); }
  }

  async function make() {
    setBusy(true); setError('');
    try {
      const data = await request<Preview>('POST', '/classes/build/', { levels: entries });
      toast.success(`${data.count} ${data.count === 1 ? 'class' : 'classes'} created`);
      onDone(); onClose();
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not make the classes.'); }
    finally { setBusy(false); }
  }

  const have = (level: string) => existing.filter(c => (c.year_group ?? '').toLowerCase() === level.toLowerCase()).map(c => c.name);

  return (
    <Modal title="Build your classes" onClose={onClose} width={720} dismissible={false}>
      <div className="px-5 pb-5 space-y-4">
        <p className="text-sm text-muted">
          For each level, type the arms: <strong>A-C</strong> (A, B, C), <strong>3</strong> (the same), or names such as <strong>Gold, Blue</strong>.
          Tick &quot;No arms&quot; for a level with just one class, like Creche or Primary 1. Leave a level empty to skip it. You will see what will be made before anything is saved.
        </p>
        {failed && <LoadError what="your levels" onRetry={retry} />}
        {!failed && ready && levels.length === 0 && <p className="text-sm text-muted">No level is switched on. Turn some on in Settings first.</p>}
        {levels.length > 0 && (
          <>
            <div className="flex flex-wrap items-end gap-2">
              <div>
                <label htmlFor="same-arms" className="block text-xs font-semibold text-muted mb-1">Same arms for every level</label>
                <input id="same-arms" value={same} onChange={e => setSame(e.target.value)} placeholder="For example A-C"
                  className="px-3 py-2 rounded border border-line text-sm bg-surface outline-none focus:border-brand" />
              </div>
              <Button variant="secondary" className="h-10" disabled={!same.trim()}
                onClick={() => { setArms(Object.fromEntries(levels.map(l => [l.name, same.trim()]))); setSingle({}); }}>Fill them all</Button>
              <Button variant="secondary" className="h-10"
                onClick={() => { setSingle(Object.fromEntries(levels.map(l => [l.name, true]))); setArms({}); }}>No arms for every level</Button>
            </div>
            <div className="border border-line rounded divide-y divide-line max-h-[340px] overflow-y-auto">
              {levels.map(l => (
                <div key={l.id} className="flex flex-wrap items-center gap-3 px-3 py-2">
                  <label htmlFor={`arms-${l.id}`} className="w-28 text-sm font-medium text-ink">{l.name}</label>
                  <input id={`arms-${l.id}`} value={single[l.name] ? '' : arms[l.name] ?? ''} disabled={!!single[l.name]}
                    onChange={e => setArms(a => ({ ...a, [l.name]: e.target.value }))}
                    placeholder="A-C" className="w-40 px-3 py-1.5 rounded border border-line text-sm bg-surface outline-none focus:border-brand disabled:bg-page" />
                  <label className="flex items-center gap-1.5 text-xs text-ink">
                    <input type="checkbox" checked={!!single[l.name]} onChange={e => setSingle(s => ({ ...s, [l.name]: e.target.checked }))} />
                    No arms
                  </label>
                  <span className="text-xs text-muted">{have(l.name).length ? `Already has ${have(l.name).join(', ')}` : 'No classes yet'}</span>
                </div>
              ))}
            </div>
          </>
        )}
        {error && <p role="alert" className="text-sm text-danger">{error}</p>}
        {fresh && preview && (
          <div role="status" className="rounded border border-line bg-page p-3 text-sm">
            <p className="font-semibold text-ink">
              {preview.data.count === 0 ? 'Nothing new to make.' : <>This will create {preview.data.count} {preview.data.count === 1 ? 'class' : 'classes'}:</>}
            </p>
            {preview.data.count > 0 && <p className="text-ink mt-1">{preview.data.will_create.map(c => c.name).join(', ')}</p>}
            {preview.data.already_exist.length > 0 && <p className="text-muted mt-1">Already there, and kept: {preview.data.already_exist.join(', ')}.</p>}
          </div>
        )}
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button variant="secondary" onClick={look} disabled={busy || entries.length === 0}>Show what will be made</Button>
          <Button onClick={make} disabled={busy || !fresh || !preview || preview.data.count === 0}>
            {fresh && preview && preview.data.count > 0 ? `Create ${preview.data.count} ${preview.data.count === 1 ? 'class' : 'classes'}` : 'Create the classes'}
          </Button>
        </div>
      </div>
    </Modal>
  );
}
