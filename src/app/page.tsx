import type { Metadata } from 'next';
import Link from 'next/link';
import { GraduationCap, School } from 'lucide-react';
import { Logo } from '@/components/logo';
import { SchoolsMain } from '@/components/landing/schools-main';
import { CentresMain } from '@/components/landing/centres-main';
import { WHATSAPP_LINK } from '@/lib/pricing';

export async function generateMetadata({ searchParams }: { searchParams: Promise<{ for?: string }> }): Promise<Metadata> {
  const centres = (await searchParams).for === 'centres';
  return {
    title: { absolute: centres
      ? 'Clarriva for tutorial centres: JAMB and WAEC practice, mocks and live classes'
      : 'Clarriva: school management for Nigerian secondary schools' },
    alternates: { canonical: centres ? '/?for=centres' : '/' },
    description: centres
      ? 'Past questions with explanations, JAMB and WAEC style mock exams, live classes and student progress for tutorial centres.'
      : 'Student records, attendance, results, fees and computer-based tests in one platform. Exams keep working when the internet drops.',
    openGraph: {
      title: centres ? 'Clarriva for tutorial centres' : 'Clarriva: run your school with clarity',
      description: centres
        ? 'Past questions, mock exams and live classes for JAMB and WAEC centres.'
        : 'Records, results, fees and CBT exams for Nigerian secondary schools.',
    },
  };
}

const BTN = 'inline-flex items-center justify-center gap-2 h-12 px-6 rounded-full text-[15px] font-medium transition-[opacity,transform,background-color] duration-150 active:scale-[0.98]';
const PRIMARY = `${BTN} bg-ink text-page hover:opacity-85`;
const SECONDARY = `${BTN} border border-ink/20 bg-surface text-ink hover:bg-surface-2`;
const NAV_BTN = '!h-10 !px-3.5 sm:!px-4 !text-[13px] sm:!text-sm whitespace-nowrap';

const TABS = [
  { key: 'schools', href: '/', label: 'For schools', icon: School, signUp: '/register/school' },
  { key: 'centres', href: '/?for=centres', label: 'For tutorial centres', icon: GraduationCap, signUp: '/register/centre' },
] as const;

/** One homepage. `/?for=centres` shows the tutorial centre side; the default shows schools. */
export default async function HomePage({ searchParams }: { searchParams: Promise<{ for?: string }> }) {
  const { for: which } = await searchParams;
  const tab = which === 'centres' ? TABS[1] : TABS[0];

  return (
    <div className="landing min-h-dvh text-ink">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:bg-surface focus:px-3 focus:py-2 focus:rounded">
        Skip to content
      </a>

      <header className="sticky top-0 z-40 border-b border-line bg-page/90 backdrop-blur">
        <div className="max-w-6xl mx-auto px-4 sm:px-5 h-[72px] flex items-center justify-between gap-3 sm:gap-6">
          <Link href="/" aria-label="Clarriva home" className="shrink-0"><Logo className="h-8 w-auto" /></Link>
          <div role="tablist" aria-label="I run a" className="hidden sm:flex items-center gap-1 rounded-full border border-line bg-surface p-1">
            {TABS.map(t => (
              <Link key={t.key} href={t.href} role="tab" aria-selected={t.key === tab.key} scroll={false}
                className={`inline-flex items-center gap-2 h-9 px-4 rounded-full text-sm font-medium whitespace-nowrap transition-colors ${t.key === tab.key ? 'bg-ink text-page' : 'text-muted hover:text-ink'}`}>
                <t.icon size={15} aria-hidden="true" />{t.label}
              </Link>
            ))}
          </div>
          <div className="flex items-center gap-2">
            <Link href="/login" className={`${SECONDARY} ${NAV_BTN}`}>Sign in</Link>
            <Link href={tab.signUp} className={`${PRIMARY} ${NAV_BTN}`}>Get started</Link>
          </div>
        </div>
        <div role="tablist" aria-label="I run a" className="sm:hidden flex border-t border-line">
          {TABS.map(t => (
            <Link key={t.key} href={t.href} role="tab" aria-selected={t.key === tab.key} scroll={false}
              className={`flex-1 text-center py-3 text-sm font-medium ${t.key === tab.key ? 'text-ink border-b-2 border-ink' : 'text-muted'}`}>
              {t.label}
            </Link>
          ))}
        </div>
      </header>

      <main id="main">
        {tab.key === 'centres' ? <CentresMain /> : <SchoolsMain />}
      </main>

      <footer className="border-t border-line">
        <div className="max-w-6xl mx-auto px-5 py-10 flex flex-wrap items-center justify-between gap-4 text-sm text-muted">
          <p>&copy; {new Date().getFullYear()} Clarriva. Built by{' '}
            <a href="https://www.studio8six.com" target="_blank" rel="noopener noreferrer" className="font-medium text-ink underline underline-offset-2 hover:opacity-80">Studio8six</a>.
          </p>
          <nav aria-label="Footer" className="flex flex-wrap gap-x-6">
            <a href={WHATSAPP_LINK} target="_blank" rel="noopener noreferrer" className="hover:text-ink py-3">WhatsApp</a>
            <Link href="/terms" className="hover:text-ink py-3">Terms</Link>
            <Link href="/login" className="hover:text-ink py-3">Sign in</Link>
          </nav>
        </div>
      </footer>
    </div>
  );
}
