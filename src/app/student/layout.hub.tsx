'use client';

import { PortalShell } from '@/components/portal-shell';
import type { NavSection } from '@/components/sidebar';
import { MonitorCheck } from 'lucide-react';

// On the exam hub a student can only sit exams: the other student pages (grades, attendance, timetable,
// announcements) live in Clarriva online, so they are not in the menu here.
const NAV: NavSection[] = [
  { section: '', items: [
    { label: 'CBT', href: '/student/exams', icon: <MonitorCheck size={16} strokeWidth={1.75} /> },
  ]},
];

export default function StudentLayout({ children }: { children: React.ReactNode }) {
  return <PortalShell nav={NAV}>{children}</PortalShell>;
}
