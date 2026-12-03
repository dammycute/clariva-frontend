export type ThemeChoice = 'light' | 'dark' | 'system';

export const THEME_KEY = 'clariva-theme';

/**
 * Runs in <head> before the page paints, so there is no light flash for dark users.
 * Keep it small and self-contained: it is injected as a string.
 */
export const THEME_INIT_SCRIPT = `(function(){try{var c=localStorage.getItem('${THEME_KEY}')||'light';var d=c==='dark'||(c==='system'&&window.matchMedia('(prefers-color-scheme: dark)').matches);document.documentElement.setAttribute('data-theme',d?'dark':'light');}catch(e){}})();`;

export function readThemeChoice(): ThemeChoice {
  try {
    const v = localStorage.getItem(THEME_KEY);
    return v === 'dark' || v === 'system' ? v : 'light';   // light unless the person chose otherwise
  } catch {
    return 'light';
  }
}

/** Saves the choice and sets data-theme on <html>. */
export function applyTheme(choice: ThemeChoice) {
  try {
    localStorage.setItem(THEME_KEY, choice);
  } catch { /* storage blocked: the choice still applies for this visit */ }
  const dark = choice === 'dark' || (choice === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.setAttribute('data-theme', dark ? 'dark' : 'light');
}
