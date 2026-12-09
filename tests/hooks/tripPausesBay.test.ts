// A run's pause waits for its own clean-take (docs/ticket-run-pause-waits-for-its-clean.md). Aaron, 2026-12-08: *"i had
// to flip to pulled away manually"*. The take stamps the count, and a pause holds only while nothing has happened since
// it began, so a take landing a millisecond after the pause ended it. Both of his runs that morning lost that race.
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { pauseBayForTrip, resumeBayForTrip } from '../../src/hooks/tripPausesBay';

type Post = { ok: boolean; status: number; json: Record<string, unknown> };
const { post } = vi.hoisted(() => ({ post: vi.fn(async (_b: Record<string, unknown>): Promise<Post> => ({ ok: true, status: 200, json: {} })) }));
vi.mock('../../src/hooks/useLotPin', () => ({ postLotSignedIn: (b: Record<string, unknown>) => post(b) }));

const STAMP = '2026-12-08T14:45:03.000Z';
const actions = () => post.mock.calls.map(([b]) => `${String(b.action)}:${String(b.on)}`);
const flush = () => new Promise(r => setTimeout(r, 0));

// A real memory for this file: the global mock forgets everything, and the return reads what the start remembered.
beforeEach(() => {
  const mem = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => mem.get(k) ?? null,
    setItem: (k: string, v: string) => { mem.set(k, v); },
    removeItem: (k: string) => { mem.delete(k); },
  });
  post.mockReset();
  post.mockImplementation(async (b) => ({ ok: true, status: 200, json: b.on ? { bay: { break_at: STAMP } } : {} }));
});

describe('a run pauses the bay after its clean-take', () => {
  it('⭐ the pause is not sent until the take has answered', async () => {
    let answer!: () => void;
    const take = new Promise<void>(r => { answer = r; });
    const paused = pauseBayForTrip('trip-1', 'AS', take);
    await flush();
    expect(post).not.toHaveBeenCalled();   // control: the old code had posted by now, side by side with the take
    answer();
    await paused;
    expect(actions()).toEqual(['bayBreak:true']);
  });

  it('a take that fails still lets the pause go', async () => {
    await pauseBayForTrip('trip-2', 'AS', Promise.reject(new Error('no signal')));
    expect(actions()).toEqual(['bayBreak:true']);
  });

  it('a run that takes no clean pauses at once', async () => {
    await pauseBayForTrip('trip-3', 'AS');
    expect(actions()).toEqual(['bayBreak:true']);
  });

  it('a return that lands while the take is still out waits, then lifts the pause the run set', async () => {
    let answer!: () => void;
    const take = new Promise<void>(r => { answer = r; });
    void pauseBayForTrip('trip-4', 'AS', take);
    const back = resumeBayForTrip('trip-4', 'AS');
    await flush();
    expect(post).not.toHaveBeenCalled();
    answer();
    await back;
    expect(actions()).toEqual(['bayBreak:true', 'bayBreak:false']);
    expect(post.mock.calls[1][0]).toMatchObject({ ifPulledSince: STAMP });
  });
});
