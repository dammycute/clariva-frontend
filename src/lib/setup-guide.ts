/**
 * The school admin's setup order, in ONE list. The guide reads it today; the setup checklist
 * (plan session S6) will read the same list, so the two cannot disagree.
 *
 * Only screens that exist today are named. Sections and "who teaches what" have no screen
 * yet (plan S3 to S5), so they are not steps here. Never add a step for a screen that is not built.
 */
export type GuideStep = {
  id: number;
  title: string;
  /** Where to do it, in the words of today's menu. */
  where: string;
  /** What must be done first (step ids). */
  needs: number[];
  why: string;
  who: string;
  /** Works for a school that has not paid (the server's OPEN_BEFORE_PAYMENT list). */
  beforePayment: boolean;
  href: string;
};

export const SETUP_GUIDE: GuideStep[] = [
  { id: 1, title: 'Set the school year and term', where: 'Settings', needs: [], href: '/dashboard/settings',
    why: 'Marks, fees and reports are filed under them.', who: 'School admin', beforePayment: true },
  { id: 2, title: 'Create your classes', where: 'Classes', needs: [1], href: '/dashboard/students?tab=classes',
    why: 'Students and teachers are placed in classes. Do this before you add students.', who: 'School admin', beforePayment: false },
  { id: 3, title: 'Check your subjects', where: 'Grades, then Subjects', needs: [2], href: '/dashboard/grades',
    why: 'Teachers and exams are linked to subjects.', who: 'School admin or principal', beforePayment: false },
  { id: 4, title: 'Check the grading', where: 'Grades, then Grading settings', needs: [], href: '/dashboard/grades',
    why: 'Get it right before any mark is typed.', who: 'School admin or principal', beforePayment: false },
  { id: 5, title: 'Add your staff, including the bursar', where: 'Staff', needs: [2], href: '/dashboard/teachers',
    why: 'Teachers and the bursar need sign-in details.', who: 'School admin', beforePayment: false },
  { id: 6, title: 'Choose the teacher for each subject', where: 'Grades, then Subjects', needs: [3, 5], href: '/dashboard/grades',
    why: 'Without it a teacher cannot enter marks. For now a subject has one teacher for the whole year group.', who: 'School admin or principal', beforePayment: false },
  { id: 7, title: 'Add your students and parents', where: 'Students', needs: [2], href: '/dashboard/students',
    why: 'Needed for attendance, marks and fees. Add one at a time or import a file.', who: 'School admin', beforePayment: false },
  { id: 8, title: 'Hand out sign-in details', where: 'Students and Staff', needs: [5, 7], href: '/dashboard/students',
    why: 'Nobody can sign in without them. Passwords are shown once, so download them when they appear.', who: 'School admin', beforePayment: false },
  { id: 9, title: 'Set up the fees', where: 'Fees', needs: [2, 5], href: '/dashboard/fees',
    why: 'Bills follow the class. Only the bursar changes fees.', who: 'Bursar', beforePayment: false },
  { id: 10, title: 'Start daily work', where: 'Attendance, Grades, Tests & assignments', needs: [6, 7], href: '/dashboard/attendance',
    why: 'Everything is ready.', who: 'Everyone', beforePayment: false },
];

export type StepState = 'done' | 'do-first' | 'next' | 'waiting' | 'after-payment';

/**
 * Where one step stands. `done` is the set of finished step ids (empty until the checklist exists).
 * Before payment only steps the server lets through are open; the others say so.
 */
export function stepStates(unpaid: boolean, done: ReadonlySet<number> = new Set()): Record<number, { state: StepState; waitingFor: number[] }> {
  const out: Record<number, { state: StepState; waitingFor: number[] }> = {};
  let firstOpenSeen = false;
  for (const step of SETUP_GUIDE) {
    if (done.has(step.id)) { out[step.id] = { state: 'done', waitingFor: [] }; continue; }
    if (unpaid && !step.beforePayment) { out[step.id] = { state: 'after-payment', waitingFor: [] }; continue; }
    const waitingFor = step.needs.filter(n => !done.has(n));
    if (waitingFor.length > 0) { out[step.id] = { state: 'waiting', waitingFor }; continue; }
    out[step.id] = { state: firstOpenSeen ? 'next' : 'do-first', waitingFor: [] };
    firstOpenSeen = true;
  }
  return out;
}
