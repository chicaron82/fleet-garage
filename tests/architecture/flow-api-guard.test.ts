// Every flow test runs behind the /api write guard in tests/flows/_support.ts.
//
// ⚠️ WHY THIS EXISTS — the flows drive the real app against the live backend, and vite.config proxies four /api functions
// to the DEPLOYED backend. When /api/lot joined that list (0b8e42df, 2026-12-05), the Start-trip flow took a real clean
// off Erin St and paused the real bay on every gate run (every push): 15 cleans, 42 → 27, and a "Pulled away" left on
// the read-only link. The 2026-12-06 line-check found it on his Erin pill. Nothing failed; the gate stayed green.
//
// The guard is an auto fixture on the `test` exported from _support.ts. A flow that imports `test` straight from
// '@playwright/test' skips it silently, and still passes. So the import is asserted here rather than remembered.
import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const dir = join(process.cwd(), 'tests/flows');
const flows = readdirSync(dir).filter(f => f.endsWith('.flow.ts'));

describe('flow tests never reach the deployed /api', () => {
  it('there are flows to check', () => {
    expect(flows.length).toBeGreaterThan(0);
  });

  it.each(flows)('⭐ %s takes `test` from ./_support, never from @playwright/test', (f) => {
    const src = readFileSync(join(dir, f), 'utf8');
    expect(src).not.toMatch(/import\s*\{[^}]*\btest\b[^}]*\}\s*from\s*'@playwright\/test'/);
    expect(src).toMatch(/import\s*\{[^}]*\btest\b[^}]*\}\s*from\s*'\.\/_support'/);
  });

  it('the guard cuts every non-GET /api request, and is automatic', () => {
    const src = readFileSync(join(dir, '_support.ts'), 'utf8');
    expect(src).toMatch(/page\.route\('\*\*\/api\/\*\*'/);
    expect(src).toMatch(/route\.abort\(/);
    expect(src).toMatch(/auto:\s*true/);
  });
});
