// Positive-control unit tests for src/lib/fleetIndexes.ts
// (docs/ticket-fleet-context-indexes-and-memo.md).
import { describe, it, expect } from 'vitest';
import type { Vehicle, Hold } from '../../src/types';
import { indexVehicles, indexVehiclesById, indexHoldsByVehicle } from '../../src/lib/fleetIndexes';

function makeVehicle(over: Partial<Vehicle> = {}): Vehicle {
  return {
    id: 'v1',
    unitNumber: '5421001',
    licensePlate: 'LUR101',
    make: 'Toyota',
    model: 'Corolla',
    year: 2025,
    color: 'White',
    status: 'CLEAR',
    branchId: 'YWG',
    isTesla: false,
    hasMobileCable: null,
    hasJ1772Adapter: null,
    ...over,
  };
}

function makeHold(over: Partial<Hold> = {}): Hold {
  return {
    id: 'h1',
    vehicleId: 'v1',
    holdTypes: ['damage'],
    holdType: 'damage',
    resolvedTypes: [],
    damageDescription: 'Scratch',
    flaggedById: 'u1',
    flaggedByName: 'Aaron',
    flaggedByEmployeeId: 'E1',
    flaggedAt: '2026-12-01T10:00:00Z',
    notes: '',
    status: 'ACTIVE',
    branchId: 'YWG',
    ...over,
  };
}

describe('indexVehicles & indexVehiclesById', () => {
  it('⭐ keeps archived cars invisible to in-service index (getVehicle/getVehicleByUnit) while visible to getAnyVehicle', () => {
    const live = makeVehicle({ id: 'v-live', unitNumber: 'U100', licensePlate: 'LUR100' });
    const archived = makeVehicle({
      id: 'v-arch',
      unitNumber: 'U200',
      licensePlate: 'LUR200',
      archivedAt: '2026-11-01T00:00:00Z',
    });
    const allVehicles = [live, archived];
    const inService = allVehicles.filter(v => !v.archivedAt);

    const liveIdx = indexVehicles(inService);
    const anyIdx = indexVehiclesById(allVehicles);

    expect(liveIdx.byId.get('v-live')).toBe(live);
    expect(liveIdx.byId.get('v-arch')).toBeUndefined();
    expect(liveIdx.byUnit.get('u200')).toBeUndefined();
    expect(anyIdx.get('v-arch')).toBe(archived);
    expect(anyIdx.get('v-live')).toBe(live);
  });

  it('⭐ first match wins on duplicate id or duplicate unit number (matches Array.prototype.find)', () => {
    const firstById = makeVehicle({ id: 'dup-id', licensePlate: 'FIRST1', unitNumber: 'U1' });
    const secondById = makeVehicle({ id: 'dup-id', licensePlate: 'SECOND', unitNumber: 'U2' });
    const firstByUnit = makeVehicle({ id: 'u-first', licensePlate: 'UNIT1', unitNumber: 'ABC-99' });
    const secondByUnit = makeVehicle({ id: 'u-second', licensePlate: 'UNIT2', unitNumber: 'abc-99' });

    const idx = indexVehicles([firstById, secondById, firstByUnit, secondByUnit]);
    const anyIdx = indexVehiclesById([firstById, secondById]);

    expect(idx.byId.get('dup-id')).toBe(firstById);
    expect(anyIdx.get('dup-id')).toBe(firstById);
    expect(idx.byUnit.get('abc-99')).toBe(firstByUnit);
  });

  it('matches unit numbers case-insensitively without trimming and skips null unitNumber', () => {
    const nullUnit = makeVehicle({ id: 'v-null', unitNumber: null });
    const exact = makeVehicle({ id: 'v-unit', unitNumber: 'HRZ-42' });

    const idx = indexVehicles([nullUnit, exact]);

    expect(idx.byId.get('v-null')).toBe(nullUnit);
    expect(idx.byUnit.get('hrz-42')).toBe(exact);
    // Exact match only: leading/trailing spaces must NOT accidentally match.
    expect(idx.byUnit.get(' hrz-42 ')).toBeUndefined();
    expect(idx.byUnit.size).toBe(1);
  });
});

describe('indexHoldsByVehicle', () => {
  it('⭐ two ACTIVE holds on one car: firstActiveByVehicle returns the FIRST (newest in flagged_at desc order)', () => {
    const newer = makeHold({ id: 'h-new', flaggedAt: '2026-12-05T12:00:00Z', status: 'ACTIVE' });
    const older = makeHold({ id: 'h-old', flaggedAt: '2026-12-01T12:00:00Z', status: 'ACTIVE' });
    const closed = makeHold({ id: 'h-closed', flaggedAt: '2026-12-05T13:00:00Z', status: 'REPAIRED' });

    const idx = indexHoldsByVehicle([closed, newer, older]);

    expect(idx.firstActiveByVehicle.get('v1')).toBe(newer);
    expect(idx.activeByVehicle.get('v1')).toEqual([newer, older]);
  });

  it('sorts byVehicle descending by holdLatestActivity (same rule as HoldsView)', () => {
    const oldest = makeHold({ id: 'h1', flaggedAt: '2026-11-01T10:00:00Z', status: 'ACTIVE' });
    const newest = makeHold({ id: 'h2', flaggedAt: '2026-12-05T10:00:00Z', status: 'ACTIVE' });
    const repairedRecently = makeHold({
      id: 'h3',
      flaggedAt: '2026-10-01T10:00:00Z',
      status: 'REPAIRED',
      repair: {
        id: 'rep1',
        holdId: 'h3',
        repairedById: 'u1',
        repairedAt: '2026-12-05T15:00:00Z',
        outcome: 'clean',
        notes: '',
      },
    });

    const idx = indexHoldsByVehicle([oldest, newest, repairedRecently]);
    expect(idx.byVehicle.get('v1')?.map(h => h.id)).toEqual(['h3', 'h2', 'h1']);
  });

  it('⭐ caller copying with .slice() isolates the index from in-place mutations', () => {
    const h1 = makeHold({ id: 'h1', flaggedAt: '2026-12-05T12:00:00Z' });
    const h2 = makeHold({ id: 'h2', flaggedAt: '2026-12-04T12:00:00Z' });
    const idx = indexHoldsByVehicle([h1, h2]);

    const getHoldsForVehicle = (id: string) => (idx.byVehicle.get(id) ?? []).slice();
    const getActiveHolds = (id: string) => (idx.activeByVehicle.get(id) ?? []).slice();

    const first = getHoldsForVehicle('v1');
    first.reverse();
    first.push(makeHold({ id: 'h-injected' }));

    const activeFirst = getActiveHolds('v1');
    activeFirst.pop();

    expect(getHoldsForVehicle('v1').map(h => h.id)).toEqual(['h1', 'h2']);
    expect(getActiveHolds('v1').map(h => h.id)).toEqual(['h1', 'h2']);
  });
});
