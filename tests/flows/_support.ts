// Shared helpers for the flow tests.
import { test as base, type Page } from '@playwright/test';

/**
 * ⚠️⚠️ THE FLOWS' `test` — import it from here, never from '@playwright/test' (tests/architecture/flow-api-guard.test.ts).
 *
 * vite.config proxies /api/lot, /api/keytag-read, /api/fg-chat and /api/fg-schedule-parse to the DEPLOYED backend.
 * Once /api/lot joined them (0b8e42df, 2026-12-05), the Start-trip flow took a REAL clean off Erin St and paused the
 * REAL bay on every gate run, and its Reset raced the start and gave nothing back: 15 cleans, 42 → 27, plus a
 * "Pulled away" on the read-only link, found by the 2026-12-06 line-check. The flows test the seam (scan → route →
 * screen), never the deployed functions, so every POST to /api is cut here, as if there were no signal. The app's own
 * no-signal path answers, and nothing reaches the live count, a paid model, or the bay.
 */
export const test = base.extend<{ apiWriteGuard: void }>({
  apiWriteGuard: [async ({ page }, use) => {
    await page.route('**/api/**', route =>
      route.request().method() === 'GET' ? route.continue() : route.abort('internetdisconnected'));
    await use();
  }, { auto: true }],
});
export { expect } from '@playwright/test';

/**
 * Simulate the scan-router navigating to a screen, by injecting the post-scan `Screen`
 * state through the app's own history channel. App's popstate handler does `setScreen(state)`
 * for any non-appRoot state, so this reproduces "a scan routed here with plate X" for ANY
 * destination — without the camera/vision pipeline (which isn't served in local dev). This is
 * the exact technique that let us reproduce the + Log stale-plate leak headlessly (2026-07-21).
 */
export async function injectScreen(page: Page, state: Record<string, unknown>): Promise<void> {
  await page.evaluate((s) => {
    window.history.pushState(s, '', window.location.pathname);
    window.dispatchEvent(new PopStateEvent('popstate', { state: s }));
  }, state);
}

// The seeded geotab vehicle used as the fixture across flows — a stable on-record car.
export const FIXTURE = {
  plate: 'LZM531',
  unit: '5423124',
  vehicleId: 'geotab-veh-LZM531',
} as const;

let seq = 1000;
/** A fresh scan nonce per call, so a "repeat scan" is a distinct routing event. */
export const nextNonce = () => ++seq;
