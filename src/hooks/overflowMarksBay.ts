// An overflow send marks the car's Clean on today's list ✈, with where it went (docs/ticket-overflow-send-marks-the-bay-log.md).
// Aaron, 2026-12-04: *"If we sent them to AV Flight/fast Air can we mark them as sent with note in the log where they
// went?"* The server's trip rule decides (api/_lib/lotBayLogChange.ts sentUpByTrip): the plate's newest line today, only
// a Clean not yet marked, and the spot goes in the note only when the note is empty. A car not on today's list is quiet.
//
// Called after the trip itself saved. The send is the thing: it never waits on this, and a mark that can't land just
// doesn't happen. It moves no count (the count is his).
import { postLotSignedIn } from './useLotPin';
import type { OverflowDestination } from '../../api/_lib/overflowProposal';

export function markOverflowOnBay(plate: string, where: OverflowDestination, by: string): void {
  if (!plate.trim()) return;
  void postLotSignedIn({ action: 'bayTripSentUp', plate, where, by }).catch(() => { /* quiet, like the trip's own mark */ });
}
