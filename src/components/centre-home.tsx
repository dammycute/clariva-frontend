'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ChevronRight } from 'lucide-react';
import { api, auth } from '@/lib/api';
import { practice, type BatchSummary } from '@/lib/practice';
import { SummaryStrip, Stat, StatSkeleton, Panel } from '@/components/ui/summary';
import { SetupNext } from '@/components/setup-next';
import { SetupGuide } from '@/components/setup-guide';
import { useSetupStatus } from '@/lib/use-setup-status';
import { billing, blockedReason, type BillingStatus } from '@/lib/billing';

type Student = { id: string; first_name: string; last_name: string; admission_no: string; class_name?: string };

const SHORTCUTS = [
  { label: 'Add a student', href: '/dashboard/students' },
  { label: 'Create a batch', href: '/dashboard/students?tab=classes' },
  { label: 'Schedule a live class', href: '/dashboard/live' },
  { label: 'Add practice questions', href: '/dashboard/questions' },
  { label: 'See practice progress', href: '/dashboard/practice' },
  { label: 'Send a notice', href: '/dashboard/comms' },
];

/** The admin's home in a tutorial centre: students, batches and practice, not terms, grades or report cards. */
export function CentreHome() {
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState('');
  const [stats, setStats] = useState({ students: 0, tutors: 0, batches: 0 });
  const [batches, setBatches] = useState<BatchSummary[]>([]);
  const [recent, setRecent] = useState<Student[]>([]);
  const [name, setName] = useState('');
  const [guideOpen, setGuideOpen] = useState(false);
  const setup = useSetupStatus();
  const [billingStatus, setBillingStatus] = useState<BillingStatus | null>(null);

  useEffect(() => { billing.status().then(setBillingStatus).catch(() => undefined); }, []);

  useEffect(() => {
    (async () => {
      try {
        const me = await auth.me();
        if (!me?.school_id) { setLoaded(true); return; }
        const [analysis, school] = await Promise.all([
          api.analytics.get(me.school_id),
          api.schools.get(me.school_id) as Promise<{ name: string }>,
        ]);
        setName(school.name);
        setStats({ students: analysis.students, tutors: analysis.staff, batches: analysis.classes });
        // Practice and the recent list can be locked before payment; the counts above still show.
        try { setBatches(await practice.batches()); } catch { setBatches([]); }
        try {
          const s = await api.students.firstPage(5, { status: 'active' });
          setRecent((Array.isArray(s) ? s as Student[] : []).slice(0, 5));
        } catch { setRecent([]); }
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to load dashboard data');
      } finally { setLoaded(true); }
    })();
  }, []);

  const active = batches.reduce((sum, b) => sum + b.active_this_week, 0);
  const dash = '—';
  const unpaid = Boolean(billingStatus?.enforce && billingStatus.state === 'pending');

  return (
    <div className="max-w-[1120px]">
      <header className="mb-6">
        <div className="flex items-start justify-between gap-3">
          <h1 className="text-[22px] font-semibold text-ink leading-tight">{name || 'Overview'}</h1>
          <button type="button" onClick={() => setGuideOpen(true)} className="text-sm text-brand underline shrink-0">Show setup guide</button>
        </div>
        <p className="text-[13px] text-muted mt-1">
          {new Date().toLocaleDateString('en-NG', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}
        </p>
      </header>

      <SetupNext centre status={setup.status} failed={setup.failed} unpaid={unpaid}
        onRetry={setup.reload} onShowAll={() => setGuideOpen(true)} />

      {error && (
        <div role="alert" className="mb-6 text-sm text-danger bg-danger-soft border border-danger/30 rounded px-3 py-2">{error}</div>
      )}

      <SummaryStrip className="mb-6">
        {!loaded ? Array.from({ length: 4 }).map((_, i) => <StatSkeleton key={i} />) : (
          <>
            <Stat label="Students" value={error ? dash : stats.students.toLocaleString()} />
            <Stat label="Batches" value={error ? dash : stats.batches.toLocaleString()} />
            <Stat label="Tutors" value={error ? dash : stats.tutors.toLocaleString()} />
            <Stat label="Practising this week" value={error ? dash : active.toLocaleString()}
              note={error || stats.students === 0 ? '' : `of ${stats.students.toLocaleString()} students`} />
          </>
        )}
      </SummaryStrip>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2">
          <Panel title="Batches" action={<Link href="/dashboard/practice" className="text-[13px] text-brand hover:underline">Practice progress</Link>}>
            {!loaded ? (
              <div className="p-4 space-y-3">{[0, 1].map(i => <div key={i} className="h-4 bg-surface-2 rounded animate-pulse" />)}</div>
            ) : batches.length === 0 ? (
              <p className="px-4 py-5 text-sm text-muted">
                No batches yet. <Link href="/dashboard/students?tab=classes" className="text-brand underline">Create your first batch</Link>, then add students to it.
              </p>
            ) : (
              <ul className="divide-y divide-line">
                {batches.map(b => (
                  <li key={b.id} className="px-4 py-3 flex items-center gap-3 text-sm">
                    <span className="flex-1 text-ink font-medium">{b.name}</span>
                    <span className="text-muted">{b.students} students</span>
                    <span className="text-muted">{b.active_this_week} practising this week</span>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </div>

        <div className="space-y-6">
          <Panel title="New students" action={<Link href="/dashboard/students" className="text-[13px] text-brand hover:underline">All students</Link>}>
            {!loaded ? (
              <div className="p-4 space-y-3">{[0, 1, 2].map(i => <div key={i} className="h-4 bg-surface-2 rounded animate-pulse" />)}</div>
            ) : recent.length === 0 ? (
              <p className="px-4 py-5 text-sm text-muted">No students yet.</p>
            ) : (
              <ul className="divide-y divide-line">
                {recent.map(s => (
                  <li key={s.id}>
                    <Link href={`/dashboard/students/${s.id}`} className="block px-4 py-2.5 hover:bg-surface-2 transition-colors">
                      <p className="text-sm text-ink font-medium">{s.first_name} {s.last_name}</p>
                      <p className="text-xs text-muted mt-0.5">{s.admission_no} · {s.class_name || 'No batch'}</p>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Panel>

          <Panel title="Shortcuts">
            <ul className="divide-y divide-line">
              {SHORTCUTS.map(s => (
                <li key={s.href}>
                  <Link href={s.href} className="flex items-center justify-between px-4 min-h-[44px] text-sm text-ink hover:bg-surface-2 transition-colors">
                    {s.label}
                    <ChevronRight size={16} className="text-muted" aria-hidden="true" />
                  </Link>
                </li>
              ))}
            </ul>
          </Panel>
        </div>
      </div>

      {guideOpen && (
        <SetupGuide
          centre
          status={setup.status}
          unpaid={unpaid}
          canPay={Boolean(billingStatus?.can_pay)} payBlockedReason={billingStatus ? blockedReason(billingStatus) : null}
          onPay={() => { setGuideOpen(false); window.location.assign('/dashboard/pay'); }}
          onClose={() => setGuideOpen(false)} />
      )}
    </div>
  );
}
