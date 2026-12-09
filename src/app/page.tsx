import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight, GraduationCap, History, Layers, Lock, MonitorCheck, School } from 'lucide-react';
import { Reveal } from '@/components/landing/reveal';
import { Logo } from '@/components/logo';
import { WHATSAPP_DISPLAY, WHATSAPP_LINK } from '@/lib/pricing';

export const metadata: Metadata = {
  title: { absolute: 'Clarriva: software for Nigerian schools and tutorial centres' },
  alternates: { canonical: '/' },
  description:
    'School management, results, fees and CBT exams for schools. Past questions, mock exams and live classes for JAMB and WAEC tutorial centres.',
  openGraph: {
    title: 'Clarriva: run your school or tutorial centre with clarity',
    description: 'One platform for Nigerian schools and tutorial centres.',
  },
};

const BTN = 'inline-flex items-center justify-center gap-2 h-12 px-6 rounded-full text-[15px] font-medium transition-[opacity,transform,background-color] duration-150 active:scale-[0.98]';
const PRIMARY = `${BTN} bg-ink text-page hover:opacity-85`;
const SECONDARY = `${BTN} border border-ink/20 bg-surface text-ink hover:bg-surface-2`;
const H2 = 'font-display text-3xl sm:text-4xl lg:text-5xl font-semibold tracking-tight text-balance leading-[1.1]';
const NAV_BTN = '!h-10 !px-3.5 sm:!px-4 !text-[13px] sm:!text-sm whitespace-nowrap';

const PRODUCTS = [
  {
    href: '/schools', signUp: '/register/school', icon: School, tint: 'bg-[var(--tint-sky)]',
    kicker: 'For schools', title: 'Run the whole school from one record',
    body: 'Student records, attendance, results and report cards, fees, timetables and CBT exams, with a portal for staff, students and parents.',
    cta: 'Explore for schools', start: 'Set up your school',
  },
  {
    href: '/centres', signUp: '/register/centre', icon: GraduationCap, tint: 'bg-[var(--tint-mint)]',
    kicker: 'For tutorial centres', title: 'Prepare students for JAMB and WAEC',
    body: 'Past questions with explanations, mock exams in the real format, live classes and progress by topic, for every batch you teach.',
    cta: 'Explore for centres', start: 'Set up your centre',
  },
] as const;

const SHARED = [
  [MonitorCheck, 'Works on any phone or computer', 'Nothing to install. Exams keep working when the internet drops.'],
  [Layers, 'Your own address', 'Each school and centre gets its own portal, such as yourname.clarriva.com.'],
  [Lock, 'Kept apart and encrypted', "Your records are separate from every other organisation's, and sensitive details are encrypted."],
  [History, 'Every change logged', 'See who changed what and when. Only the right roles can edit.'],
] as const;

