'use client';

import { useEffect, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { PortalShell } from '@/components/portal-shell';
import { billing, type BillingStatus } from '@/lib/billing';
import { auth } from '@/lib/api';
import { PAY_PATH, isOpenBeforePayment, paymentSkipped } from '@/lib/payment-gate';
import { LockedPage } from '@/components/locked-page';
import { BillingBanner } from '@/components/billing-banner';
import type { NavSection } from '@/components/sidebar';
import {
  LayoutDashboard, Users, School, CheckCircle2, UserCog, FileText, Calendar,
  MonitorCheck, BookOpenCheck, FileQuestion, Video, Banknote, ClipboardList, Settings, HardDrive, CreditCard, Megaphone, Router,
} from 'lucide-react';

const icon = { size: 16, strokeWidth: 1.75 } as const;

const NAV: NavSection[] = [
  { section: '', items: [
    { label: 'Dashboard', href: '/dashboard', icon: <LayoutDashboard {...icon} /> },
  ]},
  { section: 'Academics', items: [
    { label: 'Students', href: '/dashboard/students', icon: <Users {...icon} /> },
    { label: 'Classes', href: '/dashboard/students?tab=classes', icon: <School {...icon} /> },
    { label: 'Attendance', href: '/dashboard/attendance', icon: <CheckCircle2 {...icon} /> },
    { label: 'Grades', href: '/dashboard/grades', icon: <FileText {...icon} /> },
    { label: 'Timetable', href: '/dashboard/timetable', icon: <Calendar {...icon} /> },
    { label: 'CBT', href: '/dashboard/cbt', icon: <MonitorCheck {...icon} /> },
    { label: 'Exam hubs', href: '/dashboard/hubs', icon: <Router {...icon} /> },
    { label: 'Live classes', href: '/dashboard/live', icon: <Video {...icon} />, centreOnly: true },
    { label: 'Practice progress', href: '/dashboard/practice', icon: <BookOpenCheck {...icon} />, centreOnly: true },
    { label: 'Our questions', href: '/dashboard/questions', icon: <FileQuestion {...icon} />, centreOnly: true },
  ]},
  { section: 'Finance', items: [
    { label: 'Fees', href: '/dashboard/fees', icon: <Banknote {...icon} /> },
  ]},
  { section: 'School', items: [
    { label: 'Staff', href: '/dashboard/teachers', icon: <UserCog {...icon} /> },
    { label: 'Announcements', href: '/dashboard/comms', icon: <Megaphone {...icon} /> },
  ]},
  { section: 'Admin', items: [
    { label: 'Billing', href: '/dashboard/billing', icon: <CreditCard {...icon} /> },
    { label: 'Activity log', href: '/dashboard/audit', icon: <ClipboardList {...icon} /> },
    { label: 'Settings', href: '/dashboard/settings', icon: <Settings {...icon} /> },
    { label: 'Backup', href: '/dashboard/backup', icon: <HardDrive {...icon} /> },
  ]},
];

const PAYING_ROLES = ['school_admin', 'admin_officer'];

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const path = usePathname() || '';
  const [status, setStatus] = useState<BillingStatus | null>(null);

  useEffect(() => {
    const role = auth.getRole();
    if (!role || !PAYING_ROLES.includes(role)) return;
    billing.status().then(setStatus).catch(() => undefined);
  }, []);

  // Billing is on and nothing is paid: show the payment screen once per visit (it has "Skip for now").
  const unpaid = Boolean(status?.enforce && status.state === 'pending');
  useEffect(() => {
    if (unpaid && status?.can_pay && path !== PAY_PATH && !paymentSkipped()) router.replace(PAY_PATH);
  }, [unpaid, status, path, router]);

  if (path === PAY_PATH) return <>{children}</>;      // its own full page, no menu

  return (
    <PortalShell nav={NAV} showSchool bell>
      <BillingBanner />
      {unpaid && !isOpenBeforePayment(path) ? <LockedPage canPay={Boolean(status?.can_pay)} /> : children}
    </PortalShell>
  );
}
