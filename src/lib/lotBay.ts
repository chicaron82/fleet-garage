// Lot Lookout, Erin St: the bay's count, pure. Cleans ready for the airport (tapped +1 / −1) and dirties waiting
// (typed now and then). (Ticket: docs/ticket-erin-st-cleans-ready-count.md; migration 153.)
//
// ⭐ WHY. Aaron, 2026-10-15: *"Something boss lady can see. Without the constant message. "What's the count?/How
// many clean and dirty?""*. The count answers the question so nobody has to text him mid-car.
//
// His rulings, same day:
//   • BOTH numbers are snapshots: *"The count would show that was the snapshot number was accurate at the
//     timestamp"*. So every count is shown with "as of HH:MM", never bare.
//   • Amber at 30 min, both counts: *"Especially with staggered drivers running. If nothing is being sent up for
//     over 30min. Either we have nothing or drivers are all stuck waiting at the airport"*. On cleans the amber is a
//     SIGNAL, not just an old number.
//   • −1 is USED, not "sent up": *"Erin St and the Regent location can poach cleans"*.
//   • The read-only view shows times, never initials: it is about the count, not about who is in the bay.
import { UNDO_MS } from './lotLookout';
import { businessDateOf, shiftDateStr } from './shiftDay';

export const BAY_STALE_MIN = 30;
/** Mirrors DIRTIES_MAX in api/_lib/lotRequest.ts (the server refuses past it; the page says so first). */
export const BAY_DIRTIES_MAX = 300;

export interface LotBay {
  cleans: number;
  cleansBy: string | null;
  cleansAt: string | null;
  /** null = never counted. */
  dirties: number | null;
  dirtiesBy: string | null;
  dirtiesAt: string | null;
  used: number;
  /** The shift-day `used` belongs to (YYYY-MM-DD). */
  usedOn: string | null;
  /** When he went on break (migration 166); null = not on one. Any later tap ends it (src/lib/countKept.ts). */
  breakAt?: string | null;
  /** Which pause breakAt is (migration 171): On break, or Pulled away onto other work. Means nothing without breakAt. */
  breakKind?: BayPauseKind;
  /** His own line on Pulled away (migration 172); null = none. Means nothing without a pulled breakAt. */
  breakNote?: string | null;
}

/**
 * Nothing has moved the count since this shift-day began: the pill still holds last night
 * (docs/ticket-walked-into-sets-the-pill.md). My Day's "what you walked into" may set it only then; on a mid at 11:00
 * the pill already carries the morning's real count, and last night's numbers must not wipe it.
 */
export function countUntouchedToday(bay: Pick<LotBay, 'cleansAt' | 'dirtiesAt'>, now: Date = new Date()): boolean {
  const today = shiftDateStr(0, now);
  return ![bay.cleansAt, bay.dirtiesAt].some(at => !!at && businessDateOf(at) === today);
}

/** Mirrors PAUSE_NOTE_MAX in api/_lib/lotRequest.ts and the column's check (migration 172). */
export const PAUSE_NOTE_MAX = 80;

/** docs/ticket-lot-bay-pulled-away.md. Aaron: *"a generic pause when pulled. Could be driving. Maybe a meeting"*. */
export type BayPauseKind = 'break' | 'pulled';
/** The button and strip words for each pause (BayBreak.tsx). */
export const PAUSE_LABEL: Record<BayPauseKind, string> = { break: 'On break', pulled: 'Pulled away' };

// set / drain / fill / undo: the Erin pill's quick taps (migration 156). held: a bay car out on M/B hold (migration 162).
// sent: a bay car out as ✈ Clean · sent up (migration 169): a dirty off, never onto the cleans.
export type BayTapKind = 'ready' | 'used' | 'fix' | 'dirties' | 'set' | 'drain' | 'fill' | 'undo' | 'held' | 'erin' | 'sent';

export interface LotBayTap {
  id: number;
  kind: BayTapKind;
  value: number;
  prev: number | null;
  by: string | null;
  at: string;
}

export interface BayRow {
  cleans: number; cleans_by: string | null; cleans_at: string | null;
  dirties: number | null; dirties_by: string | null; dirties_at: string | null;
  used: number; used_on: string | null;
  /** Absent from a row read before migration 166's column was selected: treated as no break. */
  break_at?: string | null;
  /** Absent before migration 171: a break. */
  break_kind?: string | null;
  /** Absent before migration 172: no note. */
  break_note?: string | null;
}

