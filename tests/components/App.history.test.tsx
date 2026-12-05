// Positive-control tests for browser history writes in App.tsx under <StrictMode>
// (docs/bug-misc-history-writes-in-render.md).
//
// Asserts TWO invariants together:
//   1. Render purity — `window.history.pushState` / `replaceState` must NOT fire during render
//      (before React commits). Fails on the pre-fix render-body writes.
//   2. StrictMode idempotency — after commit under <StrictMode> (which double-invokes renders
//      AND mount effects), login seed pushes ONCE and role-guard snapback replaces ONCE.
import { StrictMode, type ReactNode } from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { act, render } from '@testing-library/react';
import type { User } from '../../src/types';

let authValue: { user: User | null; loading: boolean; logout: () => void } = {
  user: null,
  loading: false,
  logout: vi.fn(),
};
let onShellRender: (() => void) | null = null;

vi.mock('../../src/context/AuthContext', () => ({ useAuth: () => authValue }));
vi.mock('../../src/context/PreferencesContext', () => ({
  usePreferences: () => ({ prefs: { landingTab: 'last-visited' as const } }),
}));
vi.mock('../../src/hooks/useOfflineQueueFlush', () => ({ useOfflineQueueFlush: () => {} }));

const pass = ({ children }: { children?: ReactNode }) => <>{children}</>;
vi.mock('../../src/context/EffieContext', () => ({ EffieProvider: pass }));
vi.mock('../../src/context/ScheduleContext', () => ({ ScheduleProvider: pass }));
vi.mock('../../src/context/VehicleHoldContext', () => ({ VehicleHoldProvider: pass }));
vi.mock('../../src/context/WashbayContext', () => ({ WashbayProvider: pass }));
vi.mock('../../src/context/IssueContext', () => ({ IssueProvider: pass }));
vi.mock('../../src/context/LostFoundContext', () => ({ LostFoundProvider: pass }));
vi.mock('../../src/context/PendingWritesContext', () => ({ PendingWritesProvider: pass }));
vi.mock('../../src/context/FleetBalanceContext', () => ({ FleetBalanceProvider: pass }));
vi.mock('../../src/context/ActiveSessionsContext', () => ({ ActiveSessionsProvider: pass }));
vi.mock('../../src/context/ScanRouterContext', () => ({ ScanRouterProvider: pass }));
vi.mock('../../src/components/layout/AppShell', () => ({
  AppShell: ({ activeModule, children }: { activeModule: string; children?: ReactNode }) => {
    onShellRender?.();
    return <div data-testid="shell" data-module={activeModule}>{children}</div>;
  },
}));
vi.mock('../../src/components/assistant/FgAssistantFab', () => ({ FgAssistantFab: () => null }));
vi.mock('../../src/components/shared/LoginScreen', () => ({ LoginScreen: () => <div>Login</div> }));
vi.mock('../../src/components/shared/LogoutConfirm', () => ({ LogoutConfirm: () => null }));
vi.mock('../../src/components/shared/AppErrorBoundary', () => ({ AppErrorBoundary: pass }));
vi.mock('../../src/components/holds/DamageZoneBackfillView', () => ({ DamageZoneBackfillView: () => null }));
vi.mock('../../src/components/my-day/MyDayView', () => ({ MyDayView: () => <div>My Day</div> }));
vi.mock('../../src/components/vehicle/VehicleHistory', () => ({ VehicleHistory: () => <div>Vehicle</div> }));

const { default: App } = await import('../../src/App');

const VSA: User = {
  id: 'u-vsa',
  employeeId: '331965',
  name: 'Aaron',
  role: 'VSA',
  branchId: 'YWG',
};

