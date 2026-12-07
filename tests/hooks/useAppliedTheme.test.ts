import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import { act } from 'react';
import { useAppliedTheme } from '../../src/hooks/useAppliedTheme';

// Auto must follow the device LIVE: when the phone flips at sunset or from quick settings, FG flips with it while open
// (docs/ticket-theme-follow-system.md). A fake system theme we can flip, with real change listeners.
let systemDark = false;
const listeners = new Set<() => void>();
const original = window.matchMedia;

function flipSystem(dark: boolean) {
  systemDark = dark;
  act(() => { listeners.forEach(l => l()); });
}

beforeEach(() => {
  systemDark = false;
  listeners.clear();
  document.documentElement.classList.remove('dark');
  window.matchMedia = vi.fn().mockImplementation((query: string) => ({
    get matches() { return query === '(prefers-color-scheme: dark)' && systemDark; },
    media: query,
    onchange: null,
    addEventListener: (_: string, l: () => void) => listeners.add(l),
    removeEventListener: (_: string, l: () => void) => listeners.delete(l),
    addListener: vi.fn(), removeListener: vi.fn(), dispatchEvent: vi.fn(),
  })) as unknown as typeof window.matchMedia;
});
afterEach(() => { window.matchMedia = original; });

const isDark = () => document.documentElement.classList.contains('dark');

describe('useAppliedTheme', () => {
  it('⭐ Auto starts on the device theme and flips live when the device does', () => {
    systemDark = true;
    renderHook(() => useAppliedTheme('system'));
    expect(isDark()).toBe(true);
    flipSystem(false);
    expect(isDark()).toBe(false);
    flipSystem(true);
    expect(isDark()).toBe(true);
  });

  it('Dark stays dark and Light stays light whatever the device does', () => {
    const { rerender } = renderHook(({ m }) => useAppliedTheme(m), { initialProps: { m: 'dark' as 'dark' | 'light' } });
    flipSystem(false);
    expect(isDark()).toBe(true);
    rerender({ m: 'light' });
    flipSystem(true);
    expect(isDark()).toBe(false);
  });

  it('leaving Auto stops listening (no leaked listener can flip a forced theme later)', () => {
    const { rerender } = renderHook(({ m }) => useAppliedTheme(m),
      { initialProps: { m: 'system' as 'system' | 'light' } });
    expect(listeners.size).toBe(1);
    rerender({ m: 'light' });
    expect(listeners.size).toBe(0);
  });
});
