// api/lot.ts has one door, a signed-in FG session (2026-11-05: the /lot/erin PIN page retired, *"It's unused and just
// keeping the read-only"*; docs/ticket-retire-erin-pin-page.md). The old PIN, right or wrong, opens nothing now.
import { describe, it, expect, vi, beforeEach } from 'vitest';

const getUser = vi.fn(async (token: string) => (token === 'good' ? { data: { user: { id: 'u1' } }, error: null } : { data: { user: null }, error: new Error('bad') }));
const from = vi.fn(() => { throw new Error('the lot tables must not be touched'); });
vi.mock('@supabase/supabase-js', () => ({ createClient: () => ({ auth: { getUser }, from }) }));

const { default: handler } = await import('../../api/lot');

function call(body: unknown, authorization?: string) {
  const out: { status?: number; json?: Record<string, unknown> } = {};
  const res = { status(c: number) { out.status = c; return res; }, json(b: Record<string, unknown>) { out.json = b; } };
  return handler({ method: 'POST', body, headers: authorization ? { authorization } : {} }, res).then(() => out);
}

beforeEach(() => {
  vi.stubEnv('SUPABASE_URL', 'http://db.test');
  vi.stubEnv('SUPABASE_SERVICE_ROLE_KEY', 'service');
  vi.stubEnv('LOT_PIN', '4821');   // still set on Vercel until he deletes it: it must not matter
  from.mockClear();
});

describe('api/lot — the one door', () => {
  it('⭐ the old shared PIN, even the right one, writes nothing without a sign-in', async () => {
    const r = await call({ pin: '4821', action: 'cleans', delta: 1, by: 'LOT' });
    expect(r.status).toBe(401);
    expect(from).not.toHaveBeenCalled();
  });

  it('the PIN page\'s unlock check is gone too', async () => {
    expect((await call({ pin: '4821', action: 'check' })).status).toBe(401);
    expect((await call({ action: 'check' }, 'Bearer good')).status).toBe(400);
  });

  it('a sign-in that ran out says so', async () => {
    const r = await call({ action: 'cleans', delta: 1, by: 'AS' }, 'Bearer stale');
    expect(r.status).toBe(401);
    expect(r.json?.error).toMatch(/sign-in has run out/);
  });

  it('works without LOT_PIN set at all (the env var is unread now)', async () => {
    vi.stubEnv('LOT_PIN', '');
    expect((await call({ action: 'check' }, 'Bearer good')).status).toBe(400);
  });
});

describe('api/lot — On break (migration 166, docs/ticket-lot-bay-on-break.md)', () => {
  function fakeBay() {
    const patches: Record<string, unknown>[] = [], tables: string[] = [];
    from.mockImplementation(((table: string) => {
      tables.push(table);
      return {
        update(patch: Record<string, unknown>) {
          patches.push(patch);
          const chain = { eq: () => chain, select: () => chain, single: async () => ({ data: { id: 1, cleans: 6, ...patch }, error: null }) };
          return chain;
        },
      };
    }) as never);
    return { patches, tables };
  }

  it('⭐ on stamps break_at, back clears it; it moves no count and logs no tap', async () => {
    const f = fakeBay();
    const on = await call({ action: 'bayBreak', on: true, by: 'AS' }, 'Bearer good');
    expect(on.status).toBe(200);
    expect(typeof f.patches[0]!.break_at).toBe('string');
    expect(Object.keys(f.patches[0]!)).toEqual(['break_at', 'break_kind', 'break_note']);
    expect(f.patches[0]!.break_note).toBeNull();   // a break clears the last Pulled away note (migration 172)
    expect(f.patches[0]!.break_kind).toBe('break');   // no kind sent = a break, as before migration 171
    const back = await call({ action: 'bayBreak', on: false, by: 'AS' }, 'Bearer good');
    expect(back.status).toBe(200);
    expect(f.patches[1]).toEqual({ break_at: null, break_note: null });   // Back clears his note
    expect(f.tables).toEqual(['lot_bay', 'lot_bay']);
  });

  it('⭐ Pulled away stamps the same break_at with its kind (migration 171, ticket-lot-bay-pulled-away)', async () => {
    const f = fakeBay();
    expect((await call({ action: 'bayBreak', on: true, kind: 'pulled', by: 'AS' }, 'Bearer good')).status).toBe(200);
    expect(f.patches[0]!.break_kind).toBe('pulled');
    expect(typeof f.patches[0]!.break_at).toBe('string');
    expect(f.patches[0]!.break_note).toBeNull();
  });

  it('⭐ his note rides on Pulled away (migration 172, ticket-lot-bay-pulled-away-note)', async () => {
    const f = fakeBay();
    expect((await call({ action: 'bayBreak', on: true, kind: 'pulled', note: 'Driving to the airport', by: 'AS' }, 'Bearer good')).status).toBe(200);
    expect(f.patches[0]!.break_note).toBe('Driving to the airport');
  });

  it('needs the sign-in like everything else', async () => {
    fakeBay();
    expect((await call({ action: 'bayBreak', on: true, by: 'AS' })).status).toBe(401);
  });
});

