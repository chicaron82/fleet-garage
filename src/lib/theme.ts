// Light · Auto · Dark (docs/ticket-theme-follow-system.md).
//
// Aaron, 2026-12-07: "for FG's dark mode, are we able to match it with the system's settings and automatically flip to
// dark mode ?" Until then dark mode was one boolean, `prefs.darkMode`, and it never read the phone's theme.
//
// ⚠️ BACK-COMPAT IS THE WHOLE TRAP. Prefs load as `{ ...DEFAULT_PREFS, ...saved }`, so giving the new `theme` key a
// default would quietly move every existing account to Auto. So `theme` has NO default, and an older blob is read by
// its `darkMode`: true stays Dark, false stays Light. Only a blob with neither (a brand-new account) starts on Auto.

export type ThemeMode = 'light' | 'dark' | 'system';

export const THEME_MODES: readonly ThemeMode[] = ['light', 'system', 'dark'];

/** The theme a prefs blob asks for. `theme` wins; else the old `darkMode` boolean; else Auto. */
export function themeModeOf(prefs: { theme?: unknown; darkMode?: unknown }): ThemeMode {
  if (prefs.theme === 'light' || prefs.theme === 'dark' || prefs.theme === 'system') return prefs.theme;
  if (prefs.darkMode === true) return 'dark';
  if (prefs.darkMode === false) return 'light';
  return 'system';
}

/** Whether to draw dark: forced either way, or the device's own theme on Auto. */
export function isDarkTheme(mode: ThemeMode, systemPrefersDark: boolean): boolean {
  return mode === 'dark' || (mode === 'system' && systemPrefersDark);
}
