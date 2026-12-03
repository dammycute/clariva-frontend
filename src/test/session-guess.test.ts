import { describe, it, expect } from 'vitest';
import { guessSessionAndTerm, sessionChoices } from '@/lib/session-guess';

describe('the session a new school starts in', () => {
  it('follows the Nigerian school year', () => {
    expect(guessSessionAndTerm(new Date(2026, 8, 10))).toEqual({ session: '2026/2027', term: '1st Term' });
    expect(guessSessionAndTerm(new Date(2026, 11, 3))).toEqual({ session: '2026/2027', term: '1st Term' });
    expect(guessSessionAndTerm(new Date(2027, 0, 12))).toEqual({ session: '2026/2027', term: '2nd Term' });
    expect(guessSessionAndTerm(new Date(2027, 4, 5))).toEqual({ session: '2026/2027', term: '3rd Term' });
    expect(guessSessionAndTerm(new Date(2027, 7, 15))).toEqual({ session: '2027/2028', term: '1st Term' });
  });

  it('offers last, this and next session, each two following years', () => {
    expect(sessionChoices(new Date(2026, 11, 3))).toEqual(['2025/2026', '2026/2027', '2027/2028']);
  });
});
