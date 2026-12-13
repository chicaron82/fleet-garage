import { displayHoldFor, holdLatestActivity } from '../lib/displayHold';
import { kindPills, kindsOfHold, vehicleHasKind, type HoldKind, type KindPill } from '../lib/holdKinds';
import type { Hold, Vehicle, VehicleStatus } from '../types';

// The Holds worklist — which cars the board shows, in what order, on which page.
//
// Extracted out of HoldsView 2026-08-25, which had crept to two lines under the 330 cap. The
// markup was never the weight: the file's real bulk was this derivation pipeline — status counts,
// a search across five fields, the exception carve-out, the recency sort, pagination, and the
// two "did the search find anything" questions. All of it is a pure function of (fleet, holds,
// filter state); none of it needs to be inside a component.
//
// Deriving rather than storing is also what keeps it honest: every value here recomputes each
// render, so none of it can go stale against the fleet the way captured state would.

const ITEMS_PER_PAGE = 15;

export interface HoldsWorklist {
  /** Status tallies for the summary cards — the WHOLE fleet, never the filtered view. */
  counts: { held: number; returned: number; preExisting: number; cleared: number };
  /** The filtered, sorted worklist — most-recently-touched first (the pinned tier was removed 2026-09-14). */
  filtered: Vehicle[];
  paginatedVehicles: Vehicle[];
  totalPages: number;
  /** Typed ≥2 chars and nothing active matched — flips the search-row button to "add to FG". */
  noMatch: boolean;
  /** How many ARCHIVED cars the same search matches, so a miss can point at the archive. */
  archivedMatchCount: number;
  /** SALE_CAR vehicles in the fleet — the checkbox names how many it is hiding or showing. */
  saleCarCount: number;
  /** What is wrong with the cars in view, biggest pile first — counted BEFORE the pill narrows the list. */
  kindPills: KindPill[];
  getDisplayHold: (vehicleId: string, status: VehicleStatus) => Hold | undefined;
}

export function useHoldsWorklist(input: {
  vehicles: Vehicle[];
  holds: Hold[];
  archivedVehicles: Vehicle[];
  search: string;
  activeStatusFilter: VehicleStatus | null;
  currentPage: number;
  /** Include sale-tagged cars in the default list (the Holds checkbox). A search finds them either way. */
  showSaleCars?: boolean;
  /** When `showSaleCars` is ticked, isolate ONLY the sale-tagged cars so they don't scatter across work pages. */
  onlySaleCars?: boolean;
  /** The selected filter pill, if any — narrows WITHIN the status filter, search and sale toggle. */
  activeKind?: HoldKind | null;
}): HoldsWorklist {
  const { vehicles, holds, archivedVehicles, search, activeStatusFilter, currentPage, showSaleCars = false, onlySaleCars = false, activeKind = null } = input;

  /** Active sale tag — whether SALE_CAR is the car's derived status OR it sits beside an active damage/mechanical hold. */
  const isSaleCar = (v: Vehicle) =>
    v.status === 'SALE_CAR'
    || holds.some(h => h.vehicleId === v.id && h.status === 'ACTIVE' && h.holdTypes.includes('sale_car'));

  const counts = {
    held:        vehicles.filter(v => v.status === 'HELD').length,
    returned:    vehicles.filter(v => v.status === 'RETURNED').length,
    preExisting: vehicles.filter(v => v.status === 'PRE_EXISTING').length,
    cleared:     vehicles.filter(v => v.status === 'CLEAR').length,
  };

  /** Latest activity across all of a vehicle's holds (0 = no holds, so it sorts to the bottom). */
  const vehicleLatestActivity = (vehicleId: string) => {
    const vh = holds.filter(h => h.vehicleId === vehicleId);
    if (vh.length === 0) return 0;
    return Math.max(...vh.map(holdLatestActivity));
  };

  const inView = vehicles
    .filter(v => {
      const matchesSearch = search === '' ||
        (v.unitNumber?.toUpperCase() ?? '').includes(search) ||
        v.licensePlate.toUpperCase().includes(search) ||
        v.make.toUpperCase().includes(search) ||
        v.model.toUpperCase().includes(search) ||
        holds.some(h => h.vehicleId === v.id && h.status === 'ACTIVE' && h.damageDescription.toUpperCase().includes(search));
      if (!matchesSearch) return false;
      // Exception vehicles live exclusively in ExceptionReturnSection — never in the main list
      if (v.status === 'OUT_ON_EXCEPTION') return false;
      if (activeStatusFilter !== null) return v.status === activeStatusFilter;
      // CLEAR vehicles drop off the default list — searchable, accessible via "Repaired" card
      if (v.status === 'CLEAR' && search === '') return false;
      // Sale cars get the same deal, behind a checkbox (2026-09-10 / 2026-12-11): any car carrying an ACTIVE
      // sale_car hold waits for auction, not work — even when an older damage hold keeps its status HELD.
      if (isSaleCar(v) && search === '' && !showSaleCars) return false;
      if (onlySaleCars && showSaleCars && search === '' && !isSaleCar(v)) return false;
      return true;
    })
    .sort((a, b) => vehicleLatestActivity(b.id) - vehicleLatestActivity(a.id));

  // ⚠️ Counted from the list BEFORE the pill narrows it — counted after, the selected pill would only ever
  // count itself and every other pill would read 0. docs/ticket-holds-filter-pills.md
  const pills = kindPills(inView, holds, activeKind);
  const filtered = activeKind ? inView.filter(v => vehicleHasKind(v.id, holds, activeKind)) : inView;

  const totalPages = Math.ceil(filtered.length / ITEMS_PER_PAGE);
  const paginatedVehicles = filtered.slice((currentPage - 1) * ITEMS_PER_PAGE, currentPage * ITEMS_PER_PAGE);

  // ⚠️ `inView`, not `filtered`: a pill hiding a car the search DID find must never offer to register it again.
  const noMatch = inView.length === 0 && search.trim().length >= 2;

  // Counted only once the search is real (≥2 chars) — the same threshold `noMatch` uses, so the
  // "it's archived ↓" note and the button flip can never disagree about whether a search happened.
  const archivedMatchCount = search.trim().length >= 2
    ? archivedVehicles.filter(v => {
        const q = search.toUpperCase();
        return (v.unitNumber?.toUpperCase() ?? '').includes(q) ||
          v.licensePlate.toUpperCase().includes(q) ||
          v.make.toUpperCase().includes(q) ||
          v.model.toUpperCase().includes(q);
      }).length
    : 0;

  // ⭐ With a pill on, the card shows the hold the pill MATCHED. LUR306 carries a bumper hold and a newer hail
  // hold; under Damage its card said "Hail damage", so the Damage list looked like it had hail leaking into it.
  // The car belonged there — the card was just telling the other half of its story.
  const getDisplayHold = (vehicleId: string, status: VehicleStatus) =>
    (activeKind ? holds.find(h => h.vehicleId === vehicleId && kindsOfHold(h).includes(activeKind)) : undefined)
    ?? displayHoldFor(holds, vehicleId, status, holdLatestActivity);

  const saleCarCount = vehicles.filter(v =>
    v.status !== 'OUT_ON_EXCEPTION' && v.status !== 'AUCTION_SHORT_TERM' && isSaleCar(v)
  ).length;

  return { counts, filtered, paginatedVehicles, totalPages, noMatch, archivedMatchCount, saleCarCount, kindPills: pills, getDisplayHold };
}
