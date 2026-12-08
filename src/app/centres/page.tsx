import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight, BookOpenCheck, Check, FileQuestion, MonitorCheck, TrendingUp, Video } from 'lucide-react';
import { Reveal } from '@/components/landing/reveal';
import { Logo } from '@/components/logo';
import { naira } from '@/lib/pricing';

export const metadata: Metadata = {
  title: { absolute: 'Clarriva for tutorial centres: JAMB and WAEC practice, mocks and live classes' },
  alternates: { canonical: '/centres' },
  description:
    'Past questions with explanations, JAMB and WAEC style mock exams, live classes and student progress for tutorial centres.',
  openGraph: {
    title: 'Clarriva for tutorial centres',
    description: 'Past questions, mock exams and live classes for JAMB and WAEC centres.',
  },
};

const BTN = 'inline-flex items-center justify-center gap-2 h-12 px-6 rounded-full text-[15px] font-medium transition-[opacity,transform,background-color] duration-150 active:scale-[0.98]';
const PRIMARY = `${BTN} bg-ink text-page hover:opacity-85`;
const SECONDARY = `${BTN} border border-ink/20 bg-surface text-ink hover:bg-surface-2`;
const H2 = 'font-display text-3xl sm:text-4xl lg:text-5xl font-semibold tracking-tight text-balance leading-[1.1]';
const SIGN_UP = '/onboard?centre=1';

const FEATURES = [
  [BookOpenCheck, 'Past questions with explanations',
    'Students practise WAEC past questions by year, by topic or in a timed mock. Every answer comes with an explanation.'],
  [MonitorCheck, 'JAMB and WAEC style mocks',
    'Set a mock exam in the real format: subject tabs, an on-screen calculator, a JAMB score out of 400 and a full answer review.'],
  [Video, 'Live classes',
    'Teach a batch live inside Clarriva. Students join with one tap, and you see who came. Works on low data.'],
  [TrendingUp, 'Progress you can act on',
    'See which topics each student and each batch are weak in, then teach those first.'],
  [FileQuestion, 'Your own questions',
    'Add questions from your own notes and tests. Only your students see them.'],
] as const;

const STEPS = [
  ['Sign up your centre', 'Tell us about your centre and choose your address, for example brightminds.clarriva.com.'],
  ['Add batches and students', 'Create a batch such as "WAEC 2027 Morning" and import your students from a file.'],
  ['Start practising', 'Students sign in and practise. You set mocks, hold live classes and follow progress.'],
] as const;

// PLACEHOLDER prices. Replace with the real prices before launch.
const PLANS = [
  { name: 'Starter', students: 'Up to 50 students', price: 10000 },
  { name: 'Growth', students: 'Up to 150 students', price: 25000, featured: true },
  { name: 'Large', students: 'Up to 400 students', price: 50000 },
] as const;
const INCLUDED = ['Past questions practice', 'Mock exams and CBT', 'Live classes', 'Progress by student and batch', 'Your own questions'];

const FAQ = [
  ['Which exams are covered?', 'WAEC past questions come first, with more subjects added over time. You can add your own questions for any exam.'],
  ['Do students need to install anything?', 'No. Clarriva runs in the browser on a phone or a computer.'],
  ['How many students can join a live class?', 'Up to 50 at a time. Students can switch off video to save data.'],
  ['Can parents sign in?', 'Not for now. Centres see their students, and students see their own progress.'],
] as const;

