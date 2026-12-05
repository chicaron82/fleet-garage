import { renderHook } from '@testing-library/react';
import { vi, describe, it, expect, beforeEach } from 'vitest';

// Mock the write modules so we don't touch supabase/env — we're testing the hook's
// batch/error contract, not the DB.
vi.mock('../../src/lib/vsaTripWrite', () => ({ writeOrEnqueue: vi.fn() }));
vi.mock('../../src/lib/addWhiteboardReminder', () => ({ addWhiteboardReminder: vi.fn() }));
vi.mock('../../src/hooks/overflowMarksBay', () => ({ markOverflowOnBay: vi.fn() }));

import { useProposalConfirm } from '../../src/hooks/useProposalConfirm';
import { writeOrEnqueue } from '../../src/lib/vsaTripWrite';
import { markOverflowOnBay } from '../../src/hooks/overflowMarksBay';
import type { OverflowLogProposal } from '../../api/_lib/overflowProposal';
import type { HoldProposal, RegisterHoldProposal } from '../../api/_lib/holdProposal';

const mockWrite = vi.mocked(writeOrEnqueue);

// deps are passed in (the hook uses `import type` for context, so no provider needed).
const deps = {
  user: { id: 'u1', branchId: 'YWG', name: 'Aaron', role: 'VSA' },
  messages: [],
  addHold: vi.fn(),
  addVehicle: vi.fn(),
  setCoverPhoto: vi.fn(),
  addLostFoundItem: vi.fn(),
  effieMemory: { add: vi.fn() },
  onNavigate: vi.fn(),
  setOpen: vi.fn(),
} as unknown as Parameters<typeof useProposalConfirm>[0];

const overflow = (): OverflowLogProposal => ({
  kind: 'overflow_log',
  destination: 'AV Flight',
  vehicles: [
    { plate: 'LFJ379', unit: null, label: 'LFJ379', unresolved: false },
    { plate: 'LUR175', unit: null, label: 'LUR175', unresolved: false },
  ],
});

describe('useProposalConfirm — overflow_log branch', () => {
  beforeEach(() => mockWrite.mockReset());

  it('logs exactly one trip per vehicle in the batch', async () => {
    mockWrite.mockResolvedValue({ ok: true });
    const { result } = renderHook(() => useProposalConfirm(deps));
    await result.current(overflow());
    expect(mockWrite).toHaveBeenCalledTimes(2);
    expect(mockWrite).toHaveBeenCalledWith('insert', expect.objectContaining({ arrive_location: 'AV Flight', one_way: true }));
  });

  // docs/ticket-overflow-send-marks-the-bay-log.md. Aaron, 2026-12-04: *"mark them as sent with note in the log where they went"*.
  it('⭐ each saved send marks its Clean on today\'s list ✈, with the spot', async () => {
    vi.mocked(markOverflowOnBay).mockClear();
    mockWrite.mockResolvedValue({ ok: true });
    const { result } = renderHook(() => useProposalConfirm(deps));
    await result.current(overflow());
    expect(vi.mocked(markOverflowOnBay).mock.calls.map(c => [c[0], c[1]])).toEqual([['LFJ379', 'AV Flight'], ['LUR175', 'AV Flight']]);
  });

  it('a send that did not save marks nothing', async () => {
    vi.mocked(markOverflowOnBay).mockClear();
    mockWrite.mockResolvedValueOnce({ ok: false }).mockResolvedValueOnce({ ok: true });
    const { result } = renderHook(() => useProposalConfirm(deps));
    await expect(result.current(overflow())).rejects.toThrow(/could not log/i);
    expect(vi.mocked(markOverflowOnBay).mock.calls.map(c => c[0])).toEqual(['LUR175']);
  });

  it('throws when any write in the batch fails, so the card surfaces the error', async () => {
    mockWrite.mockResolvedValueOnce({ ok: true }).mockResolvedValueOnce({ ok: false });
    const { result } = renderHook(() => useProposalConfirm(deps));
    await expect(result.current(overflow())).rejects.toThrow(/could not log/i);
  });

  // ⚠️⚠️ `photoIndex` was set by the executor and read by NOTHING until 2026-09-10, so the tag FG
  // had just read to identify each car never reached the car. The index points into exactly the
  // prompting turn's photos — which is what photosForProposalConfirm hands this kind.
  it('attaches each read tag photo, by its photoIndex, to the car it resolved', async () => {
    mockWrite.mockResolvedValue({ ok: true });
    const attachKeytagPhotoIfMissing = vi.fn().mockResolvedValue(undefined);
    const fleet = [
      { id: 'veh-379', licensePlate: 'LFJ379', unitNumber: '5420379', make: 'Kia', model: 'Seltos', year: 2025, color: 'Black', rentalClass: 'B5', status: 'CLEAR' },
      { id: 'veh-175', licensePlate: 'LUR175', unitNumber: '5420175', make: 'Nissan', model: 'Kicks', year: 2026, color: 'White', rentalClass: 'B5', status: 'CLEAR' },
    ];
    const { result } = renderHook(() => useProposalConfirm({
      ...deps, attachKeytagPhotoIfMissing, vehicles: fleet,
    } as unknown as Parameters<typeof useProposalConfirm>[0]));
    await result.current({
      kind: 'overflow_log',
      destination: 'AV Flight',
      vehicles: [
        // Photographed second in the turn → index 1. Order in the list is not the photo order.
        { plate: 'LFJ379', unit: '5420379', label: 'Unit 5420379', unresolved: false, read: { plate: 'LFJ379' }, photoIndex: 1 },
        // Typed, not photographed — no index, so nothing may be attached to it.
        { plate: 'LUR175', unit: '5420175', label: 'Unit 5420175', unresolved: false },
      ],
    } as unknown as OverflowLogProposal, undefined, ['tag-A', 'tag-B']);
    expect(attachKeytagPhotoIfMissing).toHaveBeenCalledTimes(1);
    expect(attachKeytagPhotoIfMissing).toHaveBeenCalledWith('veh-379', 'tag-B');
    expect(mockWrite).toHaveBeenCalledTimes(2);   // the sends still log
  });
});

