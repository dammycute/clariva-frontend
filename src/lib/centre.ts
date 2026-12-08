import { createContext, useContext } from 'react';
import type { NavSection } from '@/components/sidebar';

/**
 * Tutorial centres (JAMB / WAEC) use the school portals with fewer menus and their own words.
 * The server says which kind of account it is (`is_centre` on /auth/me/).
 */

// Term-based screens a centre does not use: report cards, grades and timetables by period.
const HIDDEN = ['/grades', '/reports', '/timetable'];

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

/** True inside a tutorial centre's portal. Set by PortalShell from /auth/me/. */
export const CentreContext = createContext(false);
export const useIsCentre = () => useContext(CentreContext);
