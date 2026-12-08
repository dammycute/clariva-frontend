import { describe, expect, it } from 'vitest';
import { evaluate } from '@/components/cbt/calculator';

describe('exam calculator', () => {
  it('follows the order of operations and brackets', () => {
    expect(evaluate('2+3×4')).toBe(14);
    expect(evaluate('(2+3)×4')).toBe(20);
    expect(evaluate('10÷4−1')).toBe(1.5);
  });

  it('handles square, square root, percent and minus signs', () => {
    expect(evaluate('3²+√16')).toBe(13);
    expect(evaluate('50%×8')).toBe(4);
    expect(evaluate('-2×-3')).toBe(6);
  });

  it('keeps decimals tidy', () => {
    expect(evaluate('0.1+0.2')).toBe(0.3);
  });

  it('refuses a broken sum instead of guessing', () => {
    expect(() => evaluate('2+')).toThrow();
    expect(() => evaluate('(2+3')).toThrow();
    expect(() => evaluate('1÷0')).toThrow();
    expect(() => evaluate('alert(1)')).toThrow();
  });
});
