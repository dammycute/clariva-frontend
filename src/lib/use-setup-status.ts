'use client';
import { useCallback, useEffect, useState } from 'react';
import { auth, request } from '@/lib/api';

export type StepStatus = { done: boolean; detail: string };

/**
 * The setup checklist as the school's own data says it stands: which steps are done, with a short
 * count for each. `failed` is true when it could not be loaded; show "Try again", never a guess.
 */
export function useSetupStatus(enabled = true) {
  const [status, setStatus] = useState<Record<number, StepStatus> | null>(null);
  const [failed, setFailed] = useState(false);

  const load = useCallback(async () => {
    setFailed(false);
    try {
      const me = await auth.me();
      if (!me?.school_id) throw new Error('no school');
      const res = await request<{ steps: { id: number; done: boolean; detail: string }[] }>('GET', `/schools/${me.school_id}/setup_status/`);
      setStatus(Object.fromEntries(res.steps.map(s => [s.id, { done: s.done, detail: s.detail }])));
    } catch { setFailed(true); }
  }, []);

  useEffect(() => { if (enabled) void load(); }, [enabled, load]);
  return { status, failed, reload: load };
}
