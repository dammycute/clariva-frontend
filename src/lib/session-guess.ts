/**
 * The session and term a Nigerian school is in on a given day, as a starting guess for sign-up.
 * September to December is 1st Term, January to April 2nd Term, May to July 3rd Term. August is the break before
 * the next session, so it counts as that session's 1st Term. The same rule is on the server (apps/schools/session.py).
 */
export function guessSessionAndTerm(today: Date = new Date()): { session: string; term: '1st Term' | '2nd Term' | '3rd Term' } {
  const month = today.getMonth() + 1;
  const start = month >= 8 ? today.getFullYear() : today.getFullYear() - 1;
  const term = month >= 8 ? '1st Term' : month <= 4 ? '2nd Term' : '3rd Term';
  return { session: `${start}/${start + 1}`, term };
}

/** The sessions a new school may start in: the one before the guess, the guess, and the next. */
export function sessionChoices(today: Date = new Date()): string[] {
  const start = Number(guessSessionAndTerm(today).session.slice(0, 4));
  return [start - 1, start, start + 1].map(y => `${y}/${y + 1}`);
}

const TERM_NAMES = ['1st Term', '2nd Term', '3rd Term'] as const;

/** Today's session and term moved by `offset` whole terms (negative goes back). Matches apps/schools/session.py. */
export function shiftSession(offset: number, today: Date = new Date()): { session: string; term: typeof TERM_NAMES[number] } {
  const now = guessSessionAndTerm(today);
  const total = Number(now.session.slice(0, 4)) * 3 + TERM_NAMES.indexOf(now.term) + offset;
  const start = Math.floor(total / 3);
  return { session: `${start}/${start + 1}`, term: TERM_NAMES[total - start * 3] };
}
