import { useEffect } from 'react';
import { isDarkTheme, type ThemeMode } from '../lib/theme';

const QUERY = '(prefers-color-scheme: dark)';

/**
 * Puts `.dark` on <html> for the chosen theme (index.css keys every `dark:` style off it). On Auto it also LISTENS, so
 * when the phone flips at sunset or from quick settings, FG flips with it while open, no reload (docs/ticket-theme-
 * follow-system.md). Light and Dark ignore the system entirely.
 */
export function useAppliedTheme(mode: ThemeMode): void {
  useEffect(() => {
    const mq = typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia(QUERY) : null;
    const apply = () => document.documentElement.classList.toggle('dark', isDarkTheme(mode, !!mq?.matches));
    apply();
    if (mode !== 'system' || !mq) return;
    mq.addEventListener('change', apply);
    return () => mq.removeEventListener('change', apply);
  }, [mode]);
}
