/**
 * The school admin's setup order, in ONE list. The guide reads it today; the setup checklist
 * (plan session S6) will read the same list, so the two cannot disagree.
 *
 * Every step names a screen that exists. Never add a step for a screen that is not built. The
 * server reads each step's state from the school's real records (`setup_status`).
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
  { id: 1, title: 'Confirm the school year and term', where: 'Settings, then Current Session', needs: [], href: '/dashboard/settings',
    why: 'Marks, fees and reports are filed under them. Save the page to confirm.', who: 'School admin', beforePayment: true },
  { id: 2, title: 'Choose your levels', where: 'Settings, then Levels and sections', needs: [], href: '/dashboard/settings',
    why: 'Tick the sections you teach (nursery, primary, junior and senior secondary). Every list of year groups uses them.', who: 'School admin', beforePayment: false },
  { id: 3, title: 'Create your classes', where: 'Students, then Classes, then Build classes', needs: [2], href: '/dashboard/students?tab=classes',
    why: 'Pick the arms for each level and see how many classes will be made before you save. Do this before you add students.', who: 'School admin', beforePayment: false },
  { id: 4, title: 'Check your subjects', where: 'Grades, then Subjects', needs: [2], href: '/dashboard/grades',
    why: 'Each level starts with standard subjects. Change, add or remove them.', who: 'School admin or principal', beforePayment: false },
  { id: 5, title: 'Check the grading', where: 'Grades, then Settings', needs: [2], href: '/dashboard/grades?tab=settings',
    why: 'Each section can be marked its own way. Get it right before any mark is typed.', who: 'School admin or principal', beforePayment: false },
  { id: 6, title: 'Add your staff, including the bursar', where: 'Staff, then Import from spreadsheet', needs: [], href: '/dashboard/teachers',
    why: 'Teachers and the bursar need sign-in details.', who: 'School admin', beforePayment: false },
  { id: 7, title: 'Choose who teaches what', where: 'Grades, then Who teaches what', needs: [3, 4, 6], href: '/dashboard/grades?tab=teaching',
    why: 'Without it a teacher cannot enter marks. Pick a teacher for a whole level, or for one class.', who: 'School admin or principal', beforePayment: false },
  { id: 8, title: 'Add your students and parents', where: 'Students, then Import from spreadsheet', needs: [3], href: '/dashboard/students',
    why: 'Needed for attendance, marks and fees. Import your own spreadsheet: any column names work.', who: 'School admin', beforePayment: false },
  { id: 9, title: 'Hand out sign-in details', where: 'Students, then Sign-in details', needs: [6, 8], href: '/dashboard/students?tab=signin',
    why: 'Nobody can sign in without them. Passwords are shown once, so download or print them when they appear. Lost? Make new ones.', who: 'School admin', beforePayment: false },
  { id: 10, title: 'Set up the fees', where: 'Fees', needs: [3], href: '/dashboard/fees',
    why: 'Bills follow the class. Only the bursar changes fees.', who: 'Bursar', beforePayment: false },
];

/**
 * A tutorial centre has no terms, grades, levels or fees to set up: only tutors, batches and students.
 * The ids are the server's own (setup_status), so a tick still comes from the centre's real records.
 */
export const CENTRE_GUIDE: GuideStep[] = [
  { id: 6, title: 'Add your tutors', where: 'Tutors, then Import from spreadsheet', needs: [], href: '/dashboard/teachers',
    why: 'Tutors need sign-in details to take live classes and set questions.', who: 'Centre admin', beforePayment: false },
  { id: 3, title: 'Create your batches', where: 'Students, then Batches', needs: [], href: '/dashboard/students?tab=classes',
    why: 'A batch is a group that learns together, like JAMB 2027 Morning or WAEC Crash Course. Create these before you add students.', who: 'Centre admin', beforePayment: false },
  { id: 8, title: 'Add your students', where: 'Students, then Import from spreadsheet', needs: [3], href: '/dashboard/students',
    why: 'Add them one at a time or import your own spreadsheet. Any column names work.', who: 'Centre admin', beforePayment: false },
  { id: 9, title: 'Hand out sign-in details', where: 'Students, then Sign-in details', needs: [6, 8], href: '/dashboard/students?tab=signin',
    why: 'Nobody can sign in without them. Passwords are shown once, so download or print them when they appear. Lost? Make new ones.', who: 'Centre admin', beforePayment: false },
];

export type StepState = 'done' | 'do-first' | 'next' | 'waiting' | 'after-payment';

/**
 * Where one step stands. `done` is the set of finished step ids (empty until the checklist exists).
 * Before payment only steps the server lets through are open; the others say so.
 */
export function stepStates(unpaid: boolean, done: ReadonlySet<number> = new Set(), steps: GuideStep[] = SETUP_GUIDE): Record<number, { state: StepState; waitingFor: number[] }> {
  const out: Record<number, { state: StepState; waitingFor: number[] }> = {};
  let firstOpenSeen = false;
  for (const step of steps) {
    if (done.has(step.id)) { out[step.id] = { state: 'done', waitingFor: [] }; continue; }
    if (unpaid && !step.beforePayment) { out[step.id] = { state: 'after-payment', waitingFor: [] }; continue; }
    const waitingFor = step.needs.filter(n => !done.has(n));
    if (waitingFor.length > 0) { out[step.id] = { state: 'waiting', waitingFor }; continue; }
    out[step.id] = { state: firstOpenSeen ? 'next' : 'do-first', waitingFor: [] };
    firstOpenSeen = true;
  }
  return out;
}
