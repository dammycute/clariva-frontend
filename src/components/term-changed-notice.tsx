'use client';

import { useState } from 'react';
import { api } from '@/lib/api';
import { shiftSession } from '@/lib/session-guess';

export interface SessionInfo {
  session_auto?: boolean; session_offset?: number; session_changed_on?: string | null;
}

const DAYS = 14;

function dismissedKey(changedOn: string) { return `term-notice-${changedOn}`; }

/**
 * When an automatic school moves to a new term on its own, say so for two weeks, with a way back for the admin
 * if the school's own calendar is a little different ("one term back" keeps the shift for next year too).
 */
export function TermChangedNotice({ school, canChange, onChanged }: {
  school: { id?: string; current_term: string; current_academic_year: string } & SessionInfo;
  canChange: boolean;
  onChanged: (next: { current_term: string; current_academic_year: string; session_offset: number }) => void;
}) {
  const changedOn = school.session_changed_on;
  const [hidden, setHidden] = useState(() => {
    if (!changedOn) return true;
    try { return localStorage.getItem(dismissedKey(changedOn)) === '1'; } catch { return false; }
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  if (!school.session_auto || !changedOn || hidden) return null;
  const age = (Date.now() - new Date(`${changedOn}T00:00:00`).getTime()) / 86_400_000;
  if (age > DAYS) return null;

  function dismiss() {
    setHidden(true);
    try { localStorage.setItem(dismissedKey(changedOn as string), '1'); } catch { /* the notice just comes back */ }
  }

  async function back() {
    if (!school.id) return;
    setBusy(true); setError('');
    const offset = (school.session_offset ?? 0) - 1;
    try {
      await api.schools.update(school.id, { session_offset: offset });
      const now = shiftSession(offset);
      onChanged({ current_term: now.term, current_academic_year: now.session, session_offset: offset });
      dismiss();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not change it. Try again.');
    } finally { setBusy(false); }
  }

  return (
    <div role="status" className="mb-4 flex flex-wrap items-center gap-x-3 gap-y-2 rounded border border-line bg-surface px-3 py-2 text-sm text-ink">
      <span>Now <strong>{school.current_term} {school.current_academic_year}</strong>. It changed by itself on {new Date(`${changedOn}T00:00:00`).toLocaleDateString('en-NG', { day: 'numeric', month: 'long' })}.</span>
      {canChange && <button type="button" onClick={back} disabled={busy} className="text-brand underline disabled:opacity-60">Not yet? Go back one term</button>}
      <button type="button" onClick={dismiss} className="text-muted underline ml-auto">OK</button>
      {error && <span role="alert" className="w-full text-xs text-danger">{error}</span>}
    </div>
  );
}
