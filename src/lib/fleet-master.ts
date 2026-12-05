import { supabase } from './supabase';
import { fetchAll, dedupeById } from './fetchAll';
import { readOnce } from './networkBlip';
import { deriveWithWinner, factsFromRow, type HoldDerivedStatus } from './vehicle-status';

export type FleetStatus =
  | 'pre-existing'
  | 'on-exception'
  | 'held'
  | 'sale-car'
  | 'auction-short-term'
  | 'dirty'
  | 'available'
  | 'clear';

export interface FleetVehicle {
  id: string;
  unitNumber: string | null;
  licensePlate: string;
  make: string;
  model: string;
  year: number;
  color: string;
  status: FleetStatus;
  holdCount: number;
  holdSummary: string[];
  holdId?: string;
  holdType?: string;
  holdFlaggedAt?: string;
  branchId: string;
  isTesla: boolean;
  isHybrid: boolean;
  hasMobileCable: boolean | null;
  hasJ1772Adapter: boolean | null;
  /** The boss's size/type group (Q4, P4, T…) off the keytag — filterable so FG can answer
   *  a "send me the Q4s" dirties list. Null on manual/pre-existing rows. */
  rentalClass: string | null;
  /** Keys on the ring — null when never set (a fleet-health gap the chips surface). */
  keyCount: number | null;
  /** The stored key-tag photo — null when the tag was never captured (fleet-health gap). */
  keytagPhotoUrl: string | null;
  /** When the row was created — i.e. when Aaron registered the car. Carried so "registered today"
   *  is derivable from real history rather than needing a snapshot (see `fleetTrend.ts`). */
  createdAt: string | null;
  /** Newest sighting (ISO), joined in by the Fleet view from the sightings it already loads.
   *  Optional because `loadFleet` doesn't carry it; absent = FG has no sighting of the car. */
  lastSeenAt?: string | null;
  /** The newest hold ACTIVITY across every hold on the car — a flag or a release, whichever is
   *  latest. It's the "last contact" the quiet chip and the auto-archive measure from when FG has
   *  no sighting. (The Durango: out on exception Apr 13, flagged again and out again May 1 — so
   *  May 1, which the display hold alone would have missed.) Undefined when the car has no holds. */
  holdActivityAt?: string;
  /** When the odometer was last recorded — a gas-sheet or dash reading is contact with the car. */
  odometerAt?: string | null;
  /** Newest non-voided trip departure for this plate (joined in by the Fleet view). */
  lastTripAt?: string | null;
  /** Newest closing-inventory day this plate was written on (joined in by the Fleet view). */
  lastSheetAt?: string | null;
}

/**
 * Does a fleet vehicle match the search box term (already trimmed + upper-cased)? Plate and
 * unit are SUBSTRING matches (partial typing narrows); rental class is an EXACT match so
 * "Q4" pulls up every Q4 for the boss's dirties list without a single-char class like "T"
 * sweeping in every plate that merely contains a T. Empty term → caller shows all.
 */
export function matchesFleetSearch(
  v: Pick<FleetVehicle, 'licensePlate' | 'unitNumber' | 'rentalClass'>,
  term: string,
): boolean {
  if (!term) return true;
  return (
    v.licensePlate.toUpperCase().includes(term) ||
    (v.unitNumber?.toUpperCase() ?? '').includes(term) ||
    (v.rentalClass?.toUpperCase() ?? '') === term
  );
}

export const STATUS_ORDER: Record<FleetStatus, number> = {
  held: 0, 'sale-car': 1, 'auction-short-term': 2, 'pre-existing': 3, 'on-exception': 4, dirty: 5, available: 6, clear: 7,
};

export interface HoldRow {
  id: string;
  vehicle_id: string;
  hold_types: string[] | null;
  status: string;
  created_at: string;
  releases: Array<{ release_type: string; actual_return: string | null; created_at?: string | null }> | null;
}

