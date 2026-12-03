import Link from 'next/link';
import { Logo } from '@/components/logo';
import { WHATSAPP_DISPLAY, WHATSAPP_LINK } from '@/lib/pricing';

export const metadata = {
  title: 'Terms of service',
  description: 'The terms that apply when a school, its staff, students and families use Clarriva.',
  alternates: { canonical: '/terms' },
};

const UPDATED = '3 December 2026';

const SECTIONS: { title: string; body: string[] }[] = [
  {
    title: '1. Who these terms are between',
    body: [
      'These terms are between Clarriva ("we", "us") and the school that signs up ("the school"). The person who sets up the school\'s account confirms that they have the authority to accept these terms for the school.',
      'Teachers, other staff, students, parents and guardians use Clarriva through the school\'s account. They must follow the "Using the service properly" section below. Their relationship with the school is governed by the school\'s own rules, not by these terms.',
    ],
  },
  {
    title: '2. What Clarriva is',
    body: [
      'Clarriva is a school management service that runs in the web browser. A school uses it to manage students, staff, classes, attendance, grades and report cards, fees and payments, timetables, announcements and computer-based tests (CBT). Parents, guardians and students use it to see the records that concern them.',
    ],
  },
  {
    title: '3. Accounts and access',
    body: [
      'The school administrator creates the school\'s account and decides who else gets access and what each person may do. The school is responsible for giving access only to the right people and for removing access when someone leaves.',
      'Everyone must keep their password private and must not share it. Tell the school administrator straight away if you think someone else has used your account. The school is responsible for what is done through its accounts, unless the use came from a failure of our own security.',
      'Students can be signed in on one device at a time. This is a security feature and the school can change it in its settings.',
    ],
  },
  {
    title: '4. The school\'s records and personal data',
    body: [
      'The school owns the records it enters. We do not claim ownership of them. We keep each school\'s records separate from every other school\'s.',
      'For personal data under the Nigeria Data Protection Act 2023, the school decides why and how the data of its students, parents and staff is used (it is the "data controller"). We process that data only to provide Clarriva to the school, on the school\'s instructions (we are the "data processor"). We do not sell personal data and we do not show advertising.',
      'The school is responsible for having a lawful basis to enter personal data into Clarriva, including data about children. This includes getting any consent that is needed from parents and guardians, and telling them how their data is used. The school must enter correct information and keep it up to date.',
      'We use trusted companies to run the service, for example for hosting and storage, sending email and text messages, and taking online payments. They may handle personal data only for those purposes. We protect data with access controls by role, encrypted connections and encrypted storage of sensitive details, and we keep audit records of changes. No system is perfectly secure. If we find out that personal data held by us was accessed without permission, we will tell the school without undue delay so it can meet its own duties.',
      'People see only what their role allows. A parent sees their own child\'s records. A student sees their own records. Staff see what their role needs.',
    ],
  },
  {
    title: '5. Messages sent through Clarriva',
    body: [
      'Clarriva can send email and text messages, such as sign-in details, reminders and announcements. Optional kinds of message stay off until the school switches them on. The school is responsible for the content it sends and for sending only to people it may contact. A family member can ask the school to stop messages to them.',
    ],
  },
  {
    title: '6. Fees and payment',
    body: [
      'The price is shown on our website. It is charged per term, in blocks of students, and is paid in naira through our payment provider. A school may pay before the next term starts. Prices shown on the website when you pay apply to that payment. If we change the price, the change applies from the next payment and not to a term already paid for.',
      'A paid term gives the school access until a set number of days after the next term resumes. If the school has not paid by the end of that time, the account becomes read-only. School administrators can still sign in, read their records and pay, but adding or changing records is paused until payment is made. Records are not deleted because of a late payment.',
      'Payments for a term that has started are not refunded, unless we agree otherwise in writing or the law requires a refund. If you were charged by mistake, contact us and we will put it right.',
    ],
  },
  {
    title: '7. Using the service properly',
    body: [
      'Do not try to see another school\'s or another person\'s records. Do not try to break, overload or get around the security of the service. Do not use Clarriva to harass anyone, to cheat in an exam, or to store or share anything unlawful. Do not copy, resell or build a competing service from Clarriva.',
      'We may suspend an account that is used in these ways, or that puts the service or other schools at risk. Where we can, we will tell the school first and explain why.',
    ],
  },
  {
    title: '8. Grades, exams and results',
    body: [
      'Clarriva records and calculates the marks a school\'s teachers enter, using the grading rules the school sets. The school and its teachers are responsible for the marks, the grading rules and the results they release. CBT exams can keep working when the internet drops, but we cannot promise that a student\'s device, browser or connection will work for every exam. Schools should have a plan for a student whose exam is interrupted.',
    ],
  },
  {
    title: '9. Availability and changes',
    body: [
      'We work to keep Clarriva available, but we cannot promise it will never be interrupted or free of errors. We may change or improve the service. If we make a change that matters to schools, we will tell them. If we change these terms in a way that matters, we will tell schools before the change takes effect, and continued use after that date means the school accepts them.',
    ],
  },
  {
    title: '10. Backups, ending the service and your data',
    body: [
      'A school administrator can download a backup of the school\'s records. The school can stop using Clarriva at any time. We may end the service to a school for a serious breach of these terms, or if we stop offering Clarriva, and will give reasonable notice unless the reason is urgent.',
      'When a school\'s account ends, we keep its records for a reasonable time so that the school can export them. After that we delete or anonymise them, unless the law requires us to keep something longer.',
    ],
  },
  {
    title: '11. Our responsibility to you',
    body: [
      'Clarriva is provided "as is". We take reasonable care to provide it, but we are not liable for losses that were not foreseeable, for loss of profit or reputation, or for a problem caused by information the school entered, by a school\'s own devices or internet connection, or by something outside our reasonable control.',
      'Our total responsibility to a school for any claim about the service is limited to the fees the school paid us in the 12 months before the claim. Nothing in these terms limits a responsibility that the law does not allow us to limit.',
    ],
  },
  {
    title: '12. Our rights in the service',
    body: [
      'We own Clarriva, including its software, design and name. The school receives the right to use it for its own school while these terms apply. You may not copy it or reuse its name or logo without our written permission.',
    ],
  },
  {
    title: '13. Law and disputes',
    body: [
      'These terms are governed by the laws of the Federal Republic of Nigeria. If there is a disagreement, please contact us first so that we can try to settle it in good faith. If we cannot, the Nigerian courts have the right to decide it.',
    ],
  },
  {
    title: '14. Questions',
    body: [
      'If you are a parent, student or teacher, ask your school administrator. School administrators and anyone who wants to ask about these terms or about personal data can contact Clarriva support on WhatsApp.',
    ],
  },
];

