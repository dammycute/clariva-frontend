'use client';

import { useState } from 'react';
import toast from 'react-hot-toast';
import { api, type Level } from '@/lib/api';
import { SECTION_LABELS, useLevels } from '@/lib/use-levels';
import { LoadError } from '@/components/load-error';

const SECTIONS = Object.keys(SECTION_LABELS) as Level['section'][];

/**
 * Which sections and levels the school teaches. Every list of year groups reads from here.
 * A level that has classes or fees cannot be renamed or deleted, only switched off.
 */
export function LevelsSettings() {
  const { all, ready, failed, retry, reload } = useLevels();
  const [busy, setBusy] = useState(false);
  const [names, setNames] = useState<Record<string, string>>({});
  const [newName, setNewName] = useState('');
  const [newSection, setNewSection] = useState<Level['section']>('senior_secondary');

  async function run(work: () => Promise<unknown>, done: string) {
    if (busy) return;
    setBusy(true);
    try {
      await work();
      toast.success(done);
      await reload();
    } catch { /* request() already says why */ }
    setBusy(false);
  }

  const rename = (level: Level) => {
    const name = (names[level.id] ?? level.name).trim();
    if (!name || name === level.name) return;
    run(() => api.levels.update(level.id, { name }), `Renamed to ${name}`)
      .then(() => setNames(n => Object.fromEntries(Object.entries(n).filter(([id]) => id !== level.id))));
  };

  if (!ready) return <p className="text-sm text-muted">Loading levels…</p>;
  if (failed) return <LoadError what="your levels" onRetry={retry} />;

  return (
    <div className="space-y-5">
      {SECTIONS.map(section => {
        const rows = all.filter(l => l.section === section).sort((a, b) => a.order - b.order);
        if (rows.length === 0) return null;
        const on = rows.some(l => l.is_active);
        return (
          <fieldset key={section} className="border border-line rounded p-3">
            <legend className="px-1">
              <label className="flex items-center gap-2 text-sm font-semibold text-ink cursor-pointer">
                <input type="checkbox" checked={on} disabled={busy}
                  onChange={e => run(() => api.levels.setSection(section, e.target.checked),
                    `${SECTION_LABELS[section]} ${e.target.checked ? 'switched on' : 'switched off'}`)}
                  className="w-4 h-4 rounded border-line text-brand focus:ring-brand" />
                {SECTION_LABELS[section]}
              </label>
            </legend>
            <ul className="grid sm:grid-cols-2 gap-2 mt-1">
              {rows.map(level => (
                <li key={level.id} className="flex items-center gap-2">
                  <input type="checkbox" checked={level.is_active} disabled={busy}
                    aria-label={`${level.name} is on`}
                    onChange={e => run(() => api.levels.update(level.id, { is_active: e.target.checked }),
                      `${level.name} ${e.target.checked ? 'switched on' : 'switched off'}`)}
                    className="w-4 h-4 rounded border-line text-brand focus:ring-brand" />
                  <input value={names[level.id] ?? level.name}
                    aria-label={`Name of ${level.name}`}
                    disabled={level.in_use || busy}
                    title={level.in_use ? 'This level has classes or fees, so it cannot be renamed.' : undefined}
                    onChange={e => setNames(n => ({ ...n, [level.id]: e.target.value }))}
                    onBlur={() => rename(level)}
                    onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); rename(level); } }}
                    maxLength={20}
                    className="flex-1 min-w-0 px-2.5 py-1.5 rounded border border-line text-sm outline-none focus:border-brand disabled:bg-surface-2 disabled:text-muted" />
                </li>
              ))}
            </ul>
          </fieldset>
        );
      })}

      <form className="flex flex-wrap items-end gap-2" onSubmit={e => {
        e.preventDefault();
        const name = newName.trim();
        if (!name) return;
        run(() => api.levels.create({ name, section: newSection, is_active: true }), `${name} added`)
          .then(() => setNewName(''));
      }}>
        <div>
          <label htmlFor="new-level" className="block text-xs font-semibold text-muted mb-1">Add a level</label>
          <input id="new-level" value={newName} onChange={e => setNewName(e.target.value)} maxLength={20}
            placeholder="For example Year 13"
            className="px-3 py-2 rounded border border-line text-sm outline-none focus:border-brand" />
        </div>
        <select aria-label="Section for the new level" value={newSection}
          onChange={e => setNewSection(e.target.value as Level['section'])}
          className="px-3 py-2 rounded border border-line text-sm bg-surface">
          {SECTIONS.map(s => <option key={s} value={s}>{SECTION_LABELS[s]}</option>)}
        </select>
        <button type="submit" disabled={busy || !newName.trim()}
          className="text-sm px-3.5 py-2 rounded bg-brand text-brand-ink hover:opacity-90 disabled:opacity-50">Add</button>
      </form>
    </div>
  );
}
