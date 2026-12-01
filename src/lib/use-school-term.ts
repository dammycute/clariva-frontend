'use client';
import { useCallback, useEffect, useState } from 'react';
import { api, auth } from '@/lib/api';

export const TERM_NAMES = ['1st Term', '2nd Term', '3rd Term'] as const;

/**
 * The school's current term and year, from its settings. Screens start on these and let the
 * person change them, so nobody has to type a year that the school already told us.
 * `failed` is true when they could not be loaded: show "Try again", never a guessed year.
 */
export function useSchoolTerm() {
  const [term, setTerm] = useState('');
  const [academicYear, setAcademicYear] = useState('');
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);

  const load = useCallback(async () => {
    setFailed(false);
    try {
      const me = await auth.me();
      if (!me?.school_id) throw new Error('no school');
      const school = await api.schools.get(me.school_id) as { current_term?: string; current_academic_year?: string };
      if (!school?.current_term || !school?.current_academic_year) throw new Error('no term');
      setTerm(school.current_term);
      setAcademicYear(school.current_academic_year);
    } catch {
      setFailed(true);
    } finally {
      setReady(true);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  return { term, academicYear, setTerm, setAcademicYear, ready, failed, retry: load };
}
