'use client';
import { useEffect, useState } from 'react';
import { api, auth, type GradingScale } from '@/lib/api';

/**
 * The marks and grade letters for a year group: its section's scale (nursery, primary,
 * secondary can differ), else the school's default. Reloads when the year group changes.
 * `grading` is null until loaded; `failed` is true when it could not be loaded.
 */
export function useGrading(yearGroup?: string | null, subjectId?: string | null) {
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
        let scale = yearGroup
          ? await api.gradingConfig.forYearGroup(me.school_id, yearGroup)
          : (await api.gradingConfig.get(me.school_id)) as unknown as GradingScale;
        if (subjectId) {
          // A subject can have its own split of the marks (set by its teacher). If that cannot be read, the
          // year group's scale still applies, and the server refuses any mark that does not fit.
          try {
            const own = await api.gradingConfig.forSubject(subjectId);
            if (own && Array.isArray(own.components)) scale = { ...scale, ...own } as GradingScale;
          } catch { /* keep the year group's scale */ }
        }
        if (live) setGrading(scale);
      } catch {
        if (live) setFailed(true);
      }
    })();
    return () => { live = false; };
  }, [yearGroup, subjectId, attempt]);

  return { grading, failed, retry: () => setAttempt(n => n + 1) };
}
