// Positive-control pagination tests for loadFleet (docs/bug-fleet-unbounded-select-cliff.md).
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { PAGE_SIZE } from '../../src/lib/fetchAll';

const from = vi.fn();

vi.mock('../../src/lib/supabase', () => ({
  supabase: { from: (...a: unknown[]) => from(...a) },
  writeWithRefresh: <R,>(op: () => PromiseLike<R>) => op(),
}));

const { loadFleet, FleetLoadError } = await import('../../src/lib/fleet-master');

function makeVehicleRow(i: number) {
  return {
    id: `v-${i}`,
    unit_number: `U${i}`,
    license_plate: `LUR${String(i).padStart(4, '0')}`,
    make: 'Toyota',
    model: 'Corolla',
    year: 2025,
    color: 'White',
    branch_id: 'YWG',
    is_tesla: false,
    is_hybrid: false,
    has_mobile_cable: null,
    has_j1772_adapter: null,
    rental_class: null,
    key_count: null,
    keytag_photo_url: null,
    created_at: '2026-12-05T00:00:00Z',
    odometer_at: null,
  };
}

describe('loadFleet: pages past Supabase 1,000-row cap', () => {
  beforeEach(() => {
    from.mockReset();
  });

  it('loads all 1,005 live vehicles across two pages', async () => {
    const vehicleRanges: [number, number][] = [];
    from.mockImplementation((table: string) => {
      if (table === 'inventory_sessions') {
        const b: Record<string, unknown> = {};
        for (const m of ['select', 'eq']) b[m] = () => b;
        b.maybeSingle = () => Promise.resolve({ data: null, error: null });
        return b;
      }
      let rangeArgs: [number, number] = [0, 0];
      const b: Record<string, unknown> = {};
      for (const m of ['select', 'eq', 'is', 'in', 'order']) b[m] = () => b;
      b.range = (start: number, end: number) => {
        rangeArgs = [start, end];
        if (table === 'vehicles') vehicleRanges.push([start, end]);
        return b;
      };
      b.retry = () => {
        if (table === 'holds') return Promise.resolve({ data: [], error: null });
        const count = rangeArgs[0] === 0 ? PAGE_SIZE : 5;
        const rows = Array.from({ length: count }, (_, idx) => makeVehicleRow(rangeArgs[0] + idx));
        return Promise.resolve({ data: rows, error: null });
      };
      return b;
    });

    const fleet = await loadFleet('YWG');
    expect(fleet).toHaveLength(PAGE_SIZE + 5);
    expect(vehicleRanges).toEqual([[0, PAGE_SIZE - 1], [PAGE_SIZE, PAGE_SIZE * 2 - 1]]);
  });

  it('throws FleetLoadError when page 2 fails instead of returning a half fleet', async () => {
    from.mockImplementation((table: string) => {
      let rangeArgs: [number, number] = [0, 0];
      const b: Record<string, unknown> = {};
      for (const m of ['select', 'eq', 'is', 'in', 'order']) b[m] = () => b;
      b.range = (start: number, end: number) => {
        rangeArgs = [start, end];
        return b;
      };
      b.retry = () => {
        if (table === 'holds') return Promise.resolve({ data: [], error: null });
        if (rangeArgs[0] > 0) return Promise.resolve({ data: null, error: { message: 'boom' } });
        const rows = Array.from({ length: PAGE_SIZE }, (_, idx) => makeVehicleRow(idx));
        return Promise.resolve({ data: rows, error: null });
      };
      return b;
    });

    await expect(loadFleet('YWG')).rejects.toBeInstanceOf(FleetLoadError);
  });

  it('dedupes overlapping boundary rows across pages', async () => {
    from.mockImplementation((table: string) => {
      if (table === 'inventory_sessions') {
        const b: Record<string, unknown> = {};
        for (const m of ['select', 'eq']) b[m] = () => b;
        b.maybeSingle = () => Promise.resolve({ data: null, error: null });
        return b;
      }
      let rangeArgs: [number, number] = [0, 0];
      const b: Record<string, unknown> = {};
      for (const m of ['select', 'eq', 'is', 'in', 'order']) b[m] = () => b;
      b.range = (start: number, end: number) => {
        rangeArgs = [start, end];
        return b;
      };
      b.retry = () => {
        if (table === 'holds') return Promise.resolve({ data: [], error: null });
        if (rangeArgs[0] === 0) {
          return Promise.resolve({ data: Array.from({ length: PAGE_SIZE }, (_, idx) => makeVehicleRow(idx)), error: null });
        }
        // Page 2 repeats index PAGE_SIZE - 1 plus 3 fresh vehicles.
        const rows = [
          makeVehicleRow(PAGE_SIZE - 1),
          ...Array.from({ length: 3 }, (_, idx) => makeVehicleRow(PAGE_SIZE + idx)),
        ];
        return Promise.resolve({ data: rows, error: null });
      };
      return b;
    });

    const fleet = await loadFleet('YWG');
    expect(fleet).toHaveLength(PAGE_SIZE + 3);
  });
});
