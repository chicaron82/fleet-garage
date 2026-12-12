// The Erin pill's quick taps, phone side: what each one sends, what the note says, and that Undo puts the row back
// (used included) — Aaron, 2026-10-16: *"i didn't quite understand the toast when i tapped quickly from 3 to 6"*.
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import type { LotBay } from '../../src/lib/lotBay';

const sent: Record<string, unknown>[] = [];
let reply: (body: Record<string, unknown>) => Record<string, unknown>;
let failOn: ((body: Record<string, unknown>) => boolean) | null = null;
vi.mock('../../src/hooks/useLotPin', () => ({
  postLot: vi.fn(),
  postLotSignedIn: vi.fn(async (body: Record<string, unknown>) => {
    sent.push(body);
    if (failOn?.(body)) return { ok: false, status: 500, json: {}, error: 'No signal.' };
    return { ok: true, status: 200, json: { bay: reply(body) } };
  }),
}));
const { useBayTapsSignedIn } = await import('../../src/hooks/useBayTaps');

const NOW_ISO = new Date().toISOString();
const bay: LotBay = { cleans: 9, cleansBy: 'AS', cleansAt: NOW_ISO, dirties: 3, dirtiesBy: 'AS', dirtiesAt: NOW_ISO, used: 4, usedOn: '2026-10-16' };
const row = (b: Partial<LotBay>) => ({
  cleans: b.cleans ?? 9, cleans_by: 'AS', cleans_at: NOW_ISO, dirties: b.dirties ?? 3, dirties_by: 'AS', dirties_at: NOW_ISO,
  used: b.used ?? 4, used_on: '2026-10-16',
});

function setup() {
  const notes: { msg: string; undo?: () => void }[] = [];
  const state = { bay, log: [], loaded: true, nowMs: Date.now(), setBay: vi.fn() };
  const { result } = renderHook(() => useBayTapsSignedIn(state, (msg, undo) => notes.push({ msg, undo }), 'AS'));
  return { result, notes, state };
}

beforeEach(() => { sent.length = 0; failOn = null; });

describe('useBayTapsSignedIn — quick taps', () => {
  it('⭐ +1 says the counts and nothing else (no slip lecture): both, since a clean takes a dirty', async () => {
    reply = () => row({ cleans: 10, dirties: 2 });
    const { result, notes } = setup();
    await act(() => result.current.tapCleans(1));
    expect(notes.map(n => n.msg)).toEqual(['10 cleans · 2 dirties']);
  });

  // 2026-10-21 (ticket-erin-clean-plus-takes-a-dirty): the slip fix gives the dirty back only if the +1 took one.
  it('⭐ a slip fix after a +1 that took a dirty sends giveDirty; after one that took none, it does not', async () => {
    reply = b => (b.delta === 1 ? row({ cleans: 10, dirties: 2 }) : row({ cleans: 9, dirties: 3 }));
    const { result } = setup();                                   // starts at 9 / 3
    await act(() => result.current.tapCleans(1));
    await act(() => result.current.tapCleans(-1));
    expect(sent.slice(-2)).toMatchObject([{ action: 'cleans', delta: 1, giveDirty: false }, { action: 'cleans', delta: -1, fix: true, giveDirty: true }]);

    reply = b => (b.delta === 1 ? row({ cleans: 10, dirties: 3 }) : row({ cleans: 9, dirties: 3 }));  // server took none
    await act(() => result.current.tapCleans(1));
    await act(() => result.current.tapCleans(-1));
    expect(sent.slice(-1)).toMatchObject([{ delta: -1, fix: true, giveDirty: false }]);
  });

  it('⭐ drain sends the driver count and offers Undo; Undo restores the row as it was, used included', async () => {
    reply = b => (b.action === 'drain' ? row({ cleans: 6, used: 7 }) : row({}));
    const { result, notes } = setup();
    await act(() => result.current.drain(3));
    expect(sent[0]).toMatchObject({ action: 'drain', n: 3, by: 'AS' });
    expect(notes[0].msg).toBe('Drained 3 · 6 cleans');
    expect(notes[0].undo).toBeTypeOf('function');
    await act(async () => { notes[0].undo!(); await Promise.resolve(); });
    // `left` is what the drain left, so the server can refuse an Undo once anything has moved since (line-check #4).
    expect(sent[1]).toEqual({ action: 'bayUndo', field: 'cleans', to: { cleans: 9, dirties: 3, used: 4, usedOn: '2026-10-16' },
      left: { cleans: 6, dirties: 3 }, by: 'AS' });
  });

  it('a drain bigger than the pile says how many it really took', async () => {
    reply = () => row({ cleans: 0 });
    const { result, notes } = setup();
    await act(() => result.current.drain(12));
    expect(notes[0].msg).toBe('Drained 9 (only 9 on the lot) · 0 cleans');
  });

  it('fill adds the drivers\' dirties, undoable', async () => {
    reply = () => row({ dirties: 6 });
    const { result, notes } = setup();
    await act(() => result.current.fill(3));
    expect(sent[0]).toMatchObject({ action: 'fill', n: 3 });
    expect(notes[0]).toMatchObject({ msg: 'Filled 3 · 6 dirties' });
    expect(notes[0].undo).toBeTypeOf('function');
  });

  it('set cleans is the correction action; zero says what it was', async () => {
    reply = b => row({ cleans: b.count as number });
    const { result, notes } = setup();
    await act(async () => { await result.current.setCount('cleans', 6); });
    await act(async () => { await result.current.setCount('cleans', 0); });
    expect(sent.map(s => s.action)).toEqual(['cleansSet', 'cleansSet']);
    expect(notes.map(n => n.msg)).toEqual(['Set to 6 cleans', 'Cleans zeroed (was 9)']);
  });

  it('dirties ±1 steps and says the count', async () => {
    reply = () => row({ dirties: 4 });
    const { result, notes } = setup();
    await act(() => result.current.stepDirties(1));
    expect(sent[0]).toMatchObject({ action: 'dirtiesStep', delta: 1 });
    expect(notes[0].msg).toBe('4 dirties');
  });

  // docs/bug-washbay-setboth-stale-timestamp-and-rollback.md
  it('⭐ setBoth with { stamp: true } refreshes both timestamps even when morning counts match last night', async () => {
    reply = b => (b.action === 'cleansSet' ? row({ cleans: b.count as number }) : row({ dirties: b.count as number }));
    const { result, notes } = setup();
    await act(async () => { await result.current.setBoth(9, 3, { stamp: true }); });
    expect(sent.map(s => s.action)).toEqual(['cleansSet', 'dirties']);
    expect(notes[0].msg).toBe('Erin set to 9/3');
    expect(notes[0].undo).toBeTypeOf('function');
  });

  it('setBoth without { stamp: true } stays quiet on an identical closing-inventory re-copy', async () => {
    reply = () => row({});
    const { result, notes } = setup();
    await act(async () => { await result.current.setBoth(9, 3); });
    expect(sent).toEqual([]);
    expect(notes).toEqual([]);
  });

  it('⭐ setBoth rolls back to the saved cleans (not stale pre-call state) if the second write fails', async () => {
    reply = b => row({ cleans: b.count as number, dirties: 3 });
    failOn = b => b.action === 'dirties';
    const { result, state, notes } = setup();
    await act(async () => { await result.current.setBoth(7, 5); });
    expect(sent.map(s => s.action)).toEqual(['cleansSet', 'dirties']);
    expect(state.setBay).toHaveBeenLastCalledWith(expect.objectContaining({ cleans: 7, dirties: 3 }));
    expect(notes.map(n => n.msg)).toEqual(['No signal.']);
  });
});
