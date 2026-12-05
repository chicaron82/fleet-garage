// Pure O(1) lookup indexes for VehicleHoldContext (docs/ticket-fleet-context-indexes-and-memo.md).
//
// Invariants (every one pinned in tests/lib/fleetIndexes.test.ts):
//   1. Two lists, two indexes: `indexVehicles(vehicles)` indexes IN-SERVICE cars only;
//      `indexVehiclesById(allVehicles)` indexes archived cars too for the vehicle-record
//      screen (`getAnyVehicle`). Never share one map — an archived car must stay undefined
//      to `getVehicle` and `getVehicleByUnit`.
//   2. First-match-wins (`if (!map.has(k))`) — preserves `.find()` semantics (newest ACTIVE
//      hold on `holds` ordered `flagged_at desc`; first matching id or unit).
//   3. Exact unit matching — lowercase on both sides, skip null `unitNumber`, no `.trim()`.
//   4. Callers reading array lookups (`getHoldsForVehicle`, `getActiveHolds`) must get a
//      fresh copy (`.slice()`) so in-place `.sort()`/`.push()` cannot corrupt shared index state.
import type { Vehicle, Hold } from '../types';
import { holdLatestActivity } from './displayHold';

export interface VehicleIndex {
  byId: Map<string, Vehicle>;
  byUnit: Map<string, Vehicle>;
}

export interface HoldIndex {
  byVehicle: Map<string, Hold[]>;
  activeByVehicle: Map<string, Hold[]>;
  firstActiveByVehicle: Map<string, Hold>;
}

/** Index IN-SERVICE vehicles by id and lower-cased unit number (first match wins). */
export function indexVehicles(vehicles: readonly Vehicle[]): VehicleIndex {
  const byId = new Map<string, Vehicle>();
  const byUnit = new Map<string, Vehicle>();
  for (const v of vehicles) {
    if (!byId.has(v.id)) byId.set(v.id, v);
    if (v.unitNumber != null) {
      const key = v.unitNumber.toLowerCase();
      if (!byUnit.has(key)) byUnit.set(key, v);
    }
  }
  return { byId, byUnit };
}

/** Index ALL vehicles (including archived) by id for `getAnyVehicle` only (first match wins). */
export function indexVehiclesById(allVehicles: readonly Vehicle[]): Map<string, Vehicle> {
  const byId = new Map<string, Vehicle>();
  for (const v of allVehicles) {
    if (!byId.has(v.id)) byId.set(v.id, v);
  }
  return byId;
}

/** Index holds by vehicleId — sorted by `holdLatestActivity` desc, plus active hold lookups (first match wins). */
export function indexHoldsByVehicle(holds: readonly Hold[]): HoldIndex {
  const byVehicle = new Map<string, Hold[]>();
  const activeByVehicle = new Map<string, Hold[]>();
  const firstActiveByVehicle = new Map<string, Hold>();

  for (const h of holds) {
    let list = byVehicle.get(h.vehicleId);
    if (!list) {
      list = [];
      byVehicle.set(h.vehicleId, list);
    }
    list.push(h);

    if (h.status === 'ACTIVE') {
      if (!firstActiveByVehicle.has(h.vehicleId)) firstActiveByVehicle.set(h.vehicleId, h);
      let active = activeByVehicle.get(h.vehicleId);
      if (!active) {
        active = [];
        activeByVehicle.set(h.vehicleId, active);
      }
      active.push(h);
    }
  }

  for (const list of byVehicle.values()) {
    list.sort((a, b) => holdLatestActivity(b) - holdLatestActivity(a));
  }

  return { byVehicle, activeByVehicle, firstActiveByVehicle };
}