export default function CentresPage() {
  return (
    <div className="landing min-h-dvh text-ink">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:bg-surface focus:px-3 focus:py-2 focus:rounded">
        Skip to content
      </a>

      <header className="sticky top-0 z-40 border-b border-line bg-page/90 backdrop-blur">
        <div className="max-w-6xl mx-auto px-4 sm:px-5 h-[72px] flex items-center justify-between gap-3 sm:gap-6">
          <Link href="/centres" aria-label="Clarriva for centres home" className="shrink-0"><Logo className="h-8 w-auto" /></Link>
          <nav aria-label="Main" className="hidden lg:flex items-center gap-8">
            <a href="#features" className="text-[15px] text-muted hover:text-ink py-3">What you get</a>
            <a href="#start" className="text-[15px] text-muted hover:text-ink py-3">How it works</a>
            <a href="#pricing" className="text-[15px] text-muted hover:text-ink py-3">Pricing</a>
            <a href="#faq" className="text-[15px] text-muted hover:text-ink py-3">Questions</a>
          </nav>
          <div className="flex shrink-0 items-center gap-2">
            <Link href="/login" className={`${SECONDARY} !h-10 !px-3.5 sm:!px-4 !text-[13px] sm:!text-sm whitespace-nowrap`}>Sign in</Link>
            <Link href={SIGN_UP} className={`${PRIMARY} !h-10 !px-3.5 sm:!px-4 !text-[13px] sm:!text-sm whitespace-nowrap`}>
              <span className="sm:hidden">Sign up</span>
              <span className="hidden sm:inline">Sign up your centre</span>
            </Link>
          </div>
        </div>
      </header>

      <main id="main">
        <section className="relative overflow-hidden">
          <div className="hero-glow" aria-hidden="true" />
          <div className="relative z-10 max-w-4xl mx-auto px-5 pt-16 pb-16 lg:pt-28 lg:pb-24 text-center">
            <h1 className="rise font-display text-[2.6rem] sm:text-6xl lg:text-7xl font-semibold tracking-tight text-balance leading-[1.04]">
              Get your students ready for JAMB and WAEC
            </h1>
            <p className="rise mt-6 text-lg sm:text-xl text-muted max-w-[52ch] mx-auto text-pretty" style={{ '--d': '120ms' } as React.CSSProperties}>
              Past questions with explanations, mock exams in the real format, live classes and clear progress for every student, all in one place for your tutorial centre.
            </p>
            <div className="rise mt-9 flex flex-wrap justify-center gap-3" style={{ '--d': '200ms' } as React.CSSProperties}>
              <Link href={SIGN_UP} className={PRIMARY}>Sign up your centre <ArrowRight size={17} aria-hidden="true" /></Link>
              <a href="#pricing" className={SECONDARY}>See pricing</a>
            </div>
          </div>
        </section>

        <section id="features" className="scroll-mt-20 max-w-6xl mx-auto px-5 py-16 lg:py-24" aria-labelledby="features-title">
          <Reveal>
            <h2 id="features-title" className={H2}>Everything a centre needs to prepare students</h2>
          </Reveal>
          <div className="mt-10 grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {FEATURES.map(([Icon, title, body], i) => (
              <Reveal key={title} delay={i * 60}>
                <div className="h-full rounded-2xl border border-line bg-surface p-6">
                  <Icon size={22} aria-hidden="true" className="text-brand" />
                  <h3 className="mt-4 text-lg font-semibold text-ink">{title}</h3>
                  <p className="mt-2 text-[15px] text-muted text-pretty">{body}</p>
                </div>
              </Reveal>
            ))}
          </div>
        </section>

        <section id="start" className="scroll-mt-20 max-w-6xl mx-auto px-5 pb-16 lg:pb-24" aria-labelledby="start-title">
          <Reveal><h2 id="start-title" className={H2}>Start in three steps</h2></Reveal>
          <ol className="mt-10 grid md:grid-cols-3 gap-4">
            {STEPS.map(([title, body], i) => (
              <li key={title} className="rounded-2xl border border-line bg-surface p-6">
                <span className="grid size-8 place-items-center rounded-full bg-ink text-page text-sm font-semibold">{i + 1}</span>
                <h3 className="mt-4 text-lg font-semibold text-ink">{title}</h3>
                <p className="mt-2 text-[15px] text-muted text-pretty">{body}</p>
              </li>
            ))}
          </ol>
        </section>

        <section id="pricing" className="scroll-mt-20 px-3 sm:px-5 pb-16" aria-labelledby="pricing-title">
          <div className="max-w-6xl mx-auto rounded-[32px] bg-[#14145A] px-5 sm:px-10 py-14 lg:py-20 text-white">
            <h2 id="pricing-title" className="font-display text-3xl sm:text-4xl lg:text-5xl font-semibold tracking-tight text-balance leading-[1.1]">Simple pricing for centres</h2>
            <p className="mt-4 text-white/80 text-lg">Every plan has everything. You pay by the number of students.</p>
            <div className="mt-10 grid md:grid-cols-3 gap-4">
              {PLANS.map(plan => (
                <div key={plan.name} className={`rounded-2xl p-6 ${'featured' in plan ? 'bg-white text-ink' : 'bg-white/10'}`}>
                  <h3 className="text-lg font-semibold">{plan.name}</h3>
                  <p className={`text-[15px] ${'featured' in plan ? 'text-muted' : 'text-white/70'}`}>{plan.students}</p>
                  <p className="mt-4 font-display text-5xl font-semibold tracking-tight">{naira(plan.price)}</p>
                  <p className={`text-[13px] ${'featured' in plan ? 'text-muted' : 'text-white/70'}`}>per month</p>
                  <ul className="mt-6 space-y-2.5">
                    {INCLUDED.map(item => (
                      <li key={item} className="flex gap-2.5 text-[15px]"><Check size={16} className="mt-0.5 shrink-0" aria-hidden="true" /> {item}</li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
            <div className="mt-10">
              <Link href={SIGN_UP} className={`${BTN} bg-white text-ink hover:opacity-90`}>Sign up your centre <ArrowRight size={17} aria-hidden="true" /></Link>
            </div>
          </div>
        </section>

        <section id="faq" className="scroll-mt-20 max-w-3xl mx-auto px-5 pb-20" aria-labelledby="faq-title">
          <h2 id="faq-title" className={H2}>Questions</h2>
          <dl className="mt-8 divide-y divide-line border-y border-line">
            {FAQ.map(([q, a]) => (
              <div key={q} className="py-5">
                <dt className="font-semibold text-ink">{q}</dt>
                <dd className="mt-1.5 text-[15px] text-muted text-pretty">{a}</dd>
              </div>
            ))}
          </dl>
        </section>
      </main>

      <footer className="border-t border-line">
        <div className="max-w-6xl mx-auto px-5 py-8 flex flex-wrap items-center justify-between gap-4 text-[13px] text-muted">
          <Logo className="h-6 w-auto" />
          <nav aria-label="Footer" className="flex gap-5">
            <Link href="/" className="hover:text-ink py-3">Clarriva for schools</Link>
            <Link href="/terms" className="hover:text-ink py-3">Terms</Link>
            <Link href="/login" className="hover:text-ink py-3">Sign in</Link>
          </nav>
        </div>
        <p className="max-w-6xl mx-auto px-5 pb-6 text-xs text-muted">© Clarriva</p>
      </footer>
    </div>
  );
}
