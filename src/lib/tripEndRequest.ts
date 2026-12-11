// Back ends the run (docs/ticket-back-and-run-end-are-one-move.md). Aaron, 2026-12-09: *"Tapping back ends my airport
// trip and vice versa"*. The run's end lives in the header pill (usePillEnd: the held Undo, the card when the run still
// needs an answer, the managers' long-run alert), so Lot Lookout's Back doesn't end it itself: it ASKS the pill to, and
// the run ends exactly as a pill tap would. One listener (the pill); no listener = nothing to end.
//
// `onUndo` (docs/ticket-back-undo-restores-pulled-away.md): Back clears Pulled away at the tap, so an Undo on the end it
// started must put Pulled away back. The pill runs it only if the end was held and then taken back.
export interface TripEndRequest { onUndo?: () => void }
type Listener = (req: TripEndRequest) => void;
let listener: Listener | null = null;

/** The pill listens while mounted. Returns the unsubscribe. */
export function onTripEndRequest(fn: Listener): () => void {
  listener = fn;
  return () => { if (listener === fn) listener = null; };
}

/** Ask the pill to end the run in progress, as a tap on it would. True if something was listening. */
export function requestTripEnd(req: TripEndRequest = {}): boolean {
  if (!listener) return false;
  listener(req);
  return true;
}
