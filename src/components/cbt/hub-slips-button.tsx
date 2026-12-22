'use client';

import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { api, type ExamSlips } from '@/lib/api';
import { Button } from '@/components/ui/button';
import { Modal } from '@/components/ui/modal';
import { useAsk } from '@/components/ask';
import { printExamSlips } from '@/lib/exam-slips';

/**
 * For an exam sat on the school's exam hub: print exam slips with each student's PIN for the term.
 * Shows nothing for an exam that is sat online. PINs are shown once, on the slips.
 */
export function HubSlipsButton({ examId }: { examId: string }) {
  const { confirm } = useAsk();
  const [state, setState] = useState<{ offline: boolean; students: number; with_pin: number; open_on_hub?: boolean } | null>(null);
  const [busy, setBusy] = useState(false);
  const [made, setMade] = useState<ExamSlips | null>(null);

  useEffect(() => {
    api.hubs.slipsStatus(examId).then(setState).catch(() => setState(null));
  }, [examId]);

  if (!state?.offline) return null;

  async function make() {
    if (busy || !state) return;
    let replace = false;
    if (state.with_pin >= state.students && state.open_on_hub) {
      // The hub keeps the PINs it opened the exam with, so new slips from here would not work there.
      toast('An exam of this term is already open on the hub. For a lost slip, the exam teacher gives a new PIN on the hub\'s invigilator screen.', { duration: 8000 });
      return;
    }
    if (state.with_pin >= state.students) {
      replace = await confirm({
        title: 'Make new exam slips?', confirmLabel: 'New PINs for everyone', tone: 'danger',
        message: 'Every student already has a PIN for this term. New PINs replace them and the old slips stop working '
          + 'for every exam this term. Sync the hub again before the next exam.',
      });
      if (!replace) return;
    }
    setBusy(true);
    try {
      const data = await api.hubs.makeSlips(examId, replace);
      if (data.slips.length === 0) toast('Every student already has a slip for this term.');
      else setMade(data);
      setState(await api.hubs.slipsStatus(examId));
    } catch { /* request() already says why */ }
    setBusy(false);
  }

  const print = () => {
    if (made && !printExamSlips(made)) toast.error('Your browser blocked the print window. Allow pop-ups, then press Print again.');
  };

  const left = state.students - state.with_pin;
  return (
    <>
      <Button variant="secondary" onClick={make} disabled={busy}>
        {left > 0 ? `Exam slips (${left} to print)` : 'New exam slips'}
      </Button>
      {made && (
        // The PINs are shown only here. The dialog stays until it is closed, so a blocked print window loses nothing.
        <Modal title={`Exam slips (${made.slips.length})`} onClose={() => setMade(null)} dismissible={false}>
          <p className="text-xs text-muted mb-3">
            The PINs are shown only now and are not kept. Print the slips, cut them out and give each student their own.
            One slip covers all of this term&apos;s exams on the hub.
          </p>
          <div className="flex gap-2 mb-3">
            <Button className="h-9" onClick={print}>Print slips</Button>
            <Button variant="ghost" className="h-9 ml-auto" onClick={() => setMade(null)}>Done</Button>
          </div>
          <ul className="divide-y divide-line border-t border-line max-h-[50vh] overflow-y-auto text-xs">
            {made.slips.map(s => (
              <li key={s.admission_no || s.name} className="py-2">
                <span className="font-semibold text-ink">{s.name}</span>
                {s.admission_no && <> · {s.admission_no}</>}{s.class && <> · {s.class}</>}
                <span className="block text-muted">Exam PIN: <span className="font-mono text-ink">{s.pin}</span></span>
              </li>
            ))}
          </ul>
        </Modal>
      )}
    </>
  );
}
