// Positive-control tests for VehicleHoldContext initial load paging past Supabase's
// 1,000-row REST cap (docs/bug-fleet-unbounded-select-cliff.md).
// A mock returning 1,000 then 5 rows would return only 1,000 on an unpaged `.select('*')`;
// with `fetchAll`, both `vehicles` and `holds` make two `.range()` calls and expose 1,005 rows.
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, waitFor } from '@testing-library/react';
import { PAGE_SIZE } from '../../src/lib/fetchAll';

const from = vi.fn();
const channel = vi.fn(() => {
  const ch: Record<string, unknown> = {};
  ch.on = () => ch;
  ch.subscribe = () => ch;
  return ch;
});
const removeChannel = vi.fn(() => Promise.resolve('ok'));

vi.mock('../../src/lib/supabase', () => ({
  supabase: {
    from: (...a: unknown[]) => from(...a),
    channel: () => channel(),
    removeChannel: () => removeChannel(),
  },
}));
vi.mock('../../src/context/AuthContext', () => ({
  useAuth: () => ({
    user: { id: 'u1', employeeId: 'E1', name: 'Aaron', role: 'VSA', branchId: 'YWG' },
    activeBranch: 'YWG',
  }),
}));
vi.mock('../../src/hooks/useFleetSync', () => ({ useFleetSync: () => {} }));

const { VehicleHoldProvider, useVehicleHoldContext } = await import('../../src/context/VehicleHoldContext');

function rawVehicle(i: number) {
  return {
    id: `v-${i}`,
    unit_number: `U${i}`,
    license_plate: `LUR${String(i).padStart(4, '0')}`,
    make: 'Toyota',
    model: 'Corolla',
    year: 2025,
    color: 'White',
    status: 'CLEAR',
    branch_id: 'YWG',
    is_tesla: false,
    is_hybrid: false,
  };
}

function rawHold(i: number) {
  return {
    id: `h-${i}`,
    vehicle_id: `v-${i}`,
    branch_id: 'YWG',
    hold_types: ['damage'],
    damage_description: `Scratch ${i}`,
    notes: '',
    flagged_by_id: 'u1',
    flagged_at: '2026-12-05T12:00:00Z',
    status: 'ACTIVE',
    photos: [],
    releases: [],
    repairs: [],
  };
}

function Probe() {
  const ctx = useVehicleHoldContext();
  return (
    <div>
      <span data-testid="loading">{String(ctx.loading)}</span>
      <span data-testid="error">{String(ctx.loadError)}</span>
      <span data-testid="vehicles">{ctx.vehicles.length}</span>
      <span data-testid="holds">{ctx.holds.length}</span>
    </div>
  );
}

