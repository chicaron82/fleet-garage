// The theme through the REAL PreferencesProvider (docs/ticket-theme-follow-system.md). The trap this pins: prefs load as
// `{ ...DEFAULT_PREFS, ...saved }`, so the provider's defaults decide what an account with no saved theme gets.
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render } from '@testing-library/react';

// Like the real AuthContext: no user on the first render, then the session arrives (that is when prefs load).
let authUser: { id: string } | null = null;
vi.mock('../../src/context/AuthContext', () => ({ useAuth: () => ({ user: authUser }) }));
// No remote row: the provider runs on what localStorage holds, which is what this test controls.
vi.mock('../../src/lib/supabase', () => ({
  supabase: { from: () => ({ select: () => ({ eq: () => ({ maybeSingle: () => Promise.resolve({ data: null }) }) }) }) },
  writeWithRefresh: vi.fn(),
}));

import { PreferencesProvider } from '../../src/context/PreferencesContext';

const original = window.matchMedia;
const store = new Map<string, string>();
beforeEach(() => {
  document.documentElement.classList.remove('dark');
  store.clear();
  vi.spyOn(Storage.prototype, 'getItem').mockImplementation(k => store.get(k) ?? null);
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation((k, v) => { store.set(k, String(v)); });
  // The device is in DARK mode for every case here.
  window.matchMedia = vi.fn().mockImplementation((q: string) => ({
    matches: q === '(prefers-color-scheme: dark)', media: q, onchange: null,
    addEventListener: vi.fn(), removeEventListener: vi.fn(), addListener: vi.fn(), removeListener: vi.fn(),
    dispatchEvent: vi.fn(),
  })) as unknown as typeof window.matchMedia;
});
afterEach(() => { window.matchMedia = original; vi.restoreAllMocks(); });

const isDark = () => document.documentElement.classList.contains('dark');

function signIn(id: string) {
  authUser = null;
  const r = render(<PreferencesProvider><div /></PreferencesProvider>);
  authUser = { id };
  r.rerender(<PreferencesProvider><div /></PreferencesProvider>);
}

describe('PreferencesProvider theme, on a phone in dark mode', () => {
  it('⭐ a brand-new account follows the phone (Auto): dark', () => {
    signIn('u-new');
    expect(isDark()).toBe(true);
  });

  it('⭐ an account that had chosen LIGHT before Auto existed stays light', () => {
    store.set('fg_prefs_u-light', JSON.stringify({ darkMode: false, landingTab: 'last-visited' }));
    signIn('u-light');
    expect(isDark()).toBe(false);
  });

  it('an account that had chosen dark stays dark', () => {
    store.set('fg_prefs_u-dark', JSON.stringify({ darkMode: true }));
    signIn('u-dark');
    expect(isDark()).toBe(true);
  });
});
