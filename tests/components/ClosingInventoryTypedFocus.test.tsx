// After a TYPED car, the plate box takes the cursor back (docs/ticket-inventory-typed-plate-keeps-focus.md). Aaron,
// 2026-12-05: *"when i'm entering the plate here, and then log it. i can continue entering another plate for the next.
// but for closing inventory, i have to re-select the field in order to enter in the next"*.
// The section's hooks are stubbed; the lookup is a plain input that honours `autoFocus` the way VehicleLookup's does
// (it hands the prop straight to its <input>), so the test reads where the cursor really is.
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import type { Vehicle } from '../../src/types';

const CAR = { id: 'v1', licensePlate: 'LUR490', unitNumber: '5429001', make: 'Kia', model: 'Seltos', year: 2025, color: 'Blue', status: 'CLEAR', branchId: 'YWG' } as unknown as Vehicle;
let scanState: unknown = null;
const commit = vi.fn();

vi.mock('../../src/context/AuthContext', () => ({ useAuth: () => ({ user: { id: 'u1', branchId: 'YWG', name: 'Aaron' } }) }));
vi.mock('../../src/context/VehicleHoldContext', () => ({
  useVehicleHoldContext: () => ({ getActiveHolds: () => [], vehicles: [CAR], addVehicle: vi.fn(), updateVehicleFields: vi.fn(), attachKeytagPhotoIfMissing: vi.fn() }),
}));
vi.mock('../../src/hooks/useRegisterOnScan', () => ({ useRegisterOnScan: () => ({ registerToast: null, handleScanRead: vi.fn() }) }));
vi.mock('../../src/hooks/useKeytagScan', () => ({
  useKeytagScan: () => ({ scan: scanState, scanPhoto: vi.fn(), reading: false, reset: () => { scanState = null; }, nonce: 0 }),
}));
vi.mock('../../src/hooks/usePhotoIntake', () => ({ usePhotoIntake: () => ({ photoError: null, takeOne: vi.fn() }) }));
vi.mock('../../src/hooks/useShareText', () => ({ useShareText: () => ({ copied: false, share: vi.fn() }) }));
vi.mock('../../src/hooks/useErinFromInventory', () => ({ useErinFromInventory: () => ({ note: null, syncErin: vi.fn(), clearNote: vi.fn() }) }));
vi.mock('../../src/hooks/useClosingInventory', () => ({
  useClosingInventory: () => ({
    entries: [], tally: [], counts: { total: 0, byStatus: { A: 0, D: 0, B: 0, M: 0, F: 0 } }, carriedStatus: 'D', carriedRow: '',
    addScan: (v: Vehicle) => ({ entry: { id: `e-${v.licensePlate}`, at: 1, vehicleId: v.id, plate: v.licensePlate, unitNumber: v.unitNumber, owningArea: null, rentalClass: null, status: 'D', row: '', note: '' }, why: null, suggestedRow: null }),
    addTag: vi.fn(), commit, updateAt: vi.fn(), removeAt: vi.fn(), undoLast: vi.fn(), clear: vi.fn(),
  }),
}));
vi.mock('../../src/components/shared/VehicleLookup', () => ({
  VehicleLookup: ({ autoFocus, onPick }: { autoFocus?: boolean; onPick: (c: { typed: string }) => void }) => (
    <input aria-label="Plate or unit" autoFocus={autoFocus}
      onKeyDown={e => { if (e.key === 'Enter') onPick({ typed: (e.target as HTMLInputElement).value }); }} />
  ),
}));
vi.mock('../../src/components/my-shift/ClosingInventorySheet', () => ({ ClosingInventorySheet: () => null }));
vi.mock('../../src/components/my-shift/ClosingInventoryStrip', () => ({ ClosingInventoryStrip: () => null }));
vi.mock('../../src/components/scan-router/KeytagReplateOffer', () => ({ KeytagReplateOffer: () => null }));

const { ClosingInventorySection } = await import('../../src/components/my-shift/ClosingInventorySection');

function open() {
  render(<ClosingInventorySection />);
  fireEvent.click(screen.getByRole('button', { name: /Closing Inventory/ }));
}

beforeEach(() => { scanState = null; commit.mockClear(); });

describe('Closing inventory: the plate box after a car', () => {
  it('⭐ a typed car, added: the plate box has the cursor back for the next one', () => {
    open();
    const box = screen.getByLabelText('Plate or unit');
    expect(document.activeElement).not.toBe(box);   // opening the section never grabs the keyboard
    fireEvent.change(box, { target: { value: 'LUR490' } });
    fireEvent.keyDown(box, { key: 'Enter' });
    fireEvent.click(screen.getByRole('button', { name: 'Add to sheet' }));
    expect(commit).toHaveBeenCalledTimes(1);
    expect(document.activeElement).toBe(screen.getByLabelText('Plate or unit'));
  });

  it('a typed car, skipped: the cursor comes back too', () => {
    open();
    const box = screen.getByLabelText('Plate or unit');
    fireEvent.change(box, { target: { value: 'LUR490' } });
    fireEvent.keyDown(box, { key: 'Enter' });
    fireEvent.click(screen.getByRole('button', { name: 'Skip' }));
    expect(document.activeElement).toBe(screen.getByLabelText('Plate or unit'));
  });

  it('⭐ a scanned car, added: the box stays put, so no keyboard pops over Scan', () => {
    scanState = { result: { vehicle: CAR, plate: 'LUR490' }, read: {} };
    open();
    fireEvent.click(screen.getByRole('button', { name: 'Add to sheet' }));
    expect(commit).toHaveBeenCalledTimes(1);
    expect(document.activeElement).not.toBe(screen.getByLabelText('Plate or unit'));
  });
});
