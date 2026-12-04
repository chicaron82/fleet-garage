// "From the bay": his own lines for the read-only page (migration 176, docs/ticket-bay-board-replaces-whiteboard.md).
// Aaron, 2026-12-04: *"over in lot lookout i can use it to relay messages to the read-only, like: issues from the bay -
// washbay entrance broken, pressure washure not useable / 1 driver pulled to drop off to regent / gone for the day or when
// it comes "merry christmas""*. The parse rules are pure (tested without a server); the two writes follow.
import type { SupabaseClient } from '@supabase/supabase-js';

/** Mirrors the column's check. One line, like the Pulled away note. */
export const BOARD_LINE_MAX = 80;
/** A board, not a feed: past this the read-only page stops being a glance. */
export const BOARD_LINES_MAX = 3;
export type BoardLasts = 'today' | 'cleared';

export type BoardRequest =
  | { action: 'boardAdd'; body: string; lasts: BoardLasts }
  | { action: 'boardClear'; id: number };
export const BOARD_ACTIONS = ['boardAdd', 'boardClear'] as const;

export class BoardRefusal extends Error {}

/** His line, folded to one: whitespace runs become one space. */
export function tidyBoardLine(v: string): string {
  return v.trim().replace(/\s+/g, ' ');
}

export function parseBoard(b: Record<string, unknown>): BoardRequest | { error: string } {
  if (b.action === 'boardClear') {
    return typeof b.id === 'number' && Number.isInteger(b.id) && b.id > 0 ? { action: 'boardClear', id: b.id } : { error: 'Which line?' };
  }
  if (typeof b.body !== 'string') return { error: 'The line is text.' };
  const body = tidyBoardLine(b.body);
  if (!body) return { error: 'Write the line first.' };
  if (body.length > BOARD_LINE_MAX) return { error: `Keep it to ${BOARD_LINE_MAX} characters.` };
  if (b.lasts !== 'today' && b.lasts !== 'cleared') return { error: 'Today, or until you clear it?' };
  return { action: 'boardAdd', body, lasts: b.lasts };
}

/** The lines showing on `today`: not cleared, and either kept until cleared or written this shift-day. */
export function isOnBoard(row: { lasts: string; shift_day: string; cleared_at: string | null }, today: string): boolean {
  return row.cleared_at === null && (row.lasts === 'cleared' || row.shift_day === today);
}

const COLS = 'id, body, lasts, shift_day, created_at, cleared_at';

export async function boardAdd(db: SupabaseClient, req: Extract<BoardRequest, { action: 'boardAdd' }>, today: string) {
  const { data: open, error: readErr } = await db.from('lot_bay_board').select(COLS).is('cleared_at', null);
  if (readErr) throw readErr;
  const showing = (open ?? []).filter(r => isOnBoard(r as never, today));
  if (showing.length >= BOARD_LINES_MAX) throw new BoardRefusal(`${BOARD_LINES_MAX} lines at most. Clear one first.`);
  const { data: row, error } = await db.from('lot_bay_board').insert({ body: req.body, lasts: req.lasts, shift_day: today }).select(COLS).single();
  if (error) throw error;
  return { row };
}

export async function boardClear(db: SupabaseClient, id: number, nowIso: string) {
  const { data: row, error } = await db.from('lot_bay_board').update({ cleared_at: nowIso }).eq('id', id).is('cleared_at', null)
    .select(COLS).maybeSingle();
  if (error) throw error;
  if (!row) throw new BoardRefusal('That line is already off the board.');
  return { row };
}

/**
 * The day a kept line went up, for the read-only page: "since Tue" within the week, "since Nov 28" past it, and nothing
 * for a Today line or one written today. A day, never a time: the read-only link's standing rule.
 */
export function boardSince(line: { lasts: string; shift_day: string }, today: string): string | null {
  if (line.lasts !== 'cleared' || line.shift_day === today) return null;
  const at = (day: string) => { const [y, m, d] = day.split('-').map(Number); return new Date(y!, m! - 1, d!, 12); };
  const then = at(line.shift_day);
  const days = Math.round((at(today).getTime() - then.getTime()) / 86_400_000);
  return days < 7
    ? `since ${then.toLocaleDateString('en-CA', { weekday: 'short' }).replace('.', '')}`
    : `since ${then.toLocaleDateString('en-CA', { month: 'short', day: 'numeric' }).replace('.', '')}`;
}
