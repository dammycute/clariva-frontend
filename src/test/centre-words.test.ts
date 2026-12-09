import { describe, expect, it } from 'vitest';
import { centreText } from '@/lib/centre';
import { CENTRE_GUIDE, SETUP_GUIDE, stepStates } from '@/lib/setup-guide';

describe('centre wording', () => {
  it('swaps school words inside a centre and leaves a school alone', () => {
    const text = 'Ask your school admin which teacher takes the class.';
    expect(centreText(text, true)).toBe('Ask your centre admin which tutor takes the batch.');
    expect(centreText(text, false)).toBe(text);
  });

  it('keeps longer words that only contain a school word', () => {
    expect(centreText('classroom and schoolwork', true)).toBe('classroom and schoolwork');
  });
});

describe('centre setup guide', () => {
  it('only uses steps the server already reports, in a centre order', () => {
    const known = new Set(SETUP_GUIDE.map(s => s.id));
    expect(CENTRE_GUIDE.every(s => known.has(s.id))).toBe(true);
    expect(CENTRE_GUIDE.map(s => s.id)).toEqual([6, 3, 8, 9]);
  });

  it('waits for batches before students and for both before sign-in details', () => {
    const states = stepStates(false, new Set([6]), CENTRE_GUIDE);
    expect(states[3].state).toBe('do-first');
    expect(states[8].state).toBe('waiting');
    expect(states[9].waitingFor).toEqual([8]);
  });

  it('never talks about terms, grades or fees', () => {
    const text = CENTRE_GUIDE.map(s => `${s.title} ${s.why} ${s.where}`).join(' ').toLowerCase();
    for (const word of ['term', 'grade', 'fees', 'report card', 'parent']) expect(text).not.toContain(word);
  });
});
