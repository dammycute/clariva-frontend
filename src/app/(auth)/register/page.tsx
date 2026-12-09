import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight, GraduationCap, School } from 'lucide-react';
import { AuthShell } from '@/components/auth-shell';

export const metadata: Metadata = {
  title: 'Get started',
  description: 'Choose how you will use Clarriva: as a school or as a tutorial centre.',
  alternates: { canonical: '/register' },
};

const CHOICES = [
  { href: '/register/school', icon: School, title: 'A school', body: 'Records, results, fees and CBT exams for a nursery, primary or secondary school.' },
  { href: '/register/centre', icon: GraduationCap, title: 'A tutorial centre', body: 'JAMB and WAEC practice, mock exams and live classes for your batches.' },
] as const;

export default function RegisterChooserPage() {
  return (
    <AuthShell sideLink={{ href: '/login', label: 'Already have an account? Sign in' }} width="max-w-[480px]">
      <h1 className="text-2xl font-semibold text-ink tracking-tight">Get started with Clarriva</h1>
      <p className="text-sm text-muted mt-1 mb-6">What are you setting up?</p>
      <div className="space-y-3">
        {CHOICES.map(({ href, icon: Icon, title, body }) => (
          <Link key={href} href={href} className="group flex items-start gap-4 rounded-lg border border-line bg-surface p-5 hover:border-ink/40 transition-colors">
            <span className="mt-0.5 grid h-10 w-10 shrink-0 place-items-center rounded-full bg-brand-soft text-brand"><Icon size={20} aria-hidden="true" /></span>
            <span className="flex-1">
              <span className="block text-[15px] font-semibold text-ink">{title}</span>
              <span className="block text-sm text-muted mt-1 text-pretty">{body}</span>
            </span>
            <ArrowRight size={18} className="mt-1 text-muted group-hover:text-ink transition-colors" aria-hidden="true" />
          </Link>
        ))}
      </div>
    </AuthShell>
  );
}
