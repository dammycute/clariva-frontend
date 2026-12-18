export type ThemeChoice = 'light' | 'dark' | 'system';

export const THEME_KEY = 'clarriva-theme';
/** The key was once spelled with one r. A choice saved under it is still read, then moved to THEME_KEY. */
export const OLD_THEME_KEY = 'clariva-theme';

/**
 * Runs in <head> before the page paints, so there is no light flash for dark users.
 * Keep it small and self-contained: it is injected as a string.
 */
export const THEME_INIT_SCRIPT = `(function(){try{var c=localStorage.getItem('${THEME_KEY}')||localStorage.getItem('${OLD_THEME_KEY}')||'light';var d=c==='dark'||(c==='system'&&window.matchMedia('(prefers-color-scheme: dark)').matches);document.documentElement.setAttribute('data-theme',d?'dark':'light');}catch(e){}})();`;

export function readThemeChoice(): ThemeChoice {
  try {
    let v = localStorage.getItem(THEME_KEY);
    if (v === null) {
      v = localStorage.getItem(OLD_THEME_KEY);
      if (v !== null) {                       // move a choice saved under the old key
        localStorage.setItem(THEME_KEY, v);
        localStorage.removeItem(OLD_THEME_KEY);
      }
    }
    return v === 'dark' || v === 'system' ? v : 'light';   // light unless the person chose otherwise
  } catch {
    return 'light';
  }
}

/** Saves the choice and sets data-theme on <html>. */
export function applyTheme(choice: ThemeChoice) {
  try {
    localStorage.setItem(THEME_KEY, choice);
    localStorage.removeItem(OLD_THEME_KEY);
  } catch { /* storage blocked: the choice still applies for this visit */ }
  const dark = choice === 'dark' || (choice === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.setAttribute('data-theme', dark ? 'dark' : 'light');
}
