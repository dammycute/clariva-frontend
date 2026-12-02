'use client';
import { useCallback, useEffect, useState } from 'react';
import { api, type Level } from '@/lib/api';

export const SECTION_LABELS: Record<Level['section'], string> = {
  early_years: 'Early years',
  primary: 'Primary',
  junior_secondary: 'Junior secondary',
  senior_secondary: 'Senior secondary',
};

/**
 * The levels this school teaches (Nursery 2, Primary 4, JSS1 ...), from its own settings.
 * Every list of year groups on the website reads from here, so none is typed by hand.
 * `failed` is true when they could not be loaded: show "Try again", not an empty list.
 */
export function useLevels() {
  const [all, setAll] = useState<Level[]>([]);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);

  const load = useCallback(async () => {
    setFailed(false);
    try {
      setAll(await api.levels.list());
    } catch {
      setFailed(true);
    } finally {
      setReady(true);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const levels = all.filter(l => l.is_active).sort((a, b) => a.order - b.order);
  const names = levels.map(l => l.name);
  /** The switched-on names, plus `current` when a saved record still uses a level that is now off. */
  const namesWith = (current?: string | null) =>
    current && !names.includes(current) ? [...names, current] : names;

  return { all, levels, names, namesWith, ready, failed, retry: load, reload: load };
}

/**
 * Groups of levels a fee can cover in one go ("all of Primary"). The server matches them by the
 * start of the level name, so only prefixes that some switched-on level really begins with show.
 */
export function levelCategories(names: string[]) {
  return ['Nursery', 'Primary', 'JSS', 'SS'].filter(prefix => names.some(n => n.startsWith(prefix)));
}