// A run pauses the bay and lifts only its own pause (docs/ticket-vsa-run-is-a-timer.md). Aaron, 2026-12-03: *"yes to
// being pulled away and back on return"*. His own Break, or a pause he set by hand, is never lifted by a run's return.
describe('api/lot — a run\'s own pause, guarded', () => {
  // The bay as the server reads it before a run's pause (docs/ticket-run-pause-reads-the-break-like-the-screen.md).
  type Bay = { break_at: string | null; cleans_at: string | null; dirties_at: string | null };
  const CLEAR: Bay = { break_at: null, cleans_at: '2026-12-04T20:05:47.902+00:00', dirties_at: '2026-12-04T20:05:10.292+00:00' };
  const THURSDAYS_BREAK = '2026-12-03T18:53:19.914+00:00';   // the live row's stamp, 2026-12-04 15:06

  function fakeGuarded(holds: boolean, bay: Bay = CLEAR, log: { started_at: string | null; exited_at: string | null }[] = []) {
    const filters: [string, string, unknown][] = [], patches: Record<string, unknown>[] = [], ors: string[] = [];
    from.mockImplementation((() => ({
      select() {
        const read = {
          eq: () => read,
          single: async () => ({ data: bay, error: null }),
          or: async (f: string) => { ors.push(f); return { data: log, error: null }; },
        };
        return read;
      },
      update(patch: Record<string, unknown>) {
        patches.push(patch);
        const chain = {
          eq: (k: string, v: unknown) => { filters.push(['eq', k, v]); return chain; },
          is: (k: string, v: unknown) => { filters.push(['is', k, v]); return chain; },
          gte: (k: string, v: unknown) => { filters.push(['gte', k, v]); return chain; },
          select: () => chain,
          maybeSingle: async () => ({ data: holds ? { id: 1, ...patch } : null, error: null }),
          single: async () => { throw new Error('a guarded pause must not use single()'); },
        };
        return chain;
      },
    })) as never);
    return { filters, patches, ors };
  }
  const startRun = () => call({ action: 'bayBreak', on: true, kind: 'pulled', ifClear: true, by: 'AS' }, 'Bearer good');

  it('a run starting on a bay never paused pauses it, guarded on no stamp', async () => {
    const f = fakeGuarded(true);
    const r = await startRun();
    expect(r.status).toBe(200);
    expect(f.filters).toContainEqual(['is', 'break_at', null]);
    expect(f.patches[0]!.break_kind).toBe('pulled');
    expect(r.json?.skipped).toBe(false);
  });

  it('⭐ a break he tapped out of left its stamp: the run still pauses, guarded on that stamp (12-04 15:06)', async () => {
    const f = fakeGuarded(true, { ...CLEAR, break_at: THURSDAYS_BREAK });
    const r = await startRun();
    expect(r.status).toBe(200);
    expect(r.json?.skipped).toBe(false);
    expect(f.patches[0]!.break_kind).toBe('pulled');
    expect(f.filters).toContainEqual(['eq', 'break_at', THURSDAYS_BREAK]);
    expect(f.filters).not.toContainEqual(['is', 'break_at', null]);
  });

  it('⭐ already paused (his Break, his own Pulled away, nothing since): left alone and nothing written, said as skipped', async () => {
    const f = fakeGuarded(true, { ...CLEAR, break_at: '2026-12-04T20:10:00.000+00:00' });
    const r = await startRun();
    expect(r.status).toBe(200);
    expect(r.json?.skipped).toBe(true);
    expect(f.patches).toEqual([]);
  });

  it('a car leaving the bay after the stamp ends the pause too, the way his screen reads it', async () => {
    const at = '2026-12-04T20:10:00.000+00:00';
    const f = fakeGuarded(true, { ...CLEAR, break_at: at }, [{ started_at: '2026-12-04T20:00:00.000+00:00', exited_at: '2026-12-04T20:15:00.000+00:00' }]);
    const r = await startRun();
    expect(r.json?.skipped).toBe(false);
    expect(f.filters).toContainEqual(['eq', 'break_at', at]);
    expect(f.ors[0]).toMatch(/^shift_day\.eq\.\d{4}-\d{2}-\d{2},exit\.is\.null$/);   // the rows his screen reads
  });

  it('his own Break landing in the same moment wins: the guarded write finds nothing, skipped', async () => {
    fakeGuarded(false, { ...CLEAR, break_at: THURSDAYS_BREAK });
    const r = await startRun();
    expect(r.json?.skipped).toBe(true);
  });

  it('⭐ the run returning lifts only the pause stamped when it left', async () => {
    const f = fakeGuarded(true);
    const at = '2026-12-03T17:45:02.465+00:00';
    const r = await call({ action: 'bayBreak', on: false, ifAt: at, by: 'AS' }, 'Bearer good');
    expect(r.status).toBe(200);
    expect(f.filters).toContainEqual(['eq', 'break_at', at]);
    expect(f.patches[0]).toEqual({ break_at: null, break_note: null });
  });

  it('a different pause by then (he changed it): nothing lifted, skipped', async () => {
    fakeGuarded(false);
    const r = await call({ action: 'bayBreak', on: false, ifAt: '2026-12-03T17:45:02.465+00:00', by: 'AS' }, 'Bearer good');
    expect(r.json?.skipped).toBe(true);
  });

  // docs/ticket-back-and-run-end-are-one-move.md. Aaron, 2026-12-09: *"Ending my trip also marks me as back"*. On 12-09
  // 09:33 his "Running cars" note re-stamped the run's pause a minute after it left, and `ifAt` could no longer lift it.
  describe('the return lifts any Pulled away since the run left (ifPulledSince)', () => {
    const LEFT = '2026-12-09T14:32:27.500+00:00';
    const lift = () => call({ action: 'bayBreak', on: false, ifPulledSince: LEFT, by: 'AS' }, 'Bearer good');

    it('⭐ his note re-stamped it: still lifted, guarded on Pulled away since the run left', async () => {
      const f = fakeGuarded(true);
      const r = await lift();
      expect(r.status).toBe(200);
      expect(r.json?.skipped).toBe(false);
      expect(f.filters).toContainEqual(['eq', 'break_kind', 'pulled']);
      expect(f.filters).toContainEqual(['gte', 'break_at', LEFT]);
      expect(f.filters).not.toContainEqual(['eq', 'break_at', LEFT]);   // control: not the old exact-stamp guard
      expect(f.patches[0]).toEqual({ break_at: null, break_note: null });
    });

    it('a Break, or a pause from before the run: the guard finds nothing, skipped', async () => {
      fakeGuarded(false);
      expect((await lift()).json?.skipped).toBe(true);
    });

    it('only a Back carries it, and only with a real time', async () => {
      fakeGuarded(true);
      expect((await call({ action: 'bayBreak', on: true, kind: 'pulled', ifPulledSince: LEFT, by: 'AS' }, 'Bearer good')).status).toBe(400);
      expect((await call({ action: 'bayBreak', on: false, ifPulledSince: 'soon', by: 'AS' }, 'Bearer good')).status).toBe(400);
    });
  });

  it('the guards only go one way: ifClear on a Back, or ifAt on a pause, is refused', async () => {
    fakeGuarded(true);
    expect((await call({ action: 'bayBreak', on: false, ifClear: true, by: 'AS' }, 'Bearer good')).status).toBe(400);
    expect((await call({ action: 'bayBreak', on: true, ifAt: '2026-12-03T17:45:02Z', by: 'AS' }, 'Bearer good')).status).toBe(400);
    expect((await call({ action: 'bayBreak', on: false, ifAt: 'not a time', by: 'AS' }, 'Bearer good')).status).toBe(400);
  });
});
