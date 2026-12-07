import { describe, it, expect } from 'vitest';
import { themeModeOf, isDarkTheme, THEME_MODES } from '../../src/lib/theme';

// Light · Auto · Dark (docs/ticket-theme-follow-system.md). The trap is back-compat: prefs load as
// `{ ...DEFAULT_PREFS, ...saved }`, so a default for the new key would move every existing account to Auto.
describe('themeModeOf: which theme a saved prefs blob asks for', () => {
  it('⭐ an account saved before Auto existed keeps exactly what it had', () => {
    expect(themeModeOf({ darkMode: true })).toBe('dark');
    expect(themeModeOf({ darkMode: false })).toBe('light');
  });

  it('⭐ a brand-new account (no blob) starts on Auto', () => {
    expect(themeModeOf({})).toBe('system');
  });

  it('a chosen theme wins over the old switch', () => {
    expect(themeModeOf({ theme: 'system', darkMode: true })).toBe('system');
    expect(themeModeOf({ theme: 'light', darkMode: true })).toBe('light');
    expect(themeModeOf({ theme: 'dark', darkMode: false })).toBe('dark');
  });

  it('a garbled theme value falls back to the old switch, never crashes', () => {
    expect(themeModeOf({ theme: 'purple', darkMode: true })).toBe('dark');
    expect(themeModeOf({ theme: 42 })).toBe('system');
  });

  it('the control offers all three, Auto in the middle', () => {
    expect(THEME_MODES).toEqual(['light', 'system', 'dark']);
  });
});

describe('isDarkTheme', () => {
  it('Light and Dark ignore the device', () => {
    expect(isDarkTheme('light', true)).toBe(false);
    expect(isDarkTheme('dark', false)).toBe(true);
  });
  it('⭐ Auto follows the device', () => {
    expect(isDarkTheme('system', true)).toBe(true);
    expect(isDarkTheme('system', false)).toBe(false);
  });
});
