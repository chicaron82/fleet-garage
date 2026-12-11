// Erin St's count, page side (src/lib/lotBay.ts). Rulings, Aaron 2026-10-15: each count is a snapshot shown with its
// time; amber at 30 min (*"If nothing is being sent up for over 30min. Either we have nothing or drivers are all
// stuck waiting at the airport"*); −1 is "used".
import { describe, it, expect } from 'vitest';
import {
  BAY_STALE_MIN, bayFromInventory, countUntouchedToday, bayFromRow, bayTapLine, clockOf, isBayStale, isCleansFix, usedToday, whenOf,
} from '../../src/lib/lotBay';
import { UNDO_MS } from '../../src/lib/lotLookout';
import { businessDateOf } from '../../src/lib/shiftDay';

const NOW = Date.parse('2026-10-15T16:30:00Z');
const minsAgo = (m: number) => new Date(NOW - m * 60000).toISOString();

describe('isBayStale', () => {
  it('fresh up to 30 min, amber past it', () => {
    expect(BAY_STALE_MIN).toBe(30);
    expect(isBayStale(minsAgo(29), NOW)).toBe(false);
    expect(isBayStale(minsAgo(30), NOW)).toBe(false);
    expect(isBayStale(minsAgo(31), NOW)).toBe(true);
  });
  it('a count never set is amber too', () => {
    expect(isBayStale(null, NOW)).toBe(true);
  });
});

describe('usedToday', () => {
  it('counts only the shift-day it belongs to; yesterday\'s reads as 0 with no reset job', () => {
    expect(usedToday({ used: 9, usedOn: businessDateOf(new Date(NOW)) }, NOW)).toBe(9);
    expect(usedToday({ used: 9, usedOn: '2026-10-14' }, NOW)).toBe(0);
    expect(usedToday({ used: 0, usedOn: null }, NOW)).toBe(0);
  });
});

describe('isCleansFix', () => {
  it('a −1 inside 5 s of this phone\'s own +1 fixes a slip', () => {
    expect(isCleansFix(NOW - (UNDO_MS - 1), NOW)).toBe(true);
  });
  it('after 5 s, or with no +1 before it, a −1 is a clean used', () => {
    expect(isCleansFix(NOW - UNDO_MS, NOW)).toBe(false);
    expect(isCleansFix(null, NOW)).toBe(false);
  });
});

describe('clockOf', () => {
  it('Winnipeg time, 24-hour, whatever the phone\'s zone', () => {
    expect(clockOf('2026-10-15T16:58:00Z')).toBe('11:58'); // CDT, UTC−5
    expect(clockOf('2026-10-16T05:05:00Z')).toBe('00:05'); // midnight reads 00, never 24
    // CST, UTC−6: Dec 2025, the last winter Manitoba fell back (permanent UTC−5 from 2026-10-31, tzdata 2026e).
    expect(clockOf('2025-12-15T16:58:00Z')).toBe('10:58');
  });
});

describe('bayTapLine', () => {
  it('says what each change was', () => {
    expect(bayTapLine({ kind: 'ready', value: 7 })).toBe('+1 ready · 7 now');
    expect(bayTapLine({ kind: 'used', value: 5 })).toBe('−1 used · 5 now');
    expect(bayTapLine({ kind: 'fix', value: 6 })).toBe('−1 fixed a slip · 6 now');
    expect(bayTapLine({ kind: 'dirties', value: 23 })).toBe('Dirties set to 23');
  });

  it('says what each quick tap was (migration 156)', () => {
    expect(bayTapLine({ kind: 'set', value: 6 })).toBe('Cleans set to 6');
    expect(bayTapLine({ kind: 'drain', value: 6 })).toBe('Drained with the drivers · 6 now');
    expect(bayTapLine({ kind: 'fill', value: 6 })).toBe('Filled from the drivers · 6 dirties');
    expect(bayTapLine({ kind: 'undo', value: 9 })).toBe('Undone · back to 9');
  });

  it('a bay car out on hold says the dirties moved, not "ready" (migration 162)', () => {
    expect(bayTapLine({ kind: 'held', value: 22 })).toBe('Held, off the dirties · 22 dirties');
  });
});

