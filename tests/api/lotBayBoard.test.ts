// "From the bay" (migration 176, docs/ticket-bay-board-replaces-whiteboard.md). Aaron, 2026-12-04: *"over in lot lookout i
// can use it to relay messages to the read-only, like: issues from the bay - washbay entrance broken, pressure washure not
// useable / 1 driver pulled to drop off to regent / gone for the day or when it comes "merry christmas""*.
import { describe, it, expect } from 'vitest';
import { parseLotRequest } from '../../api/_lib/lotRequest';
import { boardAdd, boardClear, BoardRefusal, boardSince, isOnBoard, BOARD_LINES_MAX } from '../../api/_lib/lotBayBoard';

describe('the parse: one short line, and how long it lasts', () => {
  it('⭐ his line, folded to one, Today or until cleared', () => {
    expect(parseLotRequest({ action: 'boardAdd', body: '  pressure washer   not usable ', lasts: 'cleared' }))
      .toEqual({ action: 'boardAdd', body: 'pressure washer not usable', lasts: 'cleared' });
    expect(parseLotRequest({ action: 'boardAdd', body: 'Merry Christmas', lasts: 'today' })).toMatchObject({ lasts: 'today' });
  });
  it('refused: empty, too long, no lifespan, not text; a clear needs a line id', () => {
    expect(parseLotRequest({ action: 'boardAdd', body: '   ', lasts: 'today' })).toEqual({ error: 'Write the line first.' });
    expect(parseLotRequest({ action: 'boardAdd', body: 'x'.repeat(81), lasts: 'today' })).toHaveProperty('error');
    expect(parseLotRequest({ action: 'boardAdd', body: 'hi', lasts: 'forever' })).toHaveProperty('error');
    expect(parseLotRequest({ action: 'boardAdd', body: 5, lasts: 'today' })).toHaveProperty('error');
    expect(parseLotRequest({ action: 'boardClear', id: 'x' })).toEqual({ error: 'Which line?' });
    expect(parseLotRequest({ action: 'boardClear', id: 7 })).toEqual({ action: 'boardClear', id: 7 });
  });
});

describe('⭐ what shows: a Today line ends with its day, a kept line until he clears it', () => {
  const today = '2026-12-04';
  it('today, kept, and cleared', () => {
    expect(isOnBoard({ lasts: 'today', shift_day: today, cleared_at: null }, today)).toBe(true);
    expect(isOnBoard({ lasts: 'today', shift_day: '2026-12-03', cleared_at: null }, today)).toBe(false);   // nobody cleared it
    expect(isOnBoard({ lasts: 'cleared', shift_day: '2026-12-01', cleared_at: null }, today)).toBe(true);
    expect(isOnBoard({ lasts: 'cleared', shift_day: today, cleared_at: '2026-12-04T15:00:00Z' }, today)).toBe(false);
  });
});

function fakeDb(open: Record<string, unknown>[], clearHits = true) {
  const inserts: Record<string, unknown>[] = [], updates: Record<string, unknown>[] = [];
  const db = {
    from: () => ({
      select: () => ({ is: async () => ({ data: open, error: null }) }),
      insert: (row: Record<string, unknown>) => { inserts.push(row); return { select: () => ({ single: async () => ({ data: { id: 9, ...row }, error: null }) }) }; },
      update: (patch: Record<string, unknown>) => {
        updates.push(patch);
        const chain = { eq: () => chain, is: () => chain, select: () => chain, maybeSingle: async () => ({ data: clearHits ? { id: 9, ...patch } : null, error: null }) };
        return chain;
      },
    }),
  };
  return { db: db as never, inserts, updates };
}

describe('the writes', () => {
  const today = '2026-12-04';
  it('⭐ adds with the shift-day it was written on', async () => {
    const f = fakeDb([]);
    await boardAdd(f.db, { action: 'boardAdd', body: 'Gone for the day', lasts: 'today' }, today);
    expect(f.inserts[0]).toEqual({ body: 'Gone for the day', lasts: 'today', shift_day: today });
  });
  it(`a full board (${BOARD_LINES_MAX} showing) refuses; yesterday's Today lines don't count against it`, async () => {
    const showing = Array.from({ length: BOARD_LINES_MAX }, () => ({ lasts: 'cleared', shift_day: '2026-12-01', cleared_at: null }));
    await expect(boardAdd(fakeDb(showing).db, { action: 'boardAdd', body: 'x', lasts: 'today' }, today)).rejects.toBeInstanceOf(BoardRefusal);
    const stale = Array.from({ length: BOARD_LINES_MAX }, () => ({ lasts: 'today', shift_day: '2026-12-03', cleared_at: null }));
    const f = fakeDb(stale);
    await boardAdd(f.db, { action: 'boardAdd', body: 'x', lasts: 'today' }, today);
    expect(f.inserts).toHaveLength(1);
  });
  it('clear stamps cleared_at; a line already gone is refused', async () => {
    const f = fakeDb([]);
    await boardClear(f.db, 9, '2026-12-04T15:00:00Z');
    expect(f.updates[0]).toEqual({ cleared_at: '2026-12-04T15:00:00Z' });
    await expect(boardClear(fakeDb([], false).db, 9, 'now')).rejects.toBeInstanceOf(BoardRefusal);
  });
});

describe('boardSince: the day a kept line went up, never a time', () => {
  const today = '2026-12-04';   // a Friday
  it('⭐ within the week: the weekday; older: the date; Today lines and today\'s lines: nothing', () => {
    expect(boardSince({ lasts: 'cleared', shift_day: '2026-12-01' }, today)).toBe('since Tue');
    expect(boardSince({ lasts: 'cleared', shift_day: '2026-11-25' }, today)).toBe('since Nov 25');
    expect(boardSince({ lasts: 'cleared', shift_day: today }, today)).toBeNull();
    expect(boardSince({ lasts: 'today', shift_day: today }, today)).toBeNull();
  });
});