describe('App browser history writes under <StrictMode>', () => {
  let pushSpy: ReturnType<typeof vi.spyOn>;
  let replaceSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    sessionStorage.clear();
    onShellRender = null;
    authValue = { user: null, loading: false, logout: vi.fn() };
    window.history.replaceState(null, '', '/');
    pushSpy = vi.spyOn(window.history, 'pushState');
    replaceSpy = vi.spyOn(window.history, 'replaceState');
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('⭐ login seed writes history AFTER render (not during render) and exactly ONCE under <StrictMode>', async () => {
    window.history.replaceState(null, '', '/vehicle/v-123');
    replaceSpy.mockClear();
    pushSpy.mockClear();

    const { rerender } = render(<StrictMode><App /></StrictMode>);
    expect(pushSpy).not.toHaveBeenCalled();

    let pushCountDuringRender = -1;
    let replaceCountDuringRender = -1;
    onShellRender = () => {
      if (pushCountDuringRender === -1) {
        pushCountDuringRender = pushSpy.mock.calls.length;
        replaceCountDuringRender = replaceSpy.mock.calls.length;
      }
    };

    authValue = { user: VSA, loading: false, logout: vi.fn() };
    await act(async () => {
      rerender(<StrictMode><App /></StrictMode>);
    });

    // Must NOT mutate browser history mid-render before commit.
    expect(replaceCountDuringRender).toBe(0);
    expect(pushCountDuringRender).toBe(0);

    // After commit (useLayoutEffect), seeded exactly ONCE even under StrictMode.
    expect(replaceSpy).toHaveBeenCalledTimes(1);
    expect(replaceSpy).toHaveBeenCalledWith({ appRoot: true }, '', '/');
    expect(pushSpy).toHaveBeenCalledTimes(1);
    expect(pushSpy).toHaveBeenCalledWith(
      { name: 'vehicle', vehicleId: 'v-123', _depth: 1 },
      '',
      '/vehicle/v-123',
    );
  });

  it('⭐ role-guard snapback replaces history AFTER render and exactly ONCE under <StrictMode>', async () => {
    const { rerender } = render(<StrictMode><App /></StrictMode>);
    authValue = { user: VSA, loading: false, logout: vi.fn() };
    await act(async () => {
      rerender(<StrictMode><App /></StrictMode>);
    });

    replaceSpy.mockClear();
    pushSpy.mockClear();

    let replaceCountDuringRender = -1;
    onShellRender = () => {
      if (replaceCountDuringRender === -1) {
        replaceCountDuringRender = replaceSpy.mock.calls.length;
      }
    };

    // Simulate popping onto a screen VSA cannot access (e.g. stale history entry for /audits).
    await act(async () => {
      window.dispatchEvent(new PopStateEvent('popstate', { state: { name: 'audits', _depth: 2 } }));
    });

    // Must NOT call replaceState during render before commit.
    expect(replaceCountDuringRender).toBe(0);

    // After commit (useLayoutEffect), snapped back with replaceState exactly ONCE.
    expect(pushSpy).not.toHaveBeenCalled();
    expect(replaceSpy).toHaveBeenCalledTimes(1);
    expect(replaceSpy).toHaveBeenCalledWith(
      expect.objectContaining({ name: 'my-day', _depth: 1 }),
      '',
      '/my-day',
    );
  });

  it('re-seeds cleanly after logout and re-login with the same user', async () => {
    const { rerender } = render(<StrictMode><App /></StrictMode>);
    authValue = { user: VSA, loading: false, logout: vi.fn() };
    await act(async () => { rerender(<StrictMode><App /></StrictMode>); });

    authValue = { user: null, loading: false, logout: vi.fn() };
    await act(async () => { rerender(<StrictMode><App /></StrictMode>); });

    replaceSpy.mockClear();
    pushSpy.mockClear();

    authValue = { user: VSA, loading: false, logout: vi.fn() };
    await act(async () => { rerender(<StrictMode><App /></StrictMode>); });

    expect(replaceSpy).toHaveBeenCalledTimes(1);
    expect(pushSpy).toHaveBeenCalledTimes(1);
  });
});