describe('VehicleHoldProvider: pages past Supabase 1,000-row cap', () => {
  beforeEach(() => {
    from.mockReset();
    vi.spyOn(console, 'error').mockImplementation(() => {});
  });
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('⭐ loads all 1,005 vehicles and 1,005 holds across two 1,000-row pages with stable id order', async () => {
    const orders: Record<string, string[]> = { vehicles: [], holds: [] };
    const ranges: Record<string, [number, number][]> = { vehicles: [], holds: [] };

    from.mockImplementation((table: string) => {
      if (table === 'ev_asset_loans') {
        return {
          select: () => ({ eq: () => Promise.resolve({ data: [], error: null }) }),
        };
      }
      const b: Record<string, unknown> = {};
      b.select = () => b;
      b.order = (col: string) => {
        orders[table]?.push(col);
        return b;
      };
      b.range = (start: number, end: number) => {
        ranges[table]?.push([start, end]);
        const isFirst = start === 0;
        const count = isFirst ? PAGE_SIZE : 5;
        const rows = Array.from({ length: count }, (_, idx) =>
          table === 'vehicles' ? rawVehicle(start + idx) : rawHold(start + idx),
        );
        return Promise.resolve({ data: rows, error: null });
      };
      return b;
    });

    const { getByTestId } = render(
      <VehicleHoldProvider><Probe /></VehicleHoldProvider>,
    );

    await waitFor(() => expect(getByTestId('loading').textContent).toBe('false'));
    expect(getByTestId('error').textContent).toBe('false');
    expect(getByTestId('vehicles').textContent).toBe(String(PAGE_SIZE + 5));
    expect(getByTestId('holds').textContent).toBe(String(PAGE_SIZE + 5));

    expect(ranges.vehicles).toEqual([[0, PAGE_SIZE - 1], [PAGE_SIZE, PAGE_SIZE * 2 - 1]]);
    expect(ranges.holds).toEqual([[0, PAGE_SIZE - 1], [PAGE_SIZE, PAGE_SIZE * 2 - 1]]);
    // Both tables order with unique `id` tie-breaker so rows sharing a timestamp never skip/dup.
    expect(orders.vehicles).toContain('id');
    expect(orders.holds).toContain('id');
  });

  it('⭐ fails loud (loadError=true) and publishes no half-list when page 2 errors', async () => {
    from.mockImplementation((table: string) => {
      if (table === 'ev_asset_loans') {
        return {
          select: () => ({ eq: () => Promise.resolve({ data: [], error: null }) }),
        };
      }
      const b: Record<string, unknown> = {};
      b.select = () => b;
      b.order = () => b;
      b.range = (start: number) => {
        if (table === 'holds' && start > 0) {
          return Promise.resolve({ data: null, error: { message: 'connection reset' } });
        }
        const count = start === 0 ? PAGE_SIZE : 5;
        const rows = Array.from({ length: count }, (_, idx) =>
          table === 'vehicles' ? rawVehicle(start + idx) : rawHold(start + idx),
        );
        return Promise.resolve({ data: rows, error: null });
      };
      return b;
    });

    const { getByTestId } = render(
      <VehicleHoldProvider><Probe /></VehicleHoldProvider>,
    );

    await waitFor(() => expect(getByTestId('loading').textContent).toBe('false'));
    expect(getByTestId('error').textContent).toBe('true');
    expect(getByTestId('vehicles').textContent).toBe('0');
    expect(getByTestId('holds').textContent).toBe('0');
  });

  it('⭐ dedupes overlapping rows when an insert shifts the page-1/page-2 boundary', async () => {
    from.mockImplementation((table: string) => {
      if (table === 'ev_asset_loans') {
        return {
          select: () => ({ eq: () => Promise.resolve({ data: [], error: null }) }),
        };
      }
      const b: Record<string, unknown> = {};
      b.select = () => b;
      b.order = () => b;
      b.range = (start: number) => {
        if (start === 0) {
          const rows = Array.from({ length: PAGE_SIZE }, (_, idx) =>
            table === 'vehicles' ? rawVehicle(idx) : rawHold(idx),
          );
          return Promise.resolve({ data: rows, error: null });
        }
        // Page 2 repeats the last row of page 1 (idx = PAGE_SIZE - 1) plus 4 fresh rows.
        const overlap = table === 'vehicles' ? rawVehicle(PAGE_SIZE - 1) : rawHold(PAGE_SIZE - 1);
        const tail = Array.from({ length: 4 }, (_, idx) =>
          table === 'vehicles' ? rawVehicle(PAGE_SIZE + idx) : rawHold(PAGE_SIZE + idx),
        );
        return Promise.resolve({ data: [overlap, ...tail], error: null });
      };
      return b;
    });

    const { getByTestId } = render(
      <VehicleHoldProvider><Probe /></VehicleHoldProvider>,
    );

    await waitFor(() => expect(getByTestId('loading').textContent).toBe('false'));
    expect(getByTestId('error').textContent).toBe('false');
    // 1,000 + 4 unique rows (the duplicated boundary row is collapsed, not double-counted).
    expect(getByTestId('vehicles').textContent).toBe(String(PAGE_SIZE + 4));
    expect(getByTestId('holds').textContent).toBe(String(PAGE_SIZE + 4));
  });

  it('⭐ indexed lookups: archived car invisible to getVehicle, visible to getAnyVehicle, and getHoldsForVehicle returns isolated copy', async () => {
    from.mockImplementation((table: string) => {
      if (table === 'ev_asset_loans') {
        return { select: () => ({ eq: () => Promise.resolve({ data: [], error: null }) }) };
      }
      const b: Record<string, unknown> = {};
      b.select = () => b;
      b.order = () => b;
      b.range = () => {
        if (table === 'vehicles') {
          return Promise.resolve({
            data: [
              rawVehicle(1),
              { ...rawVehicle(2), archived_at: '2026-11-01T00:00:00Z' },
            ],
            error: null,
          });
        }
        return Promise.resolve({
          data: [
            { ...rawHold(1), vehicle_id: 'v-1', flagged_at: '2026-12-05T12:00:00Z' },
            { ...rawHold(2), vehicle_id: 'v-1', flagged_at: '2026-12-01T12:00:00Z' },
          ],
          error: null,
        });
      };
      return b;
    });

    const box: { ctx?: ReturnType<typeof useVehicleHoldContext> } = {};
    function Capture() {
      const ctx = useVehicleHoldContext();
      return (
        <button
          data-testid="ready"
          disabled={ctx.loading}
          onClick={() => { box.ctx = ctx; }}
        >
          {String(!ctx.loading)}
        </button>
      );
    }

    const { getByTestId } = render(<VehicleHoldProvider><Capture /></VehicleHoldProvider>);
    await waitFor(() => expect(getByTestId('ready').textContent).toBe('true'));
    getByTestId('ready').click();
    const ctxRef = box.ctx!;

    expect(ctxRef.getVehicle('v-1')?.id).toBe('v-1');
    expect(ctxRef.getVehicle('v-2')).toBeUndefined();
    expect(ctxRef.getVehicleByUnit('u2')).toBeUndefined();
    expect(ctxRef.getAnyVehicle('v-2')?.id).toBe('v-2');
    expect(ctxRef.getActiveHold('v-1')?.id).toBe('h-1');

    const holdsCopy = ctxRef.getHoldsForVehicle('v-1');
    holdsCopy.reverse();
    holdsCopy.pop();
    expect(ctxRef.getHoldsForVehicle('v-1').map(h => h.id)).toEqual(['h-1', 'h-2']);
  });
});