describe('useProposalConfirm — register_vehicle branch', () => {
  it('registers a new-to-fleet vehicle with NO hold', async () => {
    const addVehicle = vi.fn().mockResolvedValue('veh-1');
    const addHold = vi.fn();
    const { result } = renderHook(() =>
      useProposalConfirm({ ...deps, addVehicle, addHold } as unknown as Parameters<typeof useProposalConfirm>[0]),
    );
    await result.current({
      kind: 'register_vehicle',
      isTesla: false,
      newVehicle: { unitNumber: '5427620', plate: 'LJF723', make: 'Kia', model: 'Sportage Hybrid', year: 2026, color: 'Gray' },
    });
    expect(addVehicle).toHaveBeenCalledWith(
      // status CLEAR is load-bearing: no hold is added, so it must NOT default to HELD.
      // A non-Tesla leaves the EV-asset fields null (unknown) — the card never asked.
      expect.objectContaining({ licensePlate: 'LJF723', make: 'Kia', model: 'Sportage Hybrid', isTesla: false, status: 'CLEAR', hasMobileCable: null, hasJ1772Adapter: null }),
    );
    expect(addHold).not.toHaveBeenCalled();
  });

  it('threads the tapped Tesla asset choice into addVehicle', async () => {
    const addVehicle = vi.fn().mockResolvedValue('veh-2');
    const addHold = vi.fn();
    const { result } = renderHook(() =>
      useProposalConfirm({ ...deps, addVehicle, addHold } as unknown as Parameters<typeof useProposalConfirm>[0]),
    );
    // Cable present, adapter missing — the presence the operator tapped on the card.
    await result.current(
      {
        kind: 'register_vehicle',
        isTesla: true,
        newVehicle: { unitNumber: '5421', plate: 'HFE872', make: 'Tesla', model: 'Model 3', year: 2024, color: 'White' },
      },
      { cable: true, adapter: false },
    );
    expect(addVehicle).toHaveBeenCalledWith(
      expect.objectContaining({ licensePlate: 'HFE872', isTesla: true, status: 'CLEAR', hasMobileCable: true, hasJ1772Adapter: false }),
    );
    expect(addHold).not.toHaveBeenCalled();
  });
});

