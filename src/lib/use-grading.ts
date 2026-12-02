'use client';
import { useEffect, useState } from 'react';
import { api, auth, type GradingScale } from '@/lib/api';

/**
 * The marks and grade letters for a year group: its section's scale (nursery, primary,
 * secondary can differ), else the school's default. Reloads when the year group changes.
 * `grading` is null until loaded; `failed` is true when it could not be loaded.
 */
export function useGrading(yearGroup?: string | null) {
  const [grading, setGrading] = useState<GradingScale | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let live = true;
    setFailed(false);
    setGrading(null);                  // never show the previous year group's marks
    (async () => {
      try {
        const me = await auth.me();
        if (!me?.school_id) throw new Error('no school');
        const scale = yearGroup
          ? await api.gradingConfig.forYearGroup(me.school_id, yearGroup)
          : (await api.gradingConfig.get(me.school_id)) as unknown as GradingScale;
        if (live) setGrading(scale);
      } catch {
        if (live) setFailed(true);
      }
    })();
    return () => { live = false; };
  }, [yearGroup, attempt]);

  return { grading, failed, retry: () => setAttempt(n => n + 1) };
}
