// When is Erin St paused? One rule, for his screen and for the server (docs/ticket-run-pause-reads-the-break-like-the-screen.md).
//
// A pause holds only while nothing has happened since it began, so his tap ends it with nothing to clear, and the stamp
// stays on the row. Aaron, 2026-12-04, on the first real run after the run became a timer: *"I've started a trip. Bur I'm
// not being pulled away"*. Thursday's break was still stamped; the server read any stamp as a pause and the run stood
// aside. So the server now asks the screen's question, with the screen's rule.
import type { SupabaseClient } from '@supabase/supabase-js';

/** The latest of these times, or null if there are none. */
export function latestOf(ats: (string | null | undefined)[]): string | null {
  let best: string | null = null, bestMs = -Infinity;
  for (const at of ats) {
    if (!at) continue;
    const ms = Date.parse(at);
    if (Number.isFinite(ms) && ms > bestMs) { best = at; bestMs = ms; }
  }
  return best;
}

/** He's paused: one was stamped, and nothing has happened since. */
export function isOnBreak(breakAt: string | null | undefined, last: string | null): boolean {
  if (!breakAt) return false;
  return !last || Date.parse(breakAt) >= Date.parse(last);
}

/**
 * The bay's pause as his screen sees it: the stamp on the row, and whether it still holds. The activity is the screen's
 * (lastActivity in src/lib/countKept.ts): the count's own stamps, and every start and exit in the bay log rows it reads,
 * today's shift-day plus any car still in the bay.
 */
export async function readBayPause(db: SupabaseClient, today: string): Promise<{ breakAt: string | null; paused: boolean }> {
  const { data: bay, error } = await db.from('lot_bay').select('break_at, cleans_at, dirties_at').eq('id', 1).single();
  if (error) throw error;
  const { data: rows, error: logErr } = await db.from('lot_bay_log').select('started_at, exited_at')
    .or(`shift_day.eq.${today},exit.is.null`);
  if (logErr) throw logErr;
  const b = bay as { break_at: string | null; cleans_at: string | null; dirties_at: string | null };
  const r = (rows ?? []) as { started_at: string | null; exited_at: string | null }[];
  const last = latestOf([b.cleans_at, b.dirties_at, ...r.flatMap(x => [x.started_at, x.exited_at])]);
  return { breakAt: b.break_at ?? null, paused: isOnBreak(b.break_at, last) };
}
