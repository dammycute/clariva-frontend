'use client';

import { PortalShell } from '@/components/portal-shell';
import type { NavSection } from '@/components/sidebar';
import { LayoutDashboard, Users, CheckCircle2, FileText, MonitorCheck, BookOpenCheck, FileQuestion, Video, Calendar, Megaphone } from 'lucide-react';

const icon = { size: 16, strokeWidth: 1.75 } as const;

const NAV: NavSection[] = [
  { section: '', items: [
    { label: 'Dashboard', href: '/teacher', icon: <LayoutDashboard {...icon} /> },
  ]},
  { section: 'Teaching', items: [
    { label: 'My students', href: '/teacher/classes', icon: <Users {...icon} /> },
    { label: 'Attendance', href: '/teacher/attendance', icon: <CheckCircle2 {...icon} /> },
    { label: 'Grades', href: '/teacher/grades', icon: <FileText {...icon} /> },
    { label: 'CBT', href: '/teacher/cbt', icon: <MonitorCheck {...icon} /> },
    { label: 'Live classes', href: '/teacher/live', icon: <Video {...icon} />, centreOnly: true },
    { label: 'Practice progress', href: '/teacher/practice', icon: <BookOpenCheck {...icon} />, centreOnly: true },
    { label: 'Our questions', href: '/teacher/questions', icon: <FileQuestion {...icon} />, centreOnly: true },
    { label: 'Timetable', href: '/teacher/timetable', icon: <Calendar {...icon} /> },
    { label: 'Announcements', href: '/teacher/news', icon: <Megaphone {...icon} /> },
  ]},
];

export default function TeacherLayout({ children }: { children: React.ReactNode }) {
  return <PortalShell nav={NAV} bell>{children}</PortalShell>;
}
