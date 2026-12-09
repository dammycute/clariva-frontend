'use client';

import { useState, useEffect } from 'react';
import { api, auth } from '@/lib/api';
import { LoadError } from '@/components/load-error';
import { useRouter } from 'next/navigation';
import { SummaryStrip, Stat, StatSkeleton, Panel, LinkList } from '@/components/ui/summary';
import { MyDay, useHome } from '@/components/home-panels';
import { useIsCentre } from '@/lib/centre';

const WORK = [
  { label: 'Mark attendance', text: 'Record who is in class today.', href: '/teacher/attendance' },
  { label: 'Enter grades', text: 'Add scores for your subjects.', href: '/teacher/grades' },
  { label: 'My classes', text: 'See the classes you teach and their students.', href: '/teacher/classes' },
  { label: 'Timetable', text: 'Your weekly schedule.', href: '/teacher/timetable' },
];

const CENTRE_WORK = [
  { label: 'Live classes', text: 'Start or schedule a class.', href: '/teacher/live' },
  { label: 'Practice progress', text: 'See how each batch is doing on past questions.', href: '/teacher/practice' },
  { label: 'Our questions', text: 'Add your own practice questions.', href: '/teacher/questions' },
  { label: 'My students', text: 'The batches you teach and their students.', href: '/teacher/classes' },
  { label: 'CBT', text: 'Set a test and see the results.', href: '/teacher/cbt' },
];

export default function TeacherDashboard() {
  const router = useRouter();
  const centre = useIsCentre();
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
        <p className="text-[13px] text-muted mt-1">{centre ? 'Your batches, students and live classes.' : 'Your classes, students and exams.'}</p>
      </header>

      <div className="mb-6"><MyDay home={home} /></div>

      {failed && <LoadError what={centre ? 'your batches and students' : 'your classes and students'} onRetry={() => setAttempt(a => a + 1)} />}
      {!failed && <SummaryStrip cols={centre ? 3 : 4} className="mb-6">
        {loading ? Array.from({ length: 4 }).map((_, i) => <StatSkeleton key={i} />) : (
          <>
            <Stat label={centre ? 'Batches' : 'Classes'} value={stats.classes} />
            <Stat label="Students" value={stats.students.toLocaleString()} />
            {!centre && <Stat label="Subjects" value={stats.subjects} />}
            <Stat
              label="Online exam attempts"
              value={stats.examSessions}
              note={stats.examSessions > 0 ? `average score ${stats.avgScore}` : undefined}
            />
          </>
        )}
      </SummaryStrip>}

      <Panel title="Where to work">
        <LinkList items={centre ? CENTRE_WORK : WORK} />
      </Panel>
    </div>
  );
}
