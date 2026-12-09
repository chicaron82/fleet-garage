// A run pauses the bay, and its return lifts only that pause (docs/ticket-vsa-run-is-a-timer.md). Aaron, 2026-12-03: *"yes to
// being pulled away and back on return"*: the read-only link follows his runs without a second tap.
//
// • Start: Pulled away, but only on a bay with no pause on it (`ifClear`). His Break, or a Pulled away he set by hand with
//   his own note, stays exactly as it is, and this run then has nothing to lift.
// • Return: lifts any Pulled away stamped since the run left (`ifPulledSince`), his note's re-stamp included
//   (2026-12-09, docs/ticket-back-and-run-end-are-one-move.md). A Break he tapped stays.
// • Remembered by trip id across a reload, like useTripTakesClean's clean, because the run itself survives one.
// • The run is the thing: it never waits on this, and a pause that can't be set or lifted just doesn't happen.
import { postLotSignedIn } from './useLotPin';

const KEY = 'fg.tripsThatPausedTheBay';

interface Paused { trip: string; at: string }
const isPaused = (x: unknown): x is Paused => {
  const p = x as Paused | null;
  return !!p && typeof p.trip === 'string' && typeof p.at === 'string';
};
function readPaused(): Paused[] {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(KEY) ?? '[]');
    return Array.isArray(v) ? v.filter(isPaused) : [];
  } catch { return []; }
}
function writePaused(items: Paused[]) {
  try { localStorage.setItem(KEY, JSON.stringify(items.slice(-20))); } catch { /* private mode: the return just won't lift it */ }
}

// ⚠️ A return or Reset that lands before the pause has answered used to find nothing remembered and lift nothing, so
// the bay stayed "Pulled away" on the read-only link with nobody away. The flow tests left one standing on the live bay
// (2026-12-06 line-check). So the lift waits for this run's pause to finish first. Module scope: one per phone.
const pausing = new Map<string, Promise<void>>();

/**
 * The run has started: Pulled away, if nothing else has the bay paused.
 *
 * ⚠️ `after` is the run's own clean-take, and the pause waits for it (docs/ticket-run-pause-waits-for-its-clean.md).
 * The take is a count tap: it stamps `cleans_at`, and a pause holds only while nothing has happened since it began. Sent
 * side by side, whichever landed second won, and on 2026-12-08 both of his runs lost: the run's own clean ended its own
 * pause in the same second. Waiting puts the pause's stamp after the take's. A failed take still lets the pause go.
 */
export function pauseBayForTrip(tripId: string, by: string, after?: Promise<unknown>): Promise<void> {
  const run: Promise<void> = pauseNow(tripId, by, after).finally(() => { if (pausing.get(tripId) === run) pausing.delete(tripId); });
  pausing.set(tripId, run);
  return run;
}

async function pauseNow(tripId: string, by: string, after?: Promise<unknown>): Promise<void> {
  await after?.catch(() => undefined);
  const r = await postLotSignedIn({ action: 'bayBreak', on: true, kind: 'pulled', ifClear: true, by });
  const at = r.ok && r.json.skipped !== true ? (r.json.bay as { break_at?: unknown } | null | undefined)?.break_at : null;
  if (typeof at === 'string') writePaused([...readPaused().filter(p => p.trip !== tripId), { trip: tripId, at }]);
}

/** The run is over (back, ended where it is, or thrown away): lift the pause it set, if it is still that pause. */
export async function resumeBayForTrip(tripId: string, by: string): Promise<void> {
  await pausing.get(tripId)?.catch(() => undefined);
  const all = readPaused();
  const mine = all.find(p => p.trip === tripId);
  if (!mine) return;
  writePaused(all.filter(p => p.trip !== tripId));
  // Any Pulled away since the run's own pause, his note's re-stamp included (docs/ticket-back-and-run-end-are-one-move.md,
  // his *"Ending my trip also marks me as back"*). A Break he tapped stays: the server lifts only kind 'pulled'.
  await postLotSignedIn({ action: 'bayBreak', on: false, ifPulledSince: mine.at, by });
}