export default function HomePage() {
  return (
    <div className="landing min-h-dvh text-ink">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:bg-surface focus:px-3 focus:py-2 focus:rounded">
        Skip to content
      </a>

      <header className="sticky top-0 z-40 border-b border-line bg-page/90 backdrop-blur">
        <div className="max-w-6xl mx-auto px-4 sm:px-5 h-[72px] flex items-center justify-between gap-3 sm:gap-6">
          <Link href="/" aria-label="Clarriva home" className="shrink-0"><Logo className="h-8 w-auto" /></Link>
          <nav aria-label="Main" className="hidden md:flex items-center gap-8">
            <Link href="/schools" className="text-[15px] text-muted hover:text-ink py-3">For schools</Link>
            <Link href="/centres" className="text-[15px] text-muted hover:text-ink py-3">For tutorial centres</Link>
          </nav>
          <div className="flex items-center gap-2">
            <Link href="/login" className={`${SECONDARY} ${NAV_BTN}`}>Sign in</Link>
            <Link href="/register" className={`${PRIMARY} ${NAV_BTN}`}>Get started</Link>
          </div>
        </div>
      </header>

      <main id="main">
        <section className="relative overflow-hidden">
          <div className="hero-glow" aria-hidden="true" />
          <div className="relative z-10 max-w-4xl mx-auto px-5 pt-16 pb-14 lg:pt-28 lg:pb-20 text-center">
            <h1 className="rise font-display text-[2.8rem] sm:text-6xl lg:text-7xl font-semibold tracking-tight text-balance leading-[1.04]" style={{ '--d': '80ms' } as React.CSSProperties}>
              Software for schools and tutorial centres
            </h1>
            <p className="rise mt-6 text-lg sm:text-xl text-muted max-w-[52ch] mx-auto text-pretty" style={{ '--d': '160ms' } as React.CSSProperties}>
              One platform built for Nigeria. Schools run records, results and fees. Tutorial centres run practice, mocks and live classes.
            </p>
            <div className="rise mt-9 flex flex-wrap justify-center gap-3" style={{ '--d': '240ms' } as React.CSSProperties}>
              <Link href="/register" className={PRIMARY}>Get started <ArrowRight size={17} aria-hidden="true" /></Link>
              <Link href="/login" className={SECONDARY}>Sign in</Link>
            </div>
          </div>
        </section>

        <section className="pb-16 lg:pb-24" aria-labelledby="products">
          <div className="max-w-6xl mx-auto px-5">
            <h2 id="products" className="sr-only">Choose your product</h2>
            <div className="grid md:grid-cols-2 gap-5">
              {PRODUCTS.map((p, i) => (
                <Reveal key={p.href} delay={i * 100}>
                  <div className="h-full rounded-2xl border border-line bg-surface p-7 sm:p-9 flex flex-col">
                    <span className={`grid h-12 w-12 place-items-center rounded-xl ${p.tint}`}><p.icon size={24} aria-hidden="true" /></span>
                    <p className="mt-6 text-[13px] font-medium text-muted">{p.kicker}</p>
                    <h3 className="mt-1 font-display text-2xl sm:text-3xl font-semibold tracking-tight text-balance">{p.title}</h3>
                    <p className="mt-3 text-[15px] text-muted text-pretty flex-1">{p.body}</p>
                    <div className="mt-7 flex flex-wrap gap-3">
                      <Link href={p.href} className={PRIMARY}>{p.cta} <ArrowRight size={17} aria-hidden="true" /></Link>
                      <Link href={p.signUp} className={SECONDARY}>{p.start}</Link>
                    </div>
                  </div>
                </Reveal>
              ))}
            </div>
          </div>
        </section>

        <section className="border-t border-line bg-surface-2/50 py-16 lg:py-24" aria-labelledby="shared">
          <div className="max-w-6xl mx-auto px-5">
            <Reveal><h2 id="shared" className={`${H2} max-w-3xl`}>The same care, whichever you run</h2></Reveal>
            <div className="mt-12 grid sm:grid-cols-2 lg:grid-cols-4 gap-8">
              {SHARED.map(([Icon, title, body], i) => (
                <Reveal key={title} delay={i * 60}>
                  <Icon size={22} className="text-ink" aria-hidden="true" />
                  <h3 className="mt-4 text-[17px] font-semibold">{title}</h3>
                  <p className="mt-2 text-[15px] text-muted text-pretty">{body}</p>
                </Reveal>
              ))}
            </div>
          </div>
        </section>

        <section className="py-16 lg:py-24" aria-labelledby="signin">
          <div className="max-w-3xl mx-auto px-5 text-center">
            <Reveal>
              <h2 id="signin" className={H2}>Already on Clarriva?</h2>
              <p className="mt-4 text-lg text-muted text-pretty">
                Sign in at your school or centre&apos;s own address. Not sure what it is? Ask your administrator, or message us.
              </p>
              <div className="mt-8 flex flex-wrap justify-center gap-3">
                <Link href="/login" className={PRIMARY}>Sign in</Link>
                <a href={WHATSAPP_LINK} target="_blank" rel="noopener noreferrer" className={SECONDARY}>WhatsApp {WHATSAPP_DISPLAY}</a>
              </div>
            </Reveal>
          </div>
        </section>
      </main>

      <footer className="border-t border-line">
        <div className="max-w-6xl mx-auto px-5 py-10 flex flex-wrap items-center justify-between gap-4 text-sm text-muted">
          <p>&copy; {new Date().getFullYear()} Clarriva. Built by{' '}
            <a href="https://www.studio8six.com" target="_blank" rel="noopener noreferrer" className="font-medium text-ink underline underline-offset-2 hover:opacity-80">Studio8six</a>.
          </p>
          <nav aria-label="Footer" className="flex flex-wrap gap-x-6">
            <Link href="/schools" className="hover:text-ink py-3">For schools</Link>
            <Link href="/centres" className="hover:text-ink py-3">For tutorial centres</Link>
            <Link href="/terms" className="hover:text-ink py-3">Terms</Link>
            <Link href="/login" className="hover:text-ink py-3">Sign in</Link>
          </nav>
        </div>
      </footer>
    </div>
  );
}
