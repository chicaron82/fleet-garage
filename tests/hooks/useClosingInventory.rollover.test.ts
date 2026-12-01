// ⭐ A tab left open across the 04:00 cutover (docs/ticket-closing-inventory-day-rollover.md). Found Mon 2026-11-30:
// his PC tab had held Thursday night's 7 cars since Thursday, and once the business day changed it saved them as
// MONDAY's sheet, pushed them to the server, and re-dated their archive rows. Aaron: *"I didn't do inventory yet but
// it's showing up."* A reload was always safe (`loadSession` checks the day); only a MOUNTED sheet re-stamped.
//
// Isolated file: it mocks the server sync and the archive so it can see what would be WRITTEN, and freezes Date.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';

const pushes: { day: string; plates: string[] }[] = [];
const archived: { day: string; plates: string[] }[] = [];
vi.mock('../../src/lib/closingInventorySync', () => ({
  loadServerSheet: vi.fn(async () => null),
  saveServerSheet: vi.fn(async (day: string, entries: { plate: string }[]) => { pushes.push({ day, plates: entries.map(e => e.plate) }); }),
  currentUserId: vi.fn(async () => null),
}));
vi.mock('../../src/lib/closingInventoryArchive', () => ({
  archiveSheet: vi.fn(async (entries: { plate: string }[], day: string) => { archived.push({ day, plates: entries.map(e => e.plate) }); return Date.now(); }),
  clearArchivedDay: vi.fn(async () => {}),
}));

import { useClosingInventory } from '../../src/hooks/useClosingInventory';

// Winnipeg is UTC-5 year-round; the cutover is 04:00 local. Thursday 23:40 local = Fri 04:40Z; Monday 21:35 local.
const THU_NIGHT = new Date('2026-11-27T04:40:00Z');   // Thu 2026-11-26 23:40, business day 2026-11-26
const MON_NIGHT = new Date('2026-12-01T02:35:00Z');   // Mon 2026-11-30 21:35, business day 2026-11-30

beforeEach(() => {
  localStorage.clear();
  pushes.length = 0;
  archived.length = 0;
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(THU_NIGHT);
});
afterEach(() => vi.useRealTimers());

describe('useClosingInventory across the 04:00 cutover', () => {
  it('⭐ a sheet still mounted on a new business day starts EMPTY, and Thursday\'s cars are never saved as Monday\'s', async () => {
    const { result, rerender } = renderHook(() => useClosingInventory());
    act(() => { result.current.addByHand('LUR329', 'D'); result.current.addByHand('LUR386', 'M'); });
    expect(result.current.entries.map(e => e.plate)).toEqual(['LUR329', 'LUR386']);

    vi.setSystemTime(MON_NIGHT);
    await act(async () => { rerender(); });

    expect(result.current.entries).toEqual([]);
    expect(result.current.carriedStatus).toBeNull();
    const stored = JSON.parse(localStorage.getItem('fg_closing_inventory') ?? '{}');
    expect(stored.day).toBe('2026-11-30');
    expect(stored.entries ?? []).toEqual([]);
    expect(pushes.filter(p => p.day === '2026-11-30')).toEqual([]);
    expect(archived.filter(a => a.day === '2026-11-30')).toEqual([]);
  });

  it('the same day re-rendering keeps the sheet (control: the reset is about the DAY, not a render)', async () => {
    const { result, rerender } = renderHook(() => useClosingInventory());
    act(() => result.current.addByHand('LUR329', 'D'));
    vi.setSystemTime(new Date(THU_NIGHT.getTime() + 60 * 60 * 1000));   // Fri 00:40 local: still Thursday's business day
    await act(async () => { rerender(); });
    expect(result.current.entries.map(e => e.plate)).toEqual(['LUR329']);
  });
});