export default function TermsPage() {
  return (
    <div className="landing min-h-dvh text-ink">
      <header className="border-b border-line bg-page/90">
        <div className="max-w-6xl mx-auto px-5 h-16 flex items-center justify-between">
          <Link href="/" aria-label="Clarriva home"><Logo className="h-7 w-auto" /></Link>
          <Link href="/login" className="inline-flex items-center justify-center h-10 px-4 rounded-full border border-ink/20 bg-surface text-sm font-medium text-ink hover:bg-surface-2">Sign in</Link>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-5 py-12 sm:py-16">
        <h1 className="font-display text-4xl sm:text-5xl font-semibold tracking-tight text-balance leading-[1.1]">Terms of service</h1>
        <p className="mt-3 text-sm text-muted">Last updated {UPDATED}</p>
        <p className="mt-6 text-lg text-muted text-pretty max-w-[56ch]">
          These are the rules for using Clarriva. They are written in plain words. Please read them before you set up a school.
        </p>

        <div className="mt-10 space-y-9">
          {SECTIONS.map(s => (
            <section key={s.title}>
              <h2 className="text-lg font-semibold text-ink mb-2">{s.title}</h2>
              <div className="space-y-3 text-[15px] text-ink/90 leading-relaxed max-w-[68ch]">
                {s.body.map(p => <p key={p}>{p}</p>)}
              </div>
            </section>
          ))}
        </div>

        <p className="mt-8 text-[15px] text-ink">
          Contact support on{' '}
          <a href={WHATSAPP_LINK} target="_blank" rel="noopener noreferrer" className="font-medium underline underline-offset-2">WhatsApp, {WHATSAPP_DISPLAY}</a>.
        </p>

        <p className="text-[13px] text-muted mt-12 pt-6 border-t border-line">
          <Link href="/" className="underline underline-offset-2 hover:text-ink">Home</Link>
          {' · '}
          <Link href="/onboard" className="underline underline-offset-2 hover:text-ink">Set up a school</Link>
          {' · '}
          <Link href="/login" className="underline underline-offset-2 hover:text-ink">Sign in</Link>
        </p>
      </main>
    </div>
  );
}
