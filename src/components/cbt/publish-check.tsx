'use client';

import { useEffect, useState } from 'react';
import { api, type PublishCheck } from '@/lib/api';
import { Button } from '@/components/ui/button';
import { Modal } from '@/components/ui/modal';

export interface PreviewQuestion { id: string; body: string; question_type: string; options?: string[] | null; mark: number }

const when = (iso: string | null) => (iso ? new Date(iso).toLocaleString() : null);

/**
 * The last page before publishing (plan 4.5, step 4): who will see it, when, how many questions and
 * marks, where the score goes, anything that blocks it, and a preview as a student sees it.
 * The preview never shows the answers.
 */
export function PublishCheckDialog({ examId, questions, onClose, onPublish, busy }: {
  examId: string; questions: PreviewQuestion[]; onClose: () => void; onPublish: () => void; busy: boolean;
}) {
  const [check, setCheck] = useState<PublishCheck | null>(null);
  const [failed, setFailed] = useState(false);
  const [preview, setPreview] = useState(false);

  useEffect(() => {
    api.exams.publishCheck(examId).then(setCheck).catch(() => setFailed(true));
  }, [examId]);

  if (preview) {
    return (
      <Modal title="Preview as a student" onClose={() => setPreview(false)} width={640}>
        <div className="px-5 pb-5 space-y-4 max-h-[70vh] overflow-y-auto">
          <p className="text-[13px] text-muted">This is how the questions look to a student. Answers are not shown.</p>
          <ol className="space-y-4">
            {questions.map((q, i) => (
              <li key={q.id} className="border border-line rounded p-3">
                <p className="text-sm text-ink"><span className="font-semibold">{i + 1}.</span> {q.body} <span className="text-muted text-[13px]">({q.mark} {q.mark === 1 ? 'mark' : 'marks'})</span></p>
                {q.question_type === 'true_false' && <p className="text-[13px] text-muted mt-1.5">○ True &nbsp; ○ False</p>}
                {q.question_type === 'mcq' && (
                  <ul className="mt-1.5 space-y-0.5 text-[13px] text-muted">{(q.options || []).map(o => <li key={o}>○ {o}</li>)}</ul>
                )}
                {q.question_type === 'short_answer' && <p className="text-[13px] text-muted mt-1.5 border-b border-line w-1/2">&nbsp;</p>}
              </li>
            ))}
          </ol>
          <div className="flex justify-end"><Button variant="secondary" onClick={() => setPreview(false)}>Back</Button></div>
        </div>
      </Modal>
    );
  }

  return (
    <Modal title="Check and publish" onClose={onClose} width={560}>
      <div className="px-5 pb-5 space-y-4">
        {failed && <p role="alert" className="text-sm text-danger">We could not check this. Check your connection and try again.</p>}
        {!check && !failed && <p role="status" className="text-sm text-muted">Checking…</p>}
        {check && (
          <>
            <dl className="space-y-2 text-sm">
              <div><dt className="text-muted text-[13px]">Name</dt><dd className="text-ink font-medium">{check.title}</dd></div>
              <div><dt className="text-muted text-[13px]">Who will see it</dt>
                <dd>{check.subject || 'No subject'}: {check.classes.length ? check.classes.join(', ') : 'no class chosen'}{check.students ? ` (${check.students} student${check.students === 1 ? '' : 's'})` : ''}</dd></div>
              <div><dt className="text-muted text-[13px]">Questions</dt><dd>{check.questions} question{check.questions === 1 ? '' : 's'}, {check.total_marks} marks in all</dd></div>
              <div><dt className="text-muted text-[13px]">When</dt>
                <dd>{check.duration_mins} minutes allowed. {when(check.start_time) ? `Opens ${when(check.start_time)}.` : 'Opens as soon as you publish.'}{when(check.end_time) ? ` Closes ${when(check.end_time)}.` : ''}</dd></div>
              <div><dt className="text-muted text-[13px]">Where the score goes</dt>
                <dd>{check.counts_as ? `The grade book, as ${check.counts_as}. ` : 'Nowhere: it is practice only. '}Scores are {check.scores}.</dd></div>
            </dl>
            {check.blocking.length > 0 && (
              <ul role="alert" className="text-sm text-danger bg-danger-soft border border-danger/30 rounded px-3 py-2 space-y-1">
                {check.blocking.map(b => <li key={b}>{b}</li>)}
              </ul>
            )}
            {check.warnings.length > 0 && (
              <ul role="note" className="text-sm text-warning bg-warning/10 border border-warning/30 rounded px-3 py-2 space-y-1">
                {check.warnings.map(w => <li key={w}>{w}</li>)}
              </ul>
            )}
            <p className="text-[13px] text-muted">Once a student has started, the questions cannot be changed, because they are the marking key. To change them you copy the exam.</p>
            <div className="flex flex-wrap justify-between gap-2">
              <Button variant="secondary" onClick={() => setPreview(true)} disabled={questions.length === 0}>Preview as a student</Button>
              <div className="flex gap-2">
                <Button variant="secondary" onClick={onClose}>Keep as a draft</Button>
                <Button onClick={onPublish} disabled={!check.can_publish || busy}>{busy ? 'Publishing…' : 'Publish'}</Button>
              </div>
            </div>
          </>
        )}
      </div>
    </Modal>
  );
}