export interface FleetVehicleRow {
  id: string;
  unit_number: string | null;
  license_plate: string;
  make: string;
  model: string;
  year: number;
  color: string;
  branch_id: string | null;
  is_tesla: boolean;
  is_hybrid?: boolean | null;
  has_mobile_cable: boolean | null;
  has_j1772_adapter: boolean | null;
  rental_class: string | null;
  key_count?: number | null;
  keytag_photo_url?: string | null;
  created_at?: string | null;
  odometer_at?: string | null;
}

function fmtType(t: string): string {
  return t.replace(/-/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
}

// Deduplicated type labels across a set of holds
function allTypeLabels(hs: HoldRow[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const h of hs) {
    for (const t of (h.hold_types ?? [])) {
      const label = fmtType(t);
      if (!seen.has(label)) { seen.add(label); out.push(label); }
    }
  }
  return out.length > 0 ? out : ['Hold'];
}

// Fixed display labels for non-'held' statuses (held uses allTypeLabels over active holds)
const FIXED_LABELS: Partial<Record<HoldDerivedStatus, string[]>> = {
  'sale-car':           ['Sale Car'],
  'auction-short-term': ['Auction'],
  'pre-existing':       ['Pre-existing'],
  'on-exception':       ['Exception'],
};

/**
 * Pure status-resolution for the fleet master view. Given the raw vehicle and
 * hold rows plus today's inventory plate→status map, resolves each vehicle's
 * status by priority cascade and returns the list sorted by STATUS_ORDER then
 * plate. No I/O — `loadFleet` fetches the inputs and delegates here.
 *
 * Priority: regular ACTIVE hold (held) > ACTIVE sale_car (sale-car) >
 * released sale_car on exception (auction-short-term) > hold released as
 * PRE_EXISTING (pre-existing) > released exception (on-exception) >
 * inventory fallback (held / dirty / available) > clear.
 * Auction beats pre-existing: a car going to auction as-is should show
 * its auction status regardless of any pre-existing damage flags.
 * Pre-existing is a release decision (damage accepted as-is, vehicle stays
 * in circulation), never a hold_type — detect it from the release record.
 */
export function buildFleetView(
  vehicles: FleetVehicleRow[],
  holds: HoldRow[],
  inventoryMap: Map<string, string>,
): FleetVehicle[] {
  // All holds per vehicle
  const holdsByVehicle = new Map<string, HoldRow[]>();
  for (const hold of holds) {
    const existing = holdsByVehicle.get(hold.vehicle_id) ?? [];
    holdsByVehicle.set(hold.vehicle_id, [...existing, hold]);
  }

  const result: FleetVehicle[] = vehicles.map(v => {
    const vehicleHolds = holdsByVehicle.get(v.id) ?? [];
    // ⚠️ `holds` has NO released_at column — the release time lives on `releases.created_at`. (A
    // first draft selected `holds.released_at`, which would have failed the whole holds query and
    // shown every car as clear.)
    const activityStamps = vehicleHolds
      .flatMap(h => [h.created_at, ...(h.releases ?? []).map(r => r.created_at)])
      .filter((s): s is string => !!s && !Number.isNaN(Date.parse(s)));
    const holdActivityAt = activityStamps.length
      ? activityStamps.reduce((a, b) => (Date.parse(a) >= Date.parse(b) ? a : b))
      : undefined;

    let status: FleetStatus = 'clear';
    let holdId: string | undefined;
    let holdType: string | undefined;
    let holdFlaggedAt: string | undefined;
    let holdCount = 0;
    let holdSummary: string[] = [];

    const { status: derived, group: winGroup } = deriveWithWinner(
      vehicleHolds.map(h => ({ facts: factsFromRow(h), hold: h }))
    );
    const winner = [...winGroup].sort((a, b) => a.created_at.localeCompare(b.created_at))[0] ?? null;

    if (winner !== null) {
      status = derived as FleetStatus;
      holdId = winner.id;
      holdFlaggedAt = winner.created_at;
      if (derived === 'held') {
        // holdCount/holdSummary aggregate all active holds (sale-car included)
        const allActive = vehicleHolds.filter(h => h.status === 'ACTIVE');
        holdCount = allActive.length;
        holdSummary = allTypeLabels(allActive);
      } else {
        holdCount = winGroup.length;
        holdSummary = FIXED_LABELS[derived] ?? ['Hold'];
      }
      holdType = holdSummary[0];
    }
    // winner === null → derived is 'clear' → fall through to inventory

    if (status === 'clear') {
      const inv = inventoryMap.get(v.license_plate.toUpperCase());
      if (inv === 'B' || inv === 'M') status = 'held';
      else if (inv === 'D') status = 'dirty';
      else if (inv === 'A') status = 'available';
    }

    return {
      id: v.id,
      unitNumber: v.unit_number,
      licensePlate: v.license_plate,
      make: v.make,
      model: v.model,
      year: v.year,
      color: v.color,
      status,
      holdCount,
      holdSummary,
      holdId,
      holdType,
      holdFlaggedAt,
      holdActivityAt,
      branchId:        v.branch_id ?? 'YWG',
      isTesla:         v.is_tesla,
      isHybrid:        v.is_hybrid ?? false,
      hasMobileCable:  v.has_mobile_cable,
      hasJ1772Adapter: v.has_j1772_adapter,
      rentalClass:     v.rental_class,
      keyCount:        v.key_count ?? null,
      keytagPhotoUrl:  v.keytag_photo_url ?? null,
      createdAt:       v.created_at ?? null,
      odometerAt:      v.odometer_at ?? null,
    };
  });

  return result.sort((a, b) => {
    const sd = STATUS_ORDER[a.status] - STATUS_ORDER[b.status];
    return sd !== 0 ? sd : a.licensePlate.localeCompare(b.licensePlate);
  });
}

/** ⚠️ THROWS when the fleet could not be read (2026-10-18). It used to hand back an EMPTY fleet on a failed read, so a
 *  dead network showed "no cars" instead of "couldn't load". The screen is waited on, so both reads take the fast
 *  path (`readOnce`): a dead network says so in under a second instead of seven. */
export class FleetLoadError extends Error {}

export async function loadFleet(branchId: string): Promise<FleetVehicle[]> {
  const today = new Date().toLocaleDateString('en-CA'); // YYYY-MM-DD

  const [vehiclesRes, holdsRes] = await Promise.all([
    fetchAll((from, to) => readOnce(() => supabase
      .from('vehicles')
      .select('id, unit_number, license_plate, make, model, year, color, branch_id, is_tesla, is_hybrid, has_mobile_cable, has_j1772_adapter, rental_class, key_count, keytag_photo_url, created_at, odometer_at')
      .eq('branch_id', branchId)
      // Archived (sold/auctioned) cars are a separate concern everywhere else in the app
      // (VehicleHoldContext filters `!v.archivedAt`); the master view + its health counts
      // are the LIVE fleet, so exclude them here too.
      .is('archived_at', null)
      .order('id')
      .range(from, to))),
    fetchAll((from, to) => readOnce(() => supabase
      .from('holds')
      .select('id, vehicle_id, hold_types, status, created_at, releases(release_type, actual_return, created_at)')
      .eq('branch_id', branchId)
      .in('status', ['ACTIVE', 'RELEASED'])
      .order('id')
      .range(from, to))),
  ]);
  if (vehiclesRes.error || holdsRes.error) throw new FleetLoadError('The fleet could not load.');

  const vehicles = dedupeById(vehiclesRes.data as unknown as FleetVehicleRow[]);
  const holds = dedupeById(holdsRes.data as unknown as HoldRow[]);

  // Build inventory plate→status map from today's session
  const inventoryMap = new Map<string, string>();
  try {
    const { data: sessionRow } = await supabase
      .from('inventory_sessions')
      .select('entry_data')
      .eq('branch_id', branchId)
      .eq('session_date', today)
      .maybeSingle();
    if (sessionRow?.entry_data) {
      for (const entry of sessionRow.entry_data as Array<Record<string, unknown>>) {
        if (entry.licensePlate && entry.status) {
          inventoryMap.set(String(entry.licensePlate).toUpperCase(), String(entry.status));
        }
      }
    }
  } catch { /* inventory_sessions not yet deployed — skip priorities 4–6 */ }

  return buildFleetView(vehicles, holds, inventoryMap);
}
