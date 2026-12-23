'use client';

import { useState, useEffect } from 'react';
import { api, auth } from '@/lib/api';
import Link from 'next/link';
import { ChevronRight } from 'lucide-react';
import { SummaryStrip, Stat, StatSkeleton, Panel } from '@/components/ui/summary';
import { SetupGuide } from '@/components/setup-guide';
import { SetupNext } from '@/components/setup-next';
import { useSetupStatus } from '@/lib/use-setup-status';
import { billing, blockedReason, type BillingStatus } from '@/lib/billing';
import { CentreHome } from '@/components/centre-home';
import { useIsCentre } from '@/lib/centre';
import { TermChangedNotice, type SessionInfo } from '@/components/term-changed-notice';

type Student = { id: string; first_name: string; last_name: string; admission_no: string; class_name?: string; student_status: string };

const naira = (n: number) => `₦${Math.round(n).toLocaleString('en-NG')}`;

const SHORTCUTS = [
  { label: 'Take attendance', href: '/dashboard/attendance' },
  { label: 'Enter grades', href: '/dashboard/grades' },
  { label: 'Add a student', href: '/dashboard/students' },
  { label: 'Print report cards', href: '/dashboard/grades?tab=reports' },
  { label: 'Exam hubs', href: '/dashboard/hubs' },
];

type Attention = { tone: 'danger' | 'warning' | 'info'; text: string; action: string; href: string };

