// scripts/verify-fg.mjs cuts every non-GET /api request by default, the same cut the flows take from _support.ts.
//
// ⚠️ WHY THIS EXISTS — the helper drives the real app as the VSA mock, through the same dev server whose vite proxy sends
// /api/lot, /api/keytag-read, /api/fg-chat and /api/fg-schedule-parse to the DEPLOYED backend (and FG_URL=https://…
// renders the deployed site outright). The 2026-12-06 line-check (Zee) found the flow tests had taken 15 real cleans off
// Erin St that way (42 → 27). Her guard covered tests/flows; this helper is the other automated browser on that proxy,
// and DiZee had only been safe with it by looking, never tapping. A step like "Start trip" would have done the same.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const src = readFileSync(join(process.cwd(), 'scripts/verify-fg.mjs'), 'utf8');

describe('verify-fg never writes to the deployed /api unless asked', () => {
  it('⭐ cuts every non-GET /api request, opt-in only via API_WRITES=1', () => {
    expect(src).toMatch(/if \(process\.env\.API_WRITES !== '1'\) \{\s*await ctx\.route\('\*\*\/api\/\*\*'/);
    expect(src).toMatch(/method\(\) === 'GET' \? route\.continue\(\) : route\.abort\(/);
  });

  it('⭐ the cut is registered before the first navigation, so no step can run ahead of it', () => {
    const guard = src.indexOf("ctx.route('**/api/**'");
    const firstGoto = src.indexOf('page.goto(');
    expect(guard).toBeGreaterThan(-1);
    expect(firstGoto).toBeGreaterThan(-1);
    expect(guard).toBeLessThan(firstGoto);
  });
});
