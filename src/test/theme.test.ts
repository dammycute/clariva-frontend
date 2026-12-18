import { beforeEach, describe, expect, it } from 'vitest';
import { OLD_THEME_KEY, THEME_INIT_SCRIPT, THEME_KEY, applyTheme, readThemeChoice } from '@/lib/theme';

beforeEach(() => { localStorage.clear(); document.documentElement.removeAttribute('data-theme'); });

describe('light mode is the default', () => {
  it('reads as light when nothing was chosen', () => {
    expect(readThemeChoice()).toBe('light');
  });

  it('the start-up script sets light when nothing was chosen, even on a device that prefers dark', () => {
    window.matchMedia = ((q: string) => ({ matches: q.includes('dark'), media: q, addEventListener() {}, removeEventListener() {} })) as unknown as typeof window.matchMedia;
    new Function(THEME_INIT_SCRIPT)();
    expect(document.documentElement.getAttribute('data-theme')).toBe('light');
  });

  it('keeps what the person chose: dark stays dark, and System is remembered as System', () => {
    applyTheme('dark');
    expect(readThemeChoice()).toBe('dark');
    applyTheme('system');
    expect(localStorage.getItem(THEME_KEY)).toBe('system');
    expect(readThemeChoice()).toBe('system');
  });
});

describe('a choice saved under the old one-r key', () => {
  it('is still used before the page paints', () => {
    localStorage.setItem(OLD_THEME_KEY, 'dark');
    new Function(THEME_INIT_SCRIPT)();
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark');
  });

  it('is read and moved to the new key', () => {
    localStorage.setItem(OLD_THEME_KEY, 'system');
    expect(readThemeChoice()).toBe('system');
    expect(localStorage.getItem(THEME_KEY)).toBe('system');
    expect(localStorage.getItem(OLD_THEME_KEY)).toBeNull();
  });

  it('loses to a newer choice under the new key', () => {
    localStorage.setItem(OLD_THEME_KEY, 'dark');
    applyTheme('light');
    expect(readThemeChoice()).toBe('light');
    expect(localStorage.getItem(OLD_THEME_KEY)).toBeNull();
  });
});
