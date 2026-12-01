// The closing-inventory SESSION — the state a write-up accumulates while he works down a pile of
// keys. All the rules live in `lib/closingInventory`; this only remembers what has been scanned and
// what the next scan should inherit.
//
// ⭐⭐ THE TWO CARRIES ARE THE WHOLE POINT, and they are not the same thing:
//   • STATUS carries because the keys are sorted into piles — a run of one status is the normal
//     shape of the work, and two people split clean from dirty.
//   • ROW carries only for an AVAILABLE car, because a row is a PLACE. On his Sept 1 sheet he writes
//     `R-5` once and brackets it down the rows beneath.
//
// ⚠️ And the row he is carrying is NOT where the available cars are. He caught exactly that on his
// phone — *"I have available cars in 3 different rows but only shows the last row I used."* The
// carry is what the next car inherits; `rowTally` is where they actually are. Both are exposed, and
// they are never conflated.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { businessDateOf } from '../lib/shiftDay';
import { loadSession, saveSession, clearSession } from '../lib/closingInventoryStore';
import {
  entryFromScan, entryFromTag, handEntry, rowTally, summarise,
  mergeEntries, sameEntries, visibleEntries, linkUnlinked,
  type ActiveHold, type InventoryEntry, type InventoryStatus, type TagIdentity,
} from '../lib/closingInventory';
import { loadServerSheet, saveServerSheet } from '../lib/closingInventorySync';
import { archiveSheet, clearArchivedDay } from '../lib/closingInventoryArchive';
import type { Vehicle } from '../types';

export interface ClosingInventoryState {
  entries: InventoryEntry[];
  /** What the NEXT scan inherits. Null before he has chosen anything. */
  carriedStatus: InventoryStatus | null;
  carriedRow: string;
  /** Where the available cars actually ARE, per row, against capacity. */
  tally: ReturnType<typeof rowTally>;
  counts: ReturnType<typeof summarise>;
  /** Available cars already placed, by row — feeds the row SUGGESTION so a full row rolls on. */
  filled: Record<string, number>;
  addScan: (v: Vehicle, holds: readonly ActiveHold[]) => ReturnType<typeof entryFromScan>;
  /** The same for a car FG has never seen — built from the TAG, no fleet record needed. */
  addTag: (tag: TagIdentity) => ReturnType<typeof entryFromTag>;
  commit: (entry: InventoryEntry) => void;
  addByHand: (plate: string, status: InventoryStatus) => void;
  updateAt: (index: number, patch: Partial<InventoryEntry>) => void;
  removeAt: (index: number) => void;
  /** ⭐ Take the last row back off — a MIS-ENTRY, which is a different thing from removeAt's
   *  "a driver took that car". Same effect on the sheet, different reason. */
  undoLast: () => void;
  setCarriedRow: (row: string) => void;
  clear: () => void;
}

/** `fleet` is optional so every existing test and caller keeps working; without it the hook simply
 *  never heals, which is the behaviour it had before. */