describe('useProposalConfirm — hold provenance', () => {
  it('stamps an Effie-written hold with flaggedSource "effie"', async () => {
    const addHold = vi.fn().mockResolvedValue(undefined);
    const { result } = renderHook(() =>
      useProposalConfirm({ ...deps, addHold } as unknown as Parameters<typeof useProposalConfirm>[0]),
    );
    const hold: HoldProposal = {
      kind: 'hold',
      vehicle: { vehicleId: 'veh-1', plate: 'LUR187', label: 'Unit 1234' },
      holdType: 'damage',
      damageDescription: 'bumper scuff',
    };
    await result.current(hold);
    // 10th positional arg = flaggedSource — Effie-origin so the record shows "· via Effie".
    expect(addHold).toHaveBeenCalledWith('veh-1', 'bumper scuff', '', 'u1', undefined, ['damage'], undefined, undefined, undefined, 'effie');
  });

  it('attaches + pins the scoped damage photo on a register-and-hold (drop-n-go)', async () => {
    // The scoped photo the caller passes IS the damage evidence (photosForProposal already
    // dropped any earlier keytag turn). It must land on the new vehicle's hold + be pinned as
    // the cover — same as the plain-hold path. Regression guard for the log-damage drop-n-go
    // (the Camry LUR318 registered via Effie whose scrape photo never attached, 2026-07-15).
    const addHold = vi.fn().mockResolvedValue({ photoUrls: ['https://cdn/damage.jpg'] });
    const addVehicle = vi.fn().mockResolvedValue('veh-9');
    const setCoverPhoto = vi.fn().mockResolvedValue(undefined);
    const { result } = renderHook(() =>
      useProposalConfirm({
        ...deps,
        addVehicle,
        addHold,
        setCoverPhoto,
      } as unknown as Parameters<typeof useProposalConfirm>[0]),
    );
    const proposal: RegisterHoldProposal = {
      kind: 'register_and_hold',
      newVehicle: { unitNumber: '5422183', plate: 'LUR318', make: 'Toyota', model: 'Camry SE', year: 2026, color: 'White' },
      holdType: 'damage',
      damageDescription: 'Scrape/scuff on the rear driver-side quarter panel',
    };
    await result.current(proposal, undefined, ['data:image/jpeg;base64,DAMAGE']);
    // 5th arg (photos) = the scoped damage photo — attached to the hold on the new vehicle.
    expect(addHold).toHaveBeenCalledWith('veh-9', 'Scrape/scuff on the rear driver-side quarter panel', '', 'u1', ['data:image/jpeg;base64,DAMAGE'], ['damage'], undefined, undefined, undefined, 'effie');
    // And the returned upload URL is pinned as the new vehicle's cover.
    expect(setCoverPhoto).toHaveBeenCalledWith('veh-9', 'https://cdn/damage.jpg');
  });

  it('attaches no photo on a register-and-hold when none was dropped', async () => {
    const addHold = vi.fn().mockResolvedValue(undefined);
    const addVehicle = vi.fn().mockResolvedValue('veh-9');
    const setCoverPhoto = vi.fn();
    const { result } = renderHook(() =>
      useProposalConfirm({
        ...deps,
        addVehicle,
        addHold,
        setCoverPhoto,
      } as unknown as Parameters<typeof useProposalConfirm>[0]),
    );
    const proposal: RegisterHoldProposal = {
      kind: 'register_and_hold',
      newVehicle: { unitNumber: '5424460', plate: 'LUR195', make: 'Nissan', model: 'Kicks', year: 2025, color: 'Black' },
      holdType: 'mechanical',
      damageDescription: 'PM (preventive maintenance)',
    };
    await result.current(proposal);
    // No dropped photo → 5th arg undefined, and nothing pinned.
    expect(addHold).toHaveBeenCalledWith('veh-9', 'PM (preventive maintenance)', '', 'u1', undefined, ['mechanical'], undefined, undefined, undefined, 'effie');
    expect(setCoverPhoto).not.toHaveBeenCalled();
  });
});
