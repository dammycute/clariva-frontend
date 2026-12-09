'use client';

import { useWords } from '@/lib/centre';
import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { api, portal, type HomeData } from '@/lib/api';
import { LoadError } from '@/components/load-error';
import { Panel, SummaryStrip, Stat, StatSkeleton } from '@/components/ui/summary';

const naira = (n: number) => `₦${Math.round(n).toLocaleString('en-NG')}`;

/** The home figures for this role. `failed` means they could not be loaded; never show zeros instead. */
export function useHome() {
  const [data, setData] = useState<HomeData | null>(null);
  const [failed, setFailed] = useState(false);
  const load = useCallback(() => {
    setFailed(false);
    api.home.get().then(setData).catch(() => setFailed(true));
  }, []);
  useEffect(() => { load(); }, [load]);
  return { data, failed, reload: load };
}

function Waiting({ children }: { children: React.ReactNode }) {
  return <p role="status" className="px-4 py-3 text-sm text-muted">{children}</p>;
}

/** Principal and admins: marks teachers have sent for approval, by class and subject. */
export function ApprovalQueue({ base, home }: { base: string; home: ReturnType<typeof useHome> }) {
  const { data, failed, reload } = home;
  return (
    <Panel title="Waiting for my approval" aside={data ? `${data.term} ${data.academic_year}` : undefined}>
      {failed ? <LoadError what="what is waiting for you" onRetry={reload} />
        : !data ? <Waiting>Loading…</Waiting>
        : (data.waiting ?? []).length === 0 ? <Waiting>Nothing is waiting for you.</Waiting>
        : (
          <ul className="divide-y divide-line">
            {data.waiting!.map(w => (
              <li key={`${w.class_id}-${w.subject_id}`}>
                <Link href={`${base}/grades`} className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-surface-2">
                  <span className="text-sm text-ink"><span className="font-medium">{w.class_name}</span> · {w.subject_name}</span>
                  <span className="text-[13px] text-muted tabular-nums">{w.students} student{w.students === 1 ? '' : 's'}, review</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      {data && (data.cards_to_release ?? 0) > 0 && (
        <p className="px-4 py-3 border-t border-line text-[13px]">
          <Link href={`${base}/reports`} className="text-brand underline underline-offset-2">
            {data.cards_to_release} report card{data.cards_to_release === 1 ? ' is' : 's are'} ready to release
          </Link>
        </p>
      )}
    </Panel>
  );
}

/** Teacher: each of my classes today, with what is still to do. */
export function MyDay({ home }: { home: ReturnType<typeof useHome> }) {
  const words = useWords();
  const { data, failed, reload } = home;
  return (
    <>
      <Panel title={words("My classes today")}>
        {failed ? <LoadError what="your classes" onRetry={reload} />
          : !data ? <Waiting>Loading…</Waiting>
          : (data.classes ?? []).length === 0 ? <Waiting>{words('No classes are set for you yet. Ask your school admin to say who teaches what.')}</Waiting>
          : (
            <ul className="divide-y divide-line">
              {data.classes!.map(c => (
                <li key={c.id} className="px-4 py-3 flex flex-wrap items-center justify-between gap-2">
                  <span className="text-sm font-medium text-ink">{c.name}</span>
                  <span className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px]">
                    {c.attendance_taken
                      ? <span className="text-success">Attendance taken</span>
                      : <Link href="/teacher/attendance" className="text-brand underline underline-offset-2">Take attendance</Link>}
                    {c.marks_not_sent > 0
                      ? <Link href="/teacher/grades" className="text-brand underline underline-offset-2">{c.marks_not_sent} mark{c.marks_not_sent === 1 ? '' : 's'} not sent</Link>
                      : <span className="text-muted">No marks waiting</span>}
                  </span>
                </li>
              ))}
            </ul>
          )}
      </Panel>
      {data && (data.sent_back ?? []).length > 0 && (
        <div className="mt-6">
          <Panel title="Sent back to you">
            <ul className="divide-y divide-line">
              {data.sent_back!.map((b, i) => (
                <li key={i}>
                  <Link href="/teacher/grades" className="block px-4 py-3 hover:bg-surface-2">
                    <span className="text-sm text-ink font-medium">{b.class_name || 'Class'} · {b.subject}</span>
                    {b.note && <span className="block text-[13px] text-muted mt-0.5">{b.note}</span>}
                  </Link>
                </li>
              ))}
            </ul>
          </Panel>
        </div>
      )}
    </>
  );
}

/** Bursar: who owes, how much, and what came in today. */
export function BursarFigures({ home }: { home: ReturnType<typeof useHome> }) {
  const { data, failed, reload } = home;
  if (failed) return <LoadError what="today's figures" onRetry={reload} />;
  return (
    <SummaryStrip cols={3} label="Today" className="mb-6">
      {!data?.fees ? Array.from({ length: 3 }).map((_, i) => <StatSkeleton key={i} />) : (
        <>
          <Stat label="Students who owe" value={data.fees.students_owing.toLocaleString()} tone={data.fees.students_owing > 0 ? 'danger' : undefined} />
          <Stat label="Still to collect" value={naira(data.fees.outstanding)} />
          <Stat label="Received today" value={naira(data.fees.received_today)} />
        </>
      )}
    </SummaryStrip>
  );
}

/** Student: tests still to do, and unread announcements. */
export function StudentDue({ home }: { home: ReturnType<typeof useHome> }) {
  const { data, failed, reload } = home;
  const [unread, setUnread] = useState(0);
  useEffect(() => { portal.news().then(n => setUnread(n.unread)).catch(() => {}); }, []);
  return (
    <>
      <Panel title="CBT to do">
        {failed ? <LoadError what="your tests" onRetry={reload} />
          : !data ? <Waiting>Loading…</Waiting>
          : (data.exams_due ?? []).length === 0 ? <Waiting>You have nothing to do right now.</Waiting>
          : (
            <ul className="divide-y divide-line">
              {data.exams_due!.map(e => (
                <li key={e.id}>
                  <Link href="/student/exams" className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-surface-2">
                    <span className="text-sm text-ink"><span className="font-medium">{e.title}</span>{e.subject ? ` · ${e.subject}` : ''}</span>
                    <span className={`text-[13px] ${e.open ? 'text-success' : 'text-muted'}`}>{e.open ? 'Open now' : 'Not open yet'}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
      </Panel>
      <p className="mt-4 text-[13px] text-muted">
        {unread > 0 ? `${unread} new announcement${unread === 1 ? '' : 's'}. ` : ''}
        <Link href="/student/news" className="text-brand underline underline-offset-2">Read announcements</Link>
      </p>
    </>
  );
}
