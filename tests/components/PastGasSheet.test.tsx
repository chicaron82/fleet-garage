// ⛽ A past gas sheet, entered on its own day, with the photo pinned (src/components/my-shift/PastGasSheet.tsx,
// migration 168). Aaron, 2026-11-09: *"I select a date and whatever I enter would write to that date"*, and of the
// pinned photo: *"that sounds bougie AF!!"*.
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { sheetDayBounds, winnipegDay } from '../../src/lib/sheetDay';

const { rpc } = vi.hoisted(() => ({
  rpc: vi.fn(async (_fn: string, _args: Record<string, unknown>) => ({ data: { status: 'saved', reading_id: 11, sighting_id: 22, current: false, kept: { km: 48350, at: '2026-11-09T19:00:00Z' } } as unknown, error: null as unknown })),
}));
// The car's readings around the sheet day: `lt` alone asks for the one before, `gte` alone for the one after, and both
// (gte the day's start, lt its end) for the readings ON the day (docs/ticket-sheet-card-shows-the-days-own-reading.md).
type Reading = { km: number; read_at: string };
const near = vi.hoisted(() => ({ before: null as null | Reading, after: null as null | Reading, day: [] as Reading[] }));
const readings = () => {
  let lt = false, gte = false;
  const q = {
    select: () => q, eq: () => q, is: () => q, order: () => q,
    lt: () => { lt = true; return q; }, gte: () => { gte = true; return q; },
    limit: async () => {
      if (lt && gte) return { data: near.day, error: null };
      const one = lt ? near.before : near.after;
      return { data: one ? [one] : [], error: null };
    },
  };
  return q;
};
vi.mock('../../src/lib/supabase', () => ({ supabase: { rpc: (fn: string, a: Record<string, unknown>) => rpc(fn, a), from: () => readings() } }));
// FG's one typed lookup searches the fleet; it answers with the cars he can pick.
const { searchVehicles } = vi.hoisted(() => ({ searchVehicles: vi.fn() }));
vi.mock('../../src/lib/ev-detection', () => ({ searchVehicles }));
vi.mock('../../src/context/AuthContext', () => ({ useAuth: () => ({ user: { id: 'u1', name: 'Aaron Sauddin', branchId: 'YWG' } }) }));
const car = (id: string, plate: string, unit: string, archivedAt: string | null = null) =>
  ({ id, licensePlate: plate, unitNumber: unit, make: 'Nissan', model: 'Versa', year: 2025, archivedAt });
vi.mock('../../src/context/VehicleHoldContext', () => ({
  useVehicleHoldContext: () => ({ vehicles: [car('v1', 'LUR247', '5427752'), car('v2', 'LUR273', '5427760')], archivedVehicles: [] }),
}));

import { PastGasSheet } from '../../src/components/my-shift/PastGasSheet';

const hit = (plate: string, unit: string) => ({ license_plate: plate, unit_number: unit, make: 'Nissan', model: 'Versa', year: 2025, color: 'Grey', is_hybrid: false, is_tesla: false });
beforeEach(() => {
  near.before = null; near.after = null; near.day = [];
  rpc.mockClear();
  searchVehicles.mockReset();
  searchVehicles.mockImplementation(async (q: string) => ({
    matches: [hit('LUR247', '5427752'), hit('LUR273', '5427760')].filter(c => c.license_plate.includes(q.toUpperCase().replace(/\s/g, '')) || c.unit_number.includes(q)),
    failed: false,
  }));
});

function open() {
  render(<PastGasSheet />);
  fireEvent.click(screen.getByTestId('past-gas-sheet-card'));
}
/** He types part of a plate, picks the suggestion, then types the odo: the way every FG lookup works. */
async function typeRow(partial: string, plate: string, odo: string) {
  fireEvent.change(screen.getByLabelText(/Look up a vehicle/), { target: { value: partial } });
  fireEvent.mouseDown(await screen.findByText(plate));
  fireEvent.click(await screen.findByText(plate));
  await screen.findByTestId('sheet-car');
  fireEvent.change(screen.getByLabelText('Odo'), { target: { value: odo } });
}

