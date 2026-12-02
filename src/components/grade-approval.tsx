'use client';

import { useState } from 'react';
import { request } from '@/lib/api';
import { Button } from '@/components/ui/button';
import { useAsk } from '@/components/ask';

export interface GradeStatus { results_status?: string }

/**
 * Moves one class and subject along: send for approval, then approve. Families see only
 * approved marks, so without this a school admin's typed marks would never reach them.
 */
export function GradeApproval({
  classId, subjectId, term, academicYear, grades, onDone,
}: {
  classId: string; subjectId: string; term: string; academicYear: string;
  grades: GradeStatus[];
  onDone: () => void;
}) {
  const { confirm } = useAsk();
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);
  const count = (status: string) => grades.filter(g => (g.results_status || 'draft') === status).length;
  const waiting = count('draft') + count('rejected');
  const submitted = count('submitted');
  const approved = count('approved');
  if (grades.length === 0) return null;

  async function run(path: 'submit_class' | 'approve_class', say: (data: Record<string, number>) => string) {
    if (busy) return;
    setBusy(true);
    setNotice(null);
    try {
      const data = await request<Record<string, number>>('POST', `/grades/${path}/`, {
        class_id: classId, subject_id: subjectId, term, academic_year: academicYear,
      });
      setNotice({ ok: true, text: say(data) });
      onDone();
    } catch (err) {
      setNotice({ ok: false, text: err instanceof Error ? err.message : 'That did not work.' });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mb-3 rounded border border-line bg-surface px-3 py-2.5">
      <div className="flex flex-wrap items-center gap-3">
        <p className="flex-1 min-w-0 text-sm text-muted">
          Saved marks: {waiting} not sent, {submitted} waiting for approval, {approved} approved.
          Families see approved marks only.
        </p>
        {waiting > 0 && (
          <Button variant="secondary" disabled={busy}
            onClick={() => run('submit_class', d => `Sent ${d.submitted} for approval.`)}>
            Send for approval
          </Button>
        )}
        {submitted > 0 && (
          <Button disabled={busy}
            onClick={async () => {
              if (await confirm({ title: `Approve ${submitted} mark(s)?`, message: 'Students will see them, and they can no longer be edited.', confirmLabel: 'Approve', tone: 'brand' })) {
                void run('approve_class', d => `Approved ${d.approved}.`);
              }
            }}>
            Approve
          </Button>
        )}
      </div>
      {notice && (
        <p role={notice.ok ? 'status' : 'alert'} className={`mt-2 text-sm ${notice.ok ? 'text-success' : 'text-danger'}`}>
          {notice.text}
        </p>
      )}
    </div>
  );
}
