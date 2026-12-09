'use client';

import { useState, useEffect } from 'react';
import { api, auth } from '@/lib/api';
import { LoadError } from '@/components/load-error';
import { useRouter } from 'next/navigation';
import { SummaryStrip, Stat, StatSkeleton, Panel, LinkList } from '@/components/ui/summary';
import { StudentDue, useHome } from '@/components/home-panels';
import { useIsCentre } from '@/lib/centre';
import { practice, type Progress } from '@/lib/practice';

const AREAS = [
  { label: 'My grades', text: 'Your scores for each subject.', href: '/student/grades' },
  { label: 'Attendance', text: 'Days you were present, absent or late.', href: '/student/attendance' },
  { label: 'Timetable', text: 'Your weekly schedule.', href: '/student/timetable' },
  { label: 'Online exams', text: 'Exams you can take or have taken.', href: '/student/exams' },
];

const CENTRE_AREAS = [
  { label: 'Past questions', text: 'Practise JAMB and WAEC questions and see how you are doing.', href: '/student/practice' },
  { label: 'Live classes', text: 'Join your class when it is on.', href: '/student/live' },
  { label: 'Online exams', text: 'Exams you can take or have taken.', href: '/student/exams' },
  { label: 'Announcements', text: 'News from your centre.', href: '/student/news' },
];

export default function StudentDashboard() {
  const router = useRouter();
  const centre = useIsCentre();
  const [progress, setProgress] = useState<Progress | null>(null);
  const [profile, setProfile] = useState<{ first_name: string; last_name: string; admission_no: string; class_name?: string; } | null>(null);
  const [gradeCount, setGradeCount] = useState(0);
  const [attRate, setAttRate] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const home = useHome();

  useEffect(() => {
    auth.me().then(user => {
      if (user.role !== 'student') { router.push('/login'); return; }
    }).catch(() => router.push('/login'));

    setLoading(true); setFailed(false);
    (async () => {
      try {
        const me = await auth.me();
        if (centre) {
          const [profile, prog] = await Promise.all([
            api.students.get(me.id) as Promise<{ first_name: string; last_name: string; admission_no: string; class_name?: string }>,
            practice.progress().catch(() => null),
          ]);
          setProfile(profile); setProgress(prog);
          return;
        }
        const [profile, gr, att] = await Promise.all([
          api.students.get(me.id) as Promise<{ first_name: string; last_name: string; admission_no: string; class_name?: string }>,
          api.grades.list(),
          api.attendance.list(),
        ]);
        setProfile(profile);
        setGradeCount(Array.isArray(gr) ? gr.length : 0);
        const attArr = Array.isArray(att) ? att as Array<{ status: string }> : [];
        const p = attArr.filter(a => a.status === 'present').length;
        setAttRate(attArr.length > 0 ? Math.round((p / attArr.length) * 100) : null);
      } catch { setFailed(true); }
      finally { setLoading(false); }
    })();
  }, [router, attempt, centre]);

  return (
    <div className="max-w-[1120px]">
      <header className="mb-6">
        <h1 className="text-[22px] font-semibold text-ink leading-tight">{profile ? `${profile.first_name} ${profile.last_name}` : 'Overview'}</h1>
        {profile && <p className="text-[13px] text-muted mt-1">{profile.admission_no} · {profile.class_name || (centre ? 'Batch not set' : 'Class not set')}</p>}
      </header>

      {failed && <LoadError what={centre ? 'your practice' : 'your results and attendance'} onRetry={() => setAttempt(a => a + 1)} />}
      {!failed && centre && <SummaryStrip cols={2} className="mb-6">
        {loading ? Array.from({ length: 2 }).map((_, i) => <StatSkeleton key={i} />) : (() => {
          const rows = progress?.subjects ?? [];
          const answered = rows.reduce((n, r) => n + r.answered, 0);
          const right = rows.reduce((n, r) => n + r.right, 0);
          return (
            <>
              <Stat label="Questions answered" value={answered.toLocaleString()} note={answered === 0 ? 'Start with Past questions' : undefined} />
              <Stat label="Right so far" value={answered === 0 ? '-' : `${Math.round((right / answered) * 100)}%`} />
            </>
          );
        })()}
      </SummaryStrip>}
      {!failed && !centre && <SummaryStrip cols={2} className="mb-6">
        {loading ? Array.from({ length: 2 }).map((_, i) => <StatSkeleton key={i} />) : (
          <>
            <Stat label="Results available" value={gradeCount} />
            <Stat
              label="Attendance rate"
              value={attRate === null ? '-' : `${attRate}%`}
              tone={attRate !== null && attRate < 75 ? 'danger' : undefined}
              note={attRate === null ? 'No attendance recorded yet' : undefined}
            />
          </>
        )}
      </SummaryStrip>}

      <div className="mb-6"><StudentDue home={home} /></div>

      <Panel title="Where to look">
        <LinkList items={centre ? CENTRE_AREAS : AREAS} />
      </Panel>
    </div>
  );
}
