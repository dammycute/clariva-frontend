'use client';

import { useState, useEffect } from 'react';
import { api, auth } from '@/lib/api';
import { LoadError } from '@/components/load-error';
import { useRouter } from 'next/navigation';
import { SummaryStrip, Stat, StatSkeleton, Panel, LinkList } from '@/components/ui/summary';
import { MyDay, useHome } from '@/components/home-panels';

const WORK = [
  { label: 'Mark attendance', text: 'Record who is in class today.', href: '/teacher/attendance' },
  { label: 'Enter grades', text: 'Add scores for your subjects.', href: '/teacher/grades' },
  { label: 'My classes', text: 'See the classes you teach and their students.', href: '/teacher/classes' },
  { label: 'Timetable', text: 'Your weekly schedule.', href: '/teacher/timetable' },
];

export default function TeacherDashboard() {
  const router = useRouter();
  const [stats, setStats] = useState({ classes: 0, students: 0, subjects: 0, examSessions: 0, avgScore: 0 });
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const home = useHome();

  useEffect(() => {
    auth.me().then(user => {
      if (user.role !== 'teacher') { router.push('/login'); return; }
    }).catch(() => router.push('/login'));

    setLoading(true); setFailed(false);
    (async () => {
      try {
        const cls = await api.classes.list({ teacher_id: 'me' });
        const classIds = (Array.isArray(cls) ? cls : []).map(c => c.id).filter(Boolean);
        // A student is in one class, so the class counts add up to the number of students.
        const perClass = await Promise.all(classIds.map(id => api.students.count({ class_id: String(id) })));
        const studentCount = perClass.reduce((a, n) => a + n, 0);
        const sub = await api.subjects.list({ teacher_id: 'me' });
        setStats({
          classes: classIds.length,
          students: studentCount,
          subjects: Array.isArray(sub) ? sub.length : 0,
          examSessions: 0,
          avgScore: 0,
        });

        try {
          const sessions = await api.examSessions.list() as Array<{ score: number; total_marks: number }>;
          if (Array.isArray(sessions)) {
            const total = sessions.reduce((a, s) => a + (s.score || 0), 0);
            setStats(prev => ({
              ...prev,
              examSessions: sessions.length,
              avgScore: sessions.length > 0 ? Math.round((total / sessions.length) * 100) / 100 : 0,
            }));
          }
        } catch { /* exam figures are optional */ }
      } catch { setFailed(true); }
      finally { setLoading(false); }
    })();
  }, [router, attempt]);

  return (
    <div className="max-w-[1120px]">
      <header className="mb-6">
        <h1 className="text-[22px] font-semibold text-ink leading-tight">Overview</h1>
        <p className="text-[13px] text-muted mt-1">Your classes, students and exams.</p>
      </header>

      <div className="mb-6"><MyDay home={home} /></div>

      {failed && <LoadError what="your classes and students" onRetry={() => setAttempt(a => a + 1)} />}
      {!failed && <SummaryStrip className="mb-6">
        {loading ? Array.from({ length: 4 }).map((_, i) => <StatSkeleton key={i} />) : (
          <>
            <Stat label="Classes" value={stats.classes} />
            <Stat label="Students" value={stats.students.toLocaleString()} />
            <Stat label="Subjects" value={stats.subjects} />
            <Stat
              label="Online exam attempts"
              value={stats.examSessions}
              note={stats.examSessions > 0 ? `average score ${stats.avgScore}` : undefined}
            />
          </>
        )}
      </SummaryStrip>}

      <Panel title="Where to work">
        <LinkList items={WORK} />
      </Panel>
    </div>
  );
}