describe('⭐ Past gas sheet', () => {
  it('⭐ a section of My Shift that opens in place, like the key audit, and keeps its rows when folded', async () => {
    render(<PastGasSheet />);
    expect(screen.queryByRole('dialog')).toBeNull();
    const head = screen.getByTestId('past-gas-sheet-card');
    expect(head).toHaveAttribute('aria-expanded', 'false');
    fireEvent.click(head);
    expect(head).toHaveAttribute('aria-expanded', 'true');
    await typeRow('LUR24', 'LUR247', '48100');
    fireEvent.click(screen.getByRole('button', { name: /^Save to/ }));
    await screen.findByText(/Kept the newer/);
    expect(head).toHaveTextContent('1 saved');
    fireEvent.click(head);
    fireEvent.click(head);
    expect(screen.getByText(/Kept the newer/)).toBeInTheDocument();
  });

  it('opens on yesterday, and today is the latest day it takes', () => {
    open();
    const date = screen.getByLabelText(/Sheet date/i, { selector: 'input' }) as HTMLInputElement;
    const today = winnipegDay(Date.now());
    expect(date.max).toBe(today);
    expect(date.value < today).toBe(true);
  });

  it('⭐ a row writes to the SHEET\'s day: its bounds, its noon, him as the one who saw it', async () => {
    open();
    const date = screen.getByLabelText(/Sheet date/i, { selector: 'input' });
    fireEvent.change(date, { target: { value: '2026-11-07' } });
    // ⭐ A partial plate suggests the car, as every other FG lookup does (his first real use typed one and got nothing).
    await typeRow('lur 24', 'LUR247', '48,100');
    expect(screen.getByTestId('sheet-car')).toHaveTextContent('LUR247');
    fireEvent.click(screen.getByRole('button', { name: /^Save to/ }));
    const b = sheetDayBounds('2026-11-07');
    await waitFor(() => expect(rpc).toHaveBeenCalledWith('record_sheet_odometer', {
      p_vehicle: 'v1', p_km: 48100, p_read_at: b.readAt, p_day_start: b.start, p_day_end: b.end,
      p_by_id: 'u1', p_by_name: 'Aaron Sauddin', p_branch: 'YWG', p_force: false,
    }));
    expect(await screen.findByText(/Kept the newer 48,350/)).toBeInTheDocument();
    // Ready for the next row: a fresh, empty lookup, and the odo cleared.
    expect((screen.getByLabelText(/Look up a vehicle/) as HTMLInputElement).value).toBe('');
    expect((screen.getByLabelText('Odo') as HTMLInputElement).value).toBe('');
  });

  it('⭐ Undo takes the row back with its visit', async () => {
    open();
    await typeRow('LUR247', 'LUR247', '48100');
    fireEvent.click(screen.getByRole('button', { name: /^Save to/ }));
    fireEvent.click(await screen.findByRole('button', { name: 'Undo' }));
    await waitFor(() => expect(rpc).toHaveBeenCalledWith('undo_sheet_odometer', { p_reading: 11, p_sighting: 22 }));
    expect(await screen.findByText('Taken back')).toBeInTheDocument();
  });

  it('⭐ a row that doesn\'t fit is written nowhere, says why, and Save anyway sends it forced', async () => {
    rpc.mockResolvedValueOnce({ data: { status: 'conflict', before: { km: 49000, at: '2026-11-02T18:00:00Z' }, after: null }, error: null });
    open();
    await typeRow('LUR247', 'LUR247', '4810');
    fireEvent.click(screen.getByRole('button', { name: /^Save to/ }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/read 49,000, higher than this/);
    fireEvent.click(screen.getByRole('button', { name: 'Save anyway' }));
    await waitFor(() => expect(rpc).toHaveBeenLastCalledWith('record_sheet_odometer', expect.objectContaining({ p_km: 4810, p_force: true })));
  });

  // ⭐ Migration 170 on the sheet (Aaron, 2026-11-14: *"a way to undo the incorrect odo so yesterday's can be entered"*).
  // Shipped in 005ee57c with only its words tested; /reflect 94 added these.
  it('⭐ the wrong reading in the way is taken back, then the row saves UNforced', async () => {
    const before = { km: 49000, at: '2026-11-02T18:00:00Z' };
    rpc.mockResolvedValueOnce({ data: { status: 'conflict', before, after: null }, error: null });
    rpc.mockResolvedValueOnce({ data: { status: 'taken_back', km: 48000, at: '2026-10-30T18:00:00Z' }, error: null });
    open();
    await typeRow('LUR247', 'LUR247', '48100');
    fireEvent.click(screen.getByRole('button', { name: /^Save to/ }));
    fireEvent.click(await screen.findByRole('button', { name: /49,000 is the wrong one: take it back and save this/ }));
    await waitFor(() => expect(rpc).toHaveBeenCalledWith('take_back_odometer', { p_vehicle: 'v1', p_km: 49000, p_at: before.at }));
    await waitFor(() => expect(rpc).toHaveBeenLastCalledWith('record_sheet_odometer', expect.objectContaining({ p_km: 48100, p_force: false })));
  });

  it('a take-back FG refuses saves nothing, and says why under the row', async () => {
    rpc.mockResolvedValueOnce({ data: { status: 'conflict', before: { km: 49000, at: '2026-11-02T18:00:00Z' }, after: null }, error: null });
    rpc.mockResolvedValueOnce({ data: { status: 'not_current' }, error: null });
    open();
    await typeRow('LUR247', 'LUR247', '48100');
    fireEvent.click(screen.getByRole('button', { name: /^Save to/ }));
    fireEvent.click(await screen.findByRole('button', { name: /is the wrong one/ }));
    expect(await screen.findByText('The odo changed since. Nothing was taken back.')).toBeInTheDocument();
    expect(rpc.mock.calls.filter(c => c[0] === 'record_sheet_odometer')).toHaveLength(1);
  });

  it('a reading AFTER the sheet day too: no take-back offered (the one before is not the newest, so it cannot be reached)', async () => {
    rpc.mockResolvedValueOnce({ data: { status: 'conflict', before: { km: 49000, at: '2026-11-02T18:00:00Z' }, after: { km: 47000, at: '2026-11-12T18:00:00Z' } }, error: null });
    open();
    await typeRow('LUR247', 'LUR247', '48100');
    fireEvent.click(screen.getByRole('button', { name: /^Save to/ }));
    await screen.findByRole('button', { name: 'Save anyway' });
    expect(screen.queryByRole('button', { name: /is the wrong one/ })).toBeNull();
  });

  it('⭐ the picked car shows its readings either side of the sheet day, and how the odo fits', async () => {
    near.before = { km: 48000, read_at: '2026-11-05T18:00:00Z' };
    near.after = { km: 48350, read_at: '2026-11-09T18:00:00Z' };
    open();
    await typeRow('LUR24', 'LUR247', '48,100');
    const n = await screen.findByTestId('sheet-neighbours');
    expect(n).toHaveTextContent('48,000');
    expect(n).toHaveTextContent('48,350');
    expect(screen.getByTestId('sheet-fit')).toHaveTextContent('Fits: +100 km');
    expect(screen.getByRole('button', { name: /^Save to/ })).toBeEnabled();
  });

  // Aaron, 2026-12-05: *"when i put in MCN131, the after says "none of file" but when i enter it in. the log shows
  // "already in FG" ... shouldn't the after also tell me its already been entered for the date?"*
  it('⭐ a reading already ON the sheet day shows on the card, and typing it says "Already in" before Save', async () => {
    near.before = { km: 15037, read_at: '2026-12-01T02:47:36Z' };
    near.day = [{ km: 15122, read_at: '2026-12-04T19:51:37Z' }];
    open();
    await typeRow('LUR24', 'LUR247', '15,122');
    const n = await screen.findByTestId('sheet-neighbours');
    expect(n).toHaveTextContent('That day');
    expect(n).toHaveTextContent('15,122 · already in');
    expect(screen.getByTestId('sheet-fit')).toHaveTextContent('Already in for Fri, Dec 4');
  });

  it('a different odo on a day that already has one: the day\'s reading shows, and the usual fit speaks', async () => {
    near.before = { km: 15037, read_at: '2026-12-01T02:47:36Z' };
    near.day = [{ km: 15122, read_at: '2026-12-04T19:51:37Z' }];
    open();
    await typeRow('LUR24', 'LUR247', '15100');
    expect(await screen.findByTestId('sheet-neighbours')).toHaveTextContent('15,122 · already in');
    expect(screen.getByTestId('sheet-fit')).toHaveTextContent('Fits: +63 km');
  });

  it('no reading on the day: no "That day" line at all', async () => {
    near.before = { km: 48000, read_at: '2026-11-05T18:00:00Z' };
    open();
    await typeRow('LUR24', 'LUR247', '48100');
    expect(await screen.findByTestId('sheet-neighbours')).not.toHaveTextContent('That day');
  });

  it('⭐ his guard: higher than the later reading holds Save, and "save anyway" sends it forced', async () => {
    near.after = { km: 11245, read_at: '2026-11-09T18:00:00Z' };
    open();
    await typeRow('LUR24', 'LUR247', '54387');
    expect(await screen.findByRole('alert')).toHaveTextContent(/Higher than .*11,245/);
    expect(screen.getByRole('button', { name: /^Save to/ })).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: /save anyway/ }));
    await waitFor(() => expect(rpc).toHaveBeenCalledWith('record_sheet_odometer', expect.objectContaining({ p_km: 54387, p_force: true })));
  });

  it('lower than the reading before is held too', async () => {
    near.before = { km: 26425, read_at: '2026-10-25T18:00:00Z' };
    open();
    await typeRow('LUR24', 'LUR247', '20128');
    expect(await screen.findByRole('alert')).toHaveTextContent(/Lower than .*26,425/);
    expect(screen.getByRole('button', { name: /^Save to/ })).toBeDisabled();
  });

  it('⭐ a unit number finds the car too', async () => {
    open();
    await typeRow('5427760', 'LUR273', '15430');
    fireEvent.click(screen.getByRole('button', { name: /^Save to/ }));
    await waitFor(() => expect(rpc).toHaveBeenCalledWith('record_sheet_odometer', expect.objectContaining({ p_vehicle: 'v2', p_km: 15430 })));
  });

  it('no car picked, or an odo that is not one: Save stays off; Change goes back to the lookup', async () => {
    open();
    fireEvent.change(screen.getByLabelText('Odo'), { target: { value: '48100' } });
    expect(screen.getByRole('button', { name: /^Save to/ })).toBeDisabled();
    await typeRow('LUR2', 'LUR247', '48.1');
    expect(screen.getByRole('button', { name: /^Save to/ })).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: 'Change' }));
    expect(screen.getByLabelText(/Look up a vehicle/)).toBeInTheDocument();
  });

  it('a row that could not reach FG offers Try again', async () => {
    rpc.mockResolvedValueOnce({ data: null, error: { message: 'offline' } });
    open();
    await typeRow('LUR247', 'LUR247', '48100');
    fireEvent.click(screen.getByRole('button', { name: /^Save to/ }));
    fireEvent.click(await screen.findByRole('button', { name: 'Try again' }));
    await waitFor(() => expect(rpc).toHaveBeenCalledTimes(2));
  });

  it('⭐ the photo pins above the rows, from the phone only, and zooms', () => {
    const made = vi.fn(() => 'blob:sheet');
    vi.stubGlobal('URL', { ...URL, createObjectURL: made, revokeObjectURL: vi.fn() });
    open();
    fireEvent.change(screen.getByLabelText('Sheet photo'), { target: { files: [new File(['x'], 'sat.jpg', { type: 'image/jpeg' })] } });
    const img = screen.getByAltText('The gas sheet') as HTMLImageElement;
    expect(img.src).toBe('blob:sheet');
    expect(rpc).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Zoom' }));
    expect(img.className).toContain('w-[250%]');
    vi.unstubAllGlobals();
  });
});
