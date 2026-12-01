import { describe, expect, it } from 'vitest';
import { passwordProblem } from '@/lib/password';

describe('password rules match the server', () => {
  it.each([['', /Enter/], ['abc1234', /at least 8/], ['1234567890', /only numbers/]])(
    'refuses %j', (value, why) => expect(passwordProblem(value)).toMatch(why));

  it('accepts eight characters with a letter', () => {
    expect(passwordProblem('abcd1234')).toBe('');
  });
});