export function bayFromRow(r: BayRow): LotBay {
  return {
    cleans: r.cleans, cleansBy: r.cleans_by, cleansAt: r.cleans_at,
    dirties: r.dirties, dirtiesBy: r.dirties_by, dirtiesAt: r.dirties_at,
    used: r.used, usedOn: r.used_on, breakAt: r.break_at ?? null,
    breakKind: r.break_kind === 'pulled' ? 'pulled' : 'break',
    breakNote: r.break_note || null,
  };
}

export function bayTapFromRow(r: { id: number; kind: string; value: number; prev: number | null; tapped_by: string | null; tapped_at: string }): LotBayTap {
  return { id: r.id, kind: r.kind as BayTapKind, value: r.value, prev: r.prev, by: r.tapped_by, at: r.tapped_at };
}

/** Cleans used this shift-day. Yesterday's `used` reads as 0, with no reset job. */
export function usedToday(bay: Pick<LotBay, 'used' | 'usedOn'>, nowMs: number): number {
  return bay.usedOn === businessDateOf(new Date(nowMs)) ? bay.used : 0;
}

/**
 * Erin's count from a closing inventory: Available are the cleans, Dirty the dirties. Body, Mechanical and Foreign
 * are in neither. Aaron, 2026-10-23, after the pill sat at 22/0 from a 20:48 tap while his inventory said 18 A / 6 D:
 * *"just A/D for clean/dirty"*.
 */
export function bayFromInventory(byStatus: { A: number; D: number }): { cleans: number; dirties: number } {
  return { cleans: byStatus.A, dirties: byStatus.D };
}

/** A count goes amber when it is over 30 min old, or was never set. */
export function isBayStale(at: string | null, nowMs: number): boolean {
  if (!at) return true;
  return nowMs - Date.parse(at) > BAY_STALE_MIN * 60_000;
}

const CLOCK = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Winnipeg', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });

/** "10:58", Winnipeg time, 24-hour: the "as of" on every count. */
export function clockOf(iso: string): string {
  return CLOCK.format(new Date(iso));
}

// ⭐ A time with no day reads as last night (Aaron, 2026-11-08: *"someone who looks at it now, would see a time and may
// think its from last night instead of friday night"*; docs/ticket-lot-times-carry-the-day.md).
const DAY_KEY = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Winnipeg', year: 'numeric', month: '2-digit', day: '2-digit' });
const WEEKDAY = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Winnipeg', weekday: 'short' });
const MONTH_DAY = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Winnipeg', month: 'short', day: 'numeric' });
const dayNumber = (ms: number) => { const [y, m, d] = DAY_KEY.format(new Date(ms)).split('-').map(Number); return Date.UTC(y, m - 1, d) / 86_400_000; };

/**
 * A lot stamp that says its day when it isn't today's, Winnipeg days: "21:45" today, "yesterday 21:45",
 * "Fri 21:45" within the week, "Nov 2, 21:45" older. `nowMs` defaults to now.
 */
export function whenOf(iso: string, nowMs: number = Date.now()): string {
  const at = Date.parse(iso);
  const clock = clockOf(iso);
  const days = dayNumber(nowMs) - dayNumber(at);
  if (days <= 0) return clock;
  if (days === 1) return `yesterday ${clock}`;
  if (days < 7) return `${WEEKDAY.format(new Date(at)).replace('.', '')} ${clock}`;
  return `${MONTH_DAY.format(new Date(at)).replace('.', '')}, ${clock}`;
}

/** A −1 within 5 s of this phone's own +1 fixes a slip; it is not a car being used. */
export function isCleansFix(lastPlusAtMs: number | null, nowMs: number): boolean {
  return lastPlusAtMs != null && nowMs - lastPlusAtMs < UNDO_MS;
}

/** One line of the bay page's "Today" list. */
export function bayTapLine(t: Pick<LotBayTap, 'kind' | 'value'>): string {
  switch (t.kind) {
    case 'ready': return `+1 ready · ${t.value} now`;
    case 'used': return `−1 used · ${t.value} now`;
    case 'fix': return `−1 fixed a slip · ${t.value} now`;
    case 'dirties': return `Dirties set to ${t.value}`;
    case 'set': return `Cleans set to ${t.value}`;
    case 'drain': return `Drained with the drivers · ${t.value} now`;
    case 'fill': return `Filled from the drivers · ${t.value} dirties`;
    case 'undo': return `Undone · back to ${t.value}`;
    case 'held': return `Held, off the dirties · ${t.value} dirties`;
    case 'erin': return `Cleaned for Erin St, off the dirties · ${t.value} dirties`;
    case 'sent': return `Cleaned and sent up, off the dirties · ${t.value} dirties`;
  }
}