function SchoolHome() {
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState('');
  const [stats, setStats] = useState({
    students: 0, staff: 0, classes: 0,
    outstanding: 0, totalFees: 0, collected: 0,
    present: 0, totalAttendance: 0,
  });
  const [guideOpen, setGuideOpen] = useState(false);
  const setup = useSetupStatus();
  const [billingStatus, setBillingStatus] = useState<BillingStatus | null>(null);
  const [recentStudents, setRecentStudents] = useState<Student[]>([]);
  const [school, setSchool] = useState<({ name: string; current_term: string; current_academic_year: string; id?: string } & SessionInfo) | null>(null);
  const [role, setRole] = useState('');

  useEffect(() => { billing.status().then(setBillingStatus).catch(() => undefined); }, []);

  useEffect(() => {
    (async () => {
      try {
        const me = await auth.me();
        if (!me?.school_id) { setLoaded(true); return; }

        const [analysis, schoolInfo] = await Promise.all([
          api.analytics.get(me.school_id),
          api.schools.get(me.school_id) as Promise<{ name: string; current_term: string; current_academic_year: string } & SessionInfo>,
        ]);

        setSchool({ ...schoolInfo, id: String(me.school_id) });
        setRole(me.role);
        setStats({
          students: analysis.students,
          staff: analysis.staff,
          classes: analysis.classes,
          outstanding: analysis.fees.outstanding,
          totalFees: analysis.fees.total_due,
          collected: analysis.fees.total_paid,
          present: analysis.attendance.present,
          totalAttendance: analysis.attendance.total,
        });

        // The recent-students list is locked before payment; the figures above still show.
        try {
          const s = await api.students.firstPage(5, { status: 'active' });
          setRecentStudents((Array.isArray(s) ? s as Student[] : []).slice(0, 5));
        } catch { setRecentStudents([]); }
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to load dashboard data');
      } finally { setLoaded(true); }
    })();
  }, []);

  const attRate = stats.totalAttendance > 0 ? Math.round((stats.present / stats.totalAttendance) * 100) : 0;
  const collRate = stats.totalFees > 0 ? Math.round((stats.collected / stats.totalFees) * 100) : 0;
  const dash = '—';

  const attention: Attention[] = [];
  if (loaded && !error) {
    if (stats.outstanding > 0) {
      attention.push({
        tone: collRate < 50 ? 'danger' : 'warning',
        text: `${naira(stats.outstanding)} in fees is still outstanding (${collRate}% collected)`,
        action: 'View fees', href: '/dashboard/fees',
      });
    }
    if (stats.totalAttendance === 0) {
      attention.push({ tone: 'info', text: 'No attendance has been recorded yet', action: 'Open attendance', href: '/dashboard/attendance' });
    } else if (attRate < 75) {
      attention.push({ tone: 'warning', text: `Attendance is ${attRate}%, below the 75% mark`, action: 'Open attendance', href: '/dashboard/attendance' });
    }
    if (stats.students === 0) {
      attention.push({ tone: 'info', text: 'No students have been added yet', action: 'Add a student', href: '/dashboard/students' });
    }
  }

  const dot = { danger: 'bg-danger', warning: 'bg-warning', info: 'bg-muted' } as const;

  return (
    <div className="max-w-[1120px]">
      <header className="mb-6">
        <div className="flex items-start justify-between gap-3">
        <h1 className="text-[22px] font-semibold text-ink leading-tight">Overview</h1>
        <button type="button" onClick={() => setGuideOpen(true)} className="text-sm text-brand underline shrink-0">Show setup guide</button>
        </div>
        <p className="text-[13px] text-muted mt-1">
          {school?.current_term || dash} {school?.current_academic_year || ''}
          {' · '}{new Date().toLocaleDateString('en-NG', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}
        </p>
      </header>

      {school && <TermChangedNotice school={school} canChange={role === 'school_admin'} onChanged={s => setSchool(prev => prev ? { ...prev, ...s } : prev)} />}

      <SetupNext status={setup.status} failed={setup.failed} unpaid={Boolean(billingStatus?.enforce && billingStatus.state === 'pending')}
        onRetry={setup.reload} onShowAll={() => setGuideOpen(true)} />

      {error && (
        <div role="alert" className="mb-6 text-sm text-danger bg-danger-soft border border-danger/30 rounded px-3 py-2">
          {error}
        </div>
      )}

      {/* Summary strip */}
      <SummaryStrip className="mb-6">
        {!loaded ? (
          Array.from({ length: 4 }).map((_, i) => <StatSkeleton key={i} />)
        ) : (
          <>
            <Stat label="Students" value={error ? dash : stats.students.toLocaleString()} note={error ? '' : `across ${stats.classes} ${stats.classes === 1 ? 'class' : 'classes'}`} />
            <Stat label="Staff" value={error ? dash : stats.staff.toLocaleString()} />
            <Stat
              label="Fees collected"
              value={error ? dash : naira(stats.collected)}
              note={error ? '' : `of ${naira(stats.totalFees)} billed, ${collRate}%`}
              progress={error ? undefined : collRate}
            />
            <Stat
              label="Attendance"
              value={error ? dash : stats.totalAttendance > 0 ? `${attRate}%` : dash}
              note={error || stats.totalAttendance === 0 ? '' : `${stats.present.toLocaleString()} of ${stats.totalAttendance.toLocaleString()} records present`}
            />
          </>
        )}
      </SummaryStrip>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2">
          <Panel title="Needs attention" aside={loaded && !error && attention.length > 0 ? `${attention.length} open` : undefined}>
            {!loaded ? (
              <div className="p-4 space-y-3">
                {[0, 1].map(i => <div key={i} className="h-4 bg-surface-2 rounded animate-pulse" />)}
              </div>
            ) : attention.length === 0 ? (
              <p className="px-4 py-5 text-sm text-muted">{error ? 'Unavailable until the data loads.' : 'Nothing needs attention right now.'}</p>
            ) : (
              <ul className="divide-y divide-line">
                {attention.map(a => (
                  <li key={a.text} className="px-4 py-3 flex items-center gap-3 text-sm">
                    <span className={`w-2 h-2 rounded-full shrink-0 ${dot[a.tone]}`} aria-hidden="true" />
                    <span className="flex-1 text-ink">{a.text}</span>
                    <Link href={a.href} className="text-brand font-medium hover:underline shrink-0">{a.action}</Link>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </div>

        <div className="space-y-6">
          <Panel title="Shortcuts">
            <ul className="divide-y divide-line">
              {SHORTCUTS.map(s => (
                <li key={s.href + s.label}>
                  <Link href={s.href} className="flex items-center justify-between px-4 min-h-[44px] text-sm text-ink hover:bg-surface-2 transition-colors">
                    {s.label}
                    <ChevronRight size={16} className="text-muted" aria-hidden="true" />
                  </Link>
                </li>
              ))}
            </ul>
          </Panel>

          <Panel title="Recent admissions" action={<Link href="/dashboard/students" className="text-[13px] text-brand hover:underline">All students</Link>}>
            {!loaded ? (
              <div className="p-4 space-y-3">
                {[0, 1, 2].map(i => <div key={i} className="h-4 bg-surface-2 rounded animate-pulse" />)}
              </div>
            ) : recentStudents.length === 0 ? (
              <p className="px-4 py-5 text-sm text-muted">No students yet.</p>
            ) : (
              <ul className="divide-y divide-line">
                {recentStudents.map(s => (
                  <li key={s.id}>
                    <Link href={`/dashboard/students/${s.id}`} className="block px-4 py-2.5 hover:bg-surface-2 transition-colors">
                      <p className="text-sm text-ink font-medium">{s.first_name} {s.last_name}</p>
                      <p className="text-xs text-muted mt-0.5">{s.admission_no} · {s.class_name || 'No class'}</p>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </div>
      </div>
      {guideOpen && (
        <SetupGuide
          status={setup.status}
          unpaid={Boolean(billingStatus?.enforce && billingStatus.state === 'pending')}
          canPay={Boolean(billingStatus?.can_pay)} payBlockedReason={billingStatus ? blockedReason(billingStatus) : null}
          onPay={() => { setGuideOpen(false); window.location.assign('/dashboard/pay'); }}
          onClose={() => setGuideOpen(false)} />
      )}
    </div>
  );
}

/** A tutorial centre gets its own home: no terms, grades, report cards or fees. */
export default function DashboardHome() {
  return useIsCentre() ? <CentreHome /> : <SchoolHome />;
}
