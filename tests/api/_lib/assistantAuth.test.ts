// Unit tests for shared api/_lib/assistantAuth.ts (docs/ticket-auth-harden-api-gates.md).
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

const getUser = vi.fn();
vi.mock('@supabase/supabase-js', () => ({
  createClient: () => ({ auth: { getUser } }),
}));

const { authenticateAssistant } = await import('../../../api/_lib/assistantAuth');

function makeRes() {
  const out: { status?: number; json?: Record<string, unknown>; headers: Record<string, string> } = { headers: {} };
  const res = {
    setHeader(k: string, v: string) { out.headers[k] = v; },
    status(c: number) { out.status = c; return res; },
    json(b: unknown) { out.json = b as Record<string, unknown>; },
  };
  return { res, out };
}

describe('authenticateAssistant', () => {
  beforeEach(() => {
    vi.stubEnv('ANTHROPIC_API_KEY', 'sk-test');
    vi.stubEnv('VITE_SUPABASE_URL', 'http://db.test');
    vi.stubEnv('VITE_SUPABASE_ANON_KEY', 'anon-test');
    vi.stubEnv('VITE_FG_ASSISTANT_ALLOWED_EMPLOYEE_IDS', '331965');
    getUser.mockReset();
  });
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('rejects non-POST with 405', async () => {
    const { res, out } = makeRes();
    const auth = await authenticateAssistant({ method: 'GET', headers: {} }, res);
    expect(auth.ok).toBe(false);
    expect(out.status).toBe(405);
  });

  it('returns 500 when required server env vars are missing', async () => {
    vi.stubEnv('ANTHROPIC_API_KEY', '');
    const { res, out } = makeRes();
    const auth = await authenticateAssistant({ method: 'POST', headers: { authorization: 'Bearer tok' } }, res);
    expect(auth.ok).toBe(false);
    expect(out.status).toBe(500);
  });

  it('returns 401 when Bearer token is missing or invalid', async () => {
    const { res: r1, out: o1 } = makeRes();
    expect((await authenticateAssistant({ method: 'POST', headers: {} }, r1)).ok).toBe(false);
    expect(o1.status).toBe(401);

    getUser.mockResolvedValue({ data: { user: null }, error: new Error('bad jwt') });
    const { res: r2, out: o2 } = makeRes();
    expect((await authenticateAssistant({ method: 'POST', headers: { authorization: 'Bearer bad' } }, r2)).ok).toBe(false);
    expect(o2.status).toBe(401);
  });

  it('⭐ fails closed with 403 when allowlist is empty or employee is not listed', async () => {
    getUser.mockResolvedValue({
      data: { user: { id: 'u1', email: '331965@fleet-garage.internal' } },
      error: null,
    });
    vi.stubEnv('VITE_FG_ASSISTANT_ALLOWED_EMPLOYEE_IDS', '');
    const { res: r1, out: o1 } = makeRes();
    expect((await authenticateAssistant({ method: 'POST', headers: { authorization: 'Bearer good' } }, r1)).ok).toBe(false);
    expect(o1.status).toBe(403);

    vi.stubEnv('VITE_FG_ASSISTANT_ALLOWED_EMPLOYEE_IDS', '999999');
    const { res: r2, out: o2 } = makeRes();
    expect((await authenticateAssistant({ method: 'POST', headers: { authorization: 'Bearer good' } }, r2)).ok).toBe(false);
    expect(o2.status).toBe(403);
  });

  it('returns ok + userId + employeeId for an allowlisted signed-in user', async () => {
    getUser.mockResolvedValue({
      data: { user: { id: 'u1', email: '331965@fleet-garage.internal' } },
      error: null,
    });
    const { res, out } = makeRes();
    const auth = await authenticateAssistant({ method: 'POST', headers: { authorization: 'Bearer good' } }, res);
    expect(auth.ok).toBe(true);
    if (auth.ok) {
      expect(auth.userId).toBe('u1');
      expect(auth.employeeId).toBe('331965');
      expect(auth.apiKey).toBe('sk-test');
    }
    expect(out.status).toBeUndefined();
  });
});