describe('bayFromRow', () => {
  it('maps the row', () => {
    expect(bayFromRow({ cleans: 6, cleans_by: 'AS', cleans_at: 'x', dirties: null, dirties_by: null, dirties_at: null, used: 2, used_on: '2026-10-15' }))
      .toEqual({ cleans: 6, cleansBy: 'AS', cleansAt: 'x', dirties: null, dirtiesBy: null, dirtiesAt: null, used: 2, usedOn: '2026-10-15', breakAt: null, breakKind: 'break', breakNote: null });
  });

  it('carries his Pulled away note (migration 172); an empty one is none', () => {
    const row = { cleans: 6, cleans_by: 'AS', cleans_at: 'x', dirties: 1, dirties_by: 'AS', dirties_at: 'x', used: 2, used_on: '2026-10-15', break_at: 'b', break_kind: 'pulled' };
    expect(bayFromRow({ ...row, break_note: 'Driving' }).breakNote).toBe('Driving');
    expect(bayFromRow({ ...row, break_note: '' }).breakNote).toBeNull();
  });

  it('carries a break (migration 166)', () => {
    expect(bayFromRow({ cleans: 6, cleans_by: 'AS', cleans_at: 'x', dirties: 1, dirties_by: 'AS', dirties_at: 'x', used: 2, used_on: '2026-10-15', break_at: 'b' }).breakAt).toBe('b');
  });

  it('⭐ carries its kind (migration 171): pulled, or a break when the row predates the column', () => {
    const row = { cleans: 6, cleans_by: 'AS', cleans_at: 'x', dirties: 1, dirties_by: 'AS', dirties_at: 'x', used: 2, used_on: '2026-10-15', break_at: 'b' };
    expect(bayFromRow({ ...row, break_kind: 'pulled' }).breakKind).toBe('pulled');
    expect(bayFromRow(row).breakKind).toBe('break');
    expect(bayFromRow({ ...row, break_kind: 'nonsense' }).breakKind).toBe('break');
  });
});

describe('bayFromInventory', () => {
  it('cleans are the A rows, dirties the D rows; Body, Mechanical and Foreign count as neither', () => {
    // His 2026-10-23 close: 18 A, 6 D, 4 B. The pill read 22/0 from a 20:48 tap.
    expect(bayFromInventory({ A: 18, D: 6, B: 4, M: 0, F: 0 } as { A: number; D: number })).toEqual({ cleans: 18, dirties: 6 });
    expect(bayFromInventory({ A: 0, D: 0 })).toEqual({ cleans: 0, dirties: 0 });
  });
});

// A time with no day reads as last night (Aaron, 2026-11-08; docs/ticket-lot-times-carry-the-day.md). Mid-afternoon
// times only, so no tz table puts them across midnight; expected clocks come from clockOf, never typed.
describe('whenOf', () => {
  const sunday = Date.parse('2026-11-08T22:00:00Z');   // Sun 8 Nov, afternoon in Winnipeg
  it('⭐ today: just the time (control: nothing changes for a fresh count)', () => {
    const iso = '2026-11-08T20:15:00Z';
    expect(whenOf(iso, sunday)).toBe(clockOf(iso));
  });
  it('yesterday says so', () => {
    const iso = '2026-11-07T20:15:00Z';
    expect(whenOf(iso, sunday)).toBe(`yesterday ${clockOf(iso)}`);
  });
  it("⭐ his case: Friday's stamp seen on Sunday reads Fri, not as if it were last night", () => {
    const iso = '2026-11-06T20:15:00Z';
    expect(whenOf(iso, sunday)).toBe(`Fri ${clockOf(iso)}`);
  });
  it('a week or more: the date', () => {
    const iso = '2026-11-01T20:15:00Z';
    expect(whenOf(iso, sunday)).toBe(`Nov 1, ${clockOf(iso)}`);
  });
});

// docs/ticket-walked-into-sets-the-pill.md: "what you walked into" sets the pill only while it still holds last night.
describe('countUntouchedToday', () => {
  const at = (h: number, m = 0, day = 11) => new Date(2026, 11, day, h, m).toISOString();   // local, any TZ
  const now = new Date(2026, 11, 11, 6, 50);                                                 // his 06:45 open

  it('last night\'s stamps (close at 23:10, a 02:30 straggler) leave it untouched', () => {
    expect(countUntouchedToday({ cleansAt: at(23, 10, 10), dirtiesAt: at(2, 30) }, now)).toBe(true);
  });

  it('⭐ a stamp after the 04:00 cutover means the pill already moved today', () => {
    expect(countUntouchedToday({ cleansAt: at(23, 10, 10), dirtiesAt: at(4, 0) }, now)).toBe(false);
    expect(countUntouchedToday({ cleansAt: at(6, 49), dirtiesAt: at(23, 10, 10) }, now)).toBe(false);
  });

  it('a pill never counted is untouched', () => {
    expect(countUntouchedToday({ cleansAt: null, dirtiesAt: null }, now)).toBe(true);
  });

  it('at 01:00 "today" is still last night\'s shift-day', () => {
    expect(countUntouchedToday({ cleansAt: at(22, 0, 10), dirtiesAt: null }, new Date(2026, 11, 11, 1, 0))).toBe(false);
  });
});
