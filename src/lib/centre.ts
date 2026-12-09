import { createContext, useContext } from 'react';
import type { NavSection } from '@/components/sidebar';

/**
 * Tutorial centres (JAMB / WAEC) use the school portals with fewer menus and their own words.
 * The server says which kind of account it is (`is_centre` on /auth/me/).
 */

// Screens a centre does not use: report cards, grades and timetables by period, daily attendance, school fees
// and the school-style test pages. A centre's practice, mocks and live classes have their own menus.
const HIDDEN = ['/grades', '/reports', '/timetable', '/attendance', '/fees', '/cbt', '/exams'];

// Menu words a centre uses instead of the school ones.
const WORDS: Record<string, string> = {
  Classes: 'Batches',
  Teachers: 'Tutors',
  Staff: 'Tutors',
  School: 'Centre',
  Teaching: 'Tutoring',
};

const hidden = (href: string) => {
  const path = href.split('?')[0];
  return HIDDEN.some(end => path.endsWith(end));
};

/** The menu for a centre: school-only items taken out, the rest renamed. Empty sections go. */
export function centreNav(nav: NavSection[]): NavSection[] {
  return nav
    .map(s => ({
      section: WORDS[s.section] ?? s.section,
      items: s.items.filter(i => !hidden(i.href)).map(i => ({ ...i, label: WORDS[i.label] ?? i.label })),
    }))
    .filter(s => s.items.length > 0);
}

/** The menu for a school: items made only for centres taken out. */
export function schoolNav(nav: NavSection[]): NavSection[] {
  return nav
    .map(s => ({ ...s, items: s.items.filter(i => !i.centreOnly) }))
    .filter(s => s.items.length > 0);
}

// Plain sentences that say "school", "class" or "teacher": the centre's words for them.
const SWAPS: [RegExp, string][] = [
  [/\bschools\b/g, 'centres'], [/\bSchools\b/g, 'Centres'], [/\bschool\b/g, 'centre'], [/\bSchool\b/g, 'Centre'],
  [/\bclasses\b/g, 'batches'], [/\bClasses\b/g, 'Batches'], [/\bclass\b/g, 'batch'], [/\bClass\b/g, 'Batch'],
  [/\bteachers\b/g, 'tutors'], [/\bTeachers\b/g, 'Tutors'], [/\bteacher\b/g, 'tutor'], [/\bTeacher\b/g, 'Tutor'],
];

/** A sentence in the centre's own words (a school keeps its text). */
export const centreText = (text: string, centre: boolean) =>
  centre ? SWAPS.reduce((out, [from, to]) => out.replace(from, to), text) : text;

/** True inside a tutorial centre's portal. Set by PortalShell from /auth/me/. */
export const CentreContext = createContext(false);
export const useIsCentre = () => useContext(CentreContext);

/** `words('Your school ...')` gives the centre's wording inside a centre, and the same text in a school. */
export function useWords() {
  const centre = useIsCentre();
  return (text: string) => centreText(text, centre);
}
