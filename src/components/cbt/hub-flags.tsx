'use client';

import toast from 'react-hot-toast';
import { api, type HubFlag } from '@/lib/api';
import { useAsk } from '@/components/ask';
import { Button } from '@/components/ui/button';

/** Warnings about an exam sat on a hub, for the school's admins. A close with students writing can be reopened here. */
export function HubFlags({ examId, flags, onChanged }: { examId: string; flags: HubFlag[]; onChanged: () => void }) {
  const { confirm } = useAsk();
  if (flags.length === 0) return null;

  async function reopen() {
    const yes = await confirm({
      title: 'Reopen this exam on the hub?', confirmLabel: 'Ask the hub to reopen',
      message: 'The hub opens the exam again the next time it syncs with Clarriva, for students who have not been handed in. '
        + 'Students the close already handed in stay handed in. It is logged who asked.',
    });
    if (!yes) return;
    try {
      await api.hubs.reopen(examId);
      toast.success('Reopen asked for. The hub will open the exam at its next sync.');
      onChanged();
    } catch { /* request() already says why */ }
  }

  return (
    <section aria-labelledby="hub-flags" className="mb-5 text-sm bg-warning/10 border border-warning/30 rounded px-3 py-2.5">
      <h2 id="hub-flags" className="font-medium text-ink">Exam hub warnings</h2>
      <p className="text-muted mb-1.5">Things to look into. They never change anyone&apos;s result.</p>
      <ul className="list-disc pl-5 space-y-1 text-ink">
        {flags.map(f => (
          <li key={f.kind + f.text}>
            {f.text}
            {f.can_reopen && (
              <Button variant="secondary" className="h-8 ml-2 align-middle" onClick={reopen}>Reopen on the hub</Button>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