export function useClosingInventory(fleet: readonly Vehicle[] = []): ClosingInventoryState {
  /**
   * ⚠️⚠️ THE SHEET IS PERSISTED, AND THE REASON IS A BUG THAT ALREADY HAPPENED ONE SECTION DOWN.
   * The airport flip kept its session in `sessionStorage`, which dies with the PROCESS rather than
   * the shift — Android reclaimed the backgrounded PWA and Aaron's card showed 2 flips where he had
   * recorded about 7 (2026-07-19). This surface was carrying the same risk in a worse place: plain
   * `useState`, nothing persisted, on a write-up that runs to 57 cars.
   *
   * ⭐ Lazy init, so the sheet is on screen in the first paint rather than flashing empty and
   * filling in — a restored sheet that appears late reads as a lost one.
   */
  const today = businessDateOf(new Date());
  const [restored] = useState(() => loadSession(today));
  /** ⚠️ `all` CARRIES TOMBSTONES; nothing outside this hook ever sees one. A removed row has to stay
   *  in the payload or the other device's stale copy resurrects it on the next merge. */
  const [all, setEntries] = useState<InventoryEntry[]>(restored.entries);
  const entries = useMemo(() => visibleEntries(all), [all]);
  const [carriedStatus, setCarriedStatus] = useState<InventoryStatus | null>(restored.carriedStatus);
  const [carriedRow, setCarriedRow] = useState(restored.carriedRow);

  /**
   * ⚠️⚠️ THE SHEET BELONGS TO A DAY, AND A MOUNTED SHEET CAN OUTLIVE IT (2026-11-30,
   * docs/ticket-closing-inventory-day-rollover.md). `today` is read every render, but the state above was only ever set
   * at mount, so a tab left on this screen since Thursday night re-rendered on Monday holding Thursday's cars, and every
   * save effect below wrote them as MONDAY's sheet: localStorage, the server row, and the archive (re-dating its rows).
   * His PC did exactly that. A reload was always safe; this closes the mounted path.
   *
   * ⭐ The reset happens DURING render, the React pattern for state derived from a changed input: React re-runs the
   * render before committing, so no effect ever sees the new `today` paired with yesterday's entries. Yesterday's
   * sheet was already saved under yesterday as it was made, so nothing is lost by dropping it here.
   */
  const [sheetDay, setSheetDay] = useState(today);
  if (sheetDay !== today) {
    setSheetDay(today);
    setEntries([]);
    setCarriedStatus(null);
    setCarriedRow('');
  }

  // ⚠️ Writes on every change rather than on an unmount or a beforeunload: the failure this exists
  // for is the app being KILLED, which runs no cleanup. A save that only happens on a tidy exit
  // protects the case that was never in danger.
  useEffect(() => {
    saveSession(today, { entries: all, carriedStatus, carriedRow });
  }, [today, all, carriedStatus, carriedRow]);

  /**
   * ⭐⭐ PUSH TO THE SERVER on every change, alongside the local write — never instead of it.
   * localStorage stays the fast path and the offline cache, so a dead network costs him nothing.
   *
   * ⚠️ Skips the very first render when the sheet is empty, so a freshly-opened device cannot
   * announce an empty sheet before it has had a chance to hydrate. That is the destructive
   * direction, and it is the one worth a guard.
   */
  useEffect(() => {
    if (all.length === 0) return;
    void saveServerSheet(today, all, Date.now());
  }, [today, all]);

  /**
   * ⭐⭐ KEEP THE CLOSE (migration 146). The sheet itself is a working surface that expires at the
   * shift-day cutover and is upserted over by the next night — three closes entered the weekend of
   * 2026-09-11/12/13 were lost exactly that way. This writes the same rows to a table that keeps
   * them, so a census he already performs stops evaporating. Aaron: *"data is still data why not add
   * it in when its available."*
   *
   * ⚠️ It rides the SAME cadence as the server push rather than a "finish" button. Nothing may
   * depend on him remembering to close the sheet out — that is precisely how the weekend was lost.
   *
   * ⭐ Cheap by construction: `planArchive` writes only rows newer than the high-water mark, using
   * the `at` stamp the per-row merge already maintains. A 57-car sheet pushes 57 rows once, then one
   * row per edit.
   *
   * ⚠️ The mark only ever ADVANCES. Two changes in flight at once would otherwise let the slower
   * one wind it backwards and replay rows — harmless (every write is an upsert by id) but pointless.
   */
  const archivedThrough = useRef(0);
  // A new business day archives from scratch (the high-water mark was yesterday's). Declared first, so it runs first.
  useEffect(() => { archivedThrough.current = 0; }, [today]);
  useEffect(() => {
    if (all.length === 0) return;
    void archiveSheet(all, today, archivedThrough.current).then(mark => {
      archivedThrough.current = Math.max(archivedThrough.current, mark);
    });
  }, [today, all]);

  /**
   * Pull on mount AND on refocus. The refocus pull is the half that actually closes the window: he
   * scans on the phone at the yard, opens FG on the PC at home, and comes back to the phone — which
   * was never killed, so without this it would still be holding (and about to push) a sheet that
   * predates the PC. Safe to re-run because `mergeEntries` is idempotent and commutative.
   */
  useEffect(() => {
    let cancelled = false;
    const pull = async () => {
      const server = await loadServerSheet();
      if (cancelled || !server || server.day !== today) return;  // no row / offline / stale day → keep local
      setEntries(prev => {
        const merged = mergeEntries(prev, server.entries);
        return sameEntries(merged, prev) ? prev : merged;        // nothing new → don't re-render or re-push
      });
    };
    void pull();
    const onVisible = () => { if (document.visibilityState === 'visible') void pull(); };
    document.addEventListener('visibilitychange', onVisible);
    return () => { cancelled = true; document.removeEventListener('visibilitychange', onVisible); };
  }, [today]);

  /**
   * ⭐ Adopt hand-typed rows once FG knows the car — see `linkUnlinked` for the workflow this
   * closes. Runs on every fleet change rather than once on mount, because the car is very often
   * registered SECONDS AFTER the row is typed: the sheet is open, he scans the tag, the roster
   * updates, and this is what notices. Skips itself when nothing is orphaned.
   *
   * ⚠️ THE SUPPRESSION IS DELIBERATE AND IT CONVERGES (2026-09-13). `set-state-in-effect` is
   * already suppressed at 18 sites here — the load-then-setState shape is routine in FG — so this
   * is the established pattern rather than a novel exception. What matters is that the loop the
   * rule fears cannot form:
   * `linkUnlinked` returns the SAME ARRAY REFERENCE unless a row was actually adopted, and an
   * adopted row has a `vehicleId`, so the next call is a no-op. One extra render, once, the moment
   * a car FG did not have becomes one it does.
   *
   * ⚠️ And a derived `useMemo` — the obvious way to dodge the rule — is WRONG here, not merely
   * different. The heal has to be written back: the stored sheet is what syncs and what survives
   * the night. Deriving it would show him a linked row while persisting an orphaned one, which is
   * the same lie in nicer clothes, and would re-stamp `at` on every roster change forever because
   * the underlying row never heals. State is the correct home precisely because this must stick.
   */
  useEffect(() => {
    if (fleet.length === 0) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- converges in one pass; see above
    setEntries(prev => {
      const healed = linkUnlinked(prev, fleet);
      return healed === prev ? prev : healed;
    });
  }, [fleet]);

  /** Available cars per row, for the row suggestion's roll-to-next-row behaviour. */
  const filled = useMemo(() => {
    const out: Record<string, number> = {};
    for (const e of entries) {
      if (e.status !== 'A' || !e.row) continue;
      out[e.row] = (out[e.row] ?? 0) + 1;
    }
    return out;
  }, [entries]);

  const tally = useMemo(() => rowTally(entries), [entries]);
  const counts = useMemo(() => summarise(entries), [entries]);

  /**
   * Build the row a scan produces — WITHOUT committing it. He still has to look at it.
   *
   * ⚠️ Deliberately not a setState: a scan that turns out to be a sale car gets skipped, and a
   * status FG could not derive needs his tap before there is anything to add.
   */
  const addScan = useCallback(
    (v: Vehicle, holds: readonly ActiveHold[]) =>
      entryFromScan(v, holds, { status: carriedStatus, row: carriedRow, filled }),
    [carriedStatus, carriedRow, filled],
  );

  /**
   * ⭐⭐ The same, for a car FG has never seen — built from the TAG rather than a fleet record.
   *
   * Aaron: *"a plate that FG hasn't seen, why wouldn't FG just record the tag anyway."* The scanner
   * reads owning area, unit, licence and class off the tag; none of that needs a `vehicles` row to
   * land on the sheet, and telling him to write it on paper threw all four away.
   */
  const addTag = useCallback(
    (tag: TagIdentity) => entryFromTag(tag, { status: carriedStatus, row: carriedRow, filled }),
    [carriedStatus, carriedRow, filled],
  );

  /** Accept a row onto the sheet, and let it set the carries for whatever comes next. */
  const commit = useCallback((entry: InventoryEntry) => {
    setEntries(prev => [...prev, entry]);
    setCarriedStatus(entry.status);
    // ⚠️ Only an AVAILABLE car updates the row carry. A dirty car's note is a reason, not a place,
    // so letting it clear the carried row would make him re-pick R-5 mid-pile.
    if (entry.status === 'A' && entry.row) setCarriedRow(entry.row);
  }, []);

  /** ⭐ The paper never refuses a car — a plate he can read goes on the sheet with no vehicle. */
  const addByHand = useCallback((plate: string, status: InventoryStatus) => {
    const e = handEntry(plate, status);
    setEntries(prev => [...prev, e]);
    setCarriedStatus(status);
  }, []);

  /**
   * ⚠️⚠️ THE INDEX IS A VISIBLE-LIST POSITION, AND `all` IS NOT THE VISIBLE LIST.
   *
   * The sheet hands back the index of the row he tapped, counted over the rows he can SEE. Once
   * tombstones exist those positions drift from `all`, so acting on `all[index]` would edit or
   * delete a different car than the one under his thumb — silently. Resolve to the row's `id`
   * first, always. (Same failure the grouped table had to avoid an hour earlier, one layer down.)
   */
  const atVisible = (prev: InventoryEntry[], index: number): string | undefined =>
    visibleEntries(prev)[index]?.id;

  const updateAt = useCallback((index: number, patch: Partial<InventoryEntry>) => {
    setEntries(prev => {
      const id = atVisible(prev, index);
      if (!id) return prev;
      // `at` last, so a patch can never carry a stale stamp and lose its own edit in a merge.
      return prev.map(e => (e.id === id ? { ...e, ...patch, at: Date.now() } : e));
    });
  }, []);

  /**
   * ⚠️ A TOMBSTONE, not a splice. Dropping the row outright would let the other device's stale copy
   * resurrect it on the next merge — a car a driver has taken reappearing on the sheet is worse than
   * a car missing from it, because he has no reason to look for it again.
   */
  const removeAt = useCallback((index: number) => {
    setEntries(prev => {
      const id = atVisible(prev, index);
      if (!id) return prev;
      return prev.map(e => (e.id === id ? { ...e, deleted: true, at: Date.now() } : e));
    });
  }, []);

  /**
   * ⭐⭐ UNDO-LAST AND REMOVE-AT ARE NOT THE SAME OPERATION, and the mock had only the first.
   * Undo is *"I entered that wrong"*; remove is *"sometimes drivers need a vehicle that i've already
   * written up"* — the world changed. Both shrink the sheet; only one is a correction.
   *
   * ⚠️ The CARRIES are deliberately left alone. He is mid-pile either way, and resetting the status
   * he is carrying because he fixed a typo would make him re-pick it for the next car.
   */
  const undoLast = useCallback(() => {
    setEntries(prev => {
      const vis = visibleEntries(prev);
      const id = vis[vis.length - 1]?.id;
      if (!id) return prev;
      return prev.map(e => (e.id === id ? { ...e, deleted: true, at: Date.now() } : e));
    });
  }, []);

  const clear = useCallback(() => {
    setEntries([]);
    setCarriedStatus(null);
    setCarriedRow('');
    // ⚠️ Clear the STORE too, not just the state — otherwise "Clear the sheet" would be undone by
    // the next reload, which is the most confusing possible outcome of a destructive button.
    clearSession();
    // ⚠️⚠️ AND CLEAR THE SERVER, not just this device. Without this the next hydrate — on refocus,
    // seconds later — pulls the whole sheet straight back, which is the most confusing possible
    // outcome of a destructive button and exactly the trap the local-only version already documented.
    // Written directly because the push effect deliberately skips an empty sheet.
    void saveServerSheet(today, [], Date.now());
    // ⚠️ AND THE ARCHIVE — the record must never outlive the sheet it mirrors. Leaving the rows
    // behind would build a dwell count on cars he had explicitly removed, and nothing on any screen
    // would reveal the divergence. The mark resets so a fresh sheet archives from scratch.
    archivedThrough.current = 0;
    void clearArchivedDay(today);
  }, [today]);

  return {
    entries, carriedStatus, carriedRow, tally, counts, filled,
    addScan, addTag, commit, addByHand, updateAt, removeAt, undoLast, setCarriedRow, clear,
  };
}
