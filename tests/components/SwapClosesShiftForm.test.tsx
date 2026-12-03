// A swap or give-away that succeeds closes the edit form that opened it (docs/ticket-swap-leaves-stale-shift-form.md).
// Aaron, 2026-12-03: "rohan and vlad traded today ... but both show as 18:00 to 22:00". The give-away was right in the
// database (Vladimir 23:17:21.549389, its clock); 6 s later the edit form still open under the sheet saved Rohan's old
// closing 18:00–22:00 back over it (23:17:27.766, a client clock).
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import type { ShiftWithUser } from '../../src/types';

const mk = (over: Partial<ShiftWithUser>): ShiftWithUser => ({
  id: 'x', userId: 'u', date: '2026-12-03', shiftType: 'closing', startTime: '18:00', endTime: '22:00',
  createdAt: '', updatedAt: '', branchId: 'YWG', user: { name: 'Ghost', role: 'VSA' }, ...over,
});
const rohan = mk({ id: 'r', userId: 'ur', user: { name: 'Rohan', role: 'VSA' } });
const vlad = mk({ id: 'v', userId: 'uv', shiftType: 'day-off', startTime: undefined, endTime: undefined, user: { name: 'Vladimir', role: 'VSA' } });

const updateShift = vi.fn(async () => {});
const swap = vi.fn(async () => {});
const giveAway = vi.fn(async () => {});
vi.mock('../../src/context/ScheduleContext', () => ({
  useSchedule: () => ({ createShift: vi.fn(), updateShift, deleteShift: vi.fn(), isPeakSeason: false, shifts: [rohan, vlad], refresh: vi.fn() }),
}));
vi.mock('../../src/context/AuthContext', () => ({
  useAuth: () => ({ user: { id: 'me', role: 'VSA', branchId: 'YWG' }, activeBranch: 'YWG' }),
}));
vi.mock('../../src/hooks/useTeamMembers', () => ({
  useTeamMembers: () => [
    { id: 'ur', name: 'Rohan', role: 'VSA', branchId: 'YWG', rosterOnly: true },
    { id: 'uv', name: 'Vladimir', role: 'VSA', branchId: 'YWG', rosterOnly: true },
  ],
}));
vi.mock('../../src/components/schedule/useShiftSwap', () => ({ useShiftSwap: () => ({ swap, giveAway, busy: false }) }));

const { ShiftForm } = await import('../../src/components/schedule/ShiftForm');

beforeEach(() => { updateShift.mockClear(); swap.mockReset(); giveAway.mockReset(); swap.mockResolvedValue(undefined); giveAway.mockResolvedValue(undefined); });

const openSwap = () => fireEvent.click(screen.getByRole('button', { name: /Swap \/ give away/ }));

describe('⭐ a swap that went through closes the form under it', () => {
  it("Rohan → Vladimir, give-away: the form closes, and Rohan's old shift is never saved back", async () => {
    const onClose = vi.fn();
    render(<ShiftForm mode="edit" initial={rohan} onClose={onClose} />);
    openSwap();
    fireEvent.click(screen.getByRole('button', { name: 'Give away' }));
    fireEvent.click(screen.getByRole('button', { name: /Vladimir/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Confirm give-away' }));
    await waitFor(() => expect(giveAway).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
    expect(updateShift).not.toHaveBeenCalled();
  });

  it('a two-way swap closes it too', async () => {
    const onClose = vi.fn();
    render(<ShiftForm mode="edit" initial={rohan} onClose={onClose} />);
    openSwap();
    fireEvent.click(screen.getByRole('button', { name: /Vladimir/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Confirm swap' }));
    await waitFor(() => expect(swap).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
  });

  it('× on the sheet goes back to the form, still open', () => {
    const onClose = vi.fn();
    render(<ShiftForm mode="edit" initial={rohan} onClose={onClose} />);
    openSwap();
    fireEvent.click(screen.getAllByRole('button', { name: 'Close' })[0]!);
    expect(onClose).not.toHaveBeenCalled();
    expect(screen.queryByText('Swap / Give Away')).toBeNull();
    expect(screen.getByRole('button', { name: /Swap \/ give away/ })).toBeInTheDocument();
  });

  it('a swap that failed closes nothing: he can retry', async () => {
    swap.mockRejectedValue(new Error('rpc down'));
    const onClose = vi.fn();
    const swallow = (e: PromiseRejectionEvent | Error) => { (e as PromiseRejectionEvent).preventDefault?.(); };
    window.addEventListener('unhandledrejection', swallow as EventListener);
    render(<ShiftForm mode="edit" initial={rohan} onClose={onClose} />);
    openSwap();
    fireEvent.click(screen.getByRole('button', { name: /Vladimir/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Confirm swap' }));
    await waitFor(() => expect(swap).toHaveBeenCalledTimes(1));
    await new Promise(r => setTimeout(r, 50));
    expect(onClose).not.toHaveBeenCalled();
    expect(screen.getByText('Swap / Give Away')).toBeInTheDocument();
    window.removeEventListener('unhandledrejection', swallow as EventListener);
  });
});
