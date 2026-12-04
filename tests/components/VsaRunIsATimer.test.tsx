// The VSA run is a timer, and the log is where its story goes (docs/ticket-vsa-run-is-a-timer.md). Aaron, 2026-12-03:
// *"what if we made the VSA movement log simpler, just being a timer that starts and ends. so don't need queue at
// departure and arrival"*, then *"what if we made the log editable. and that's where i can change the authorization and
// add reason (if there's an extended delay)"*. His last 30 days: queue filled on 0 of 25 runs; Personal on 24.
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { TripInTransit } from '../../src/components/movement/TripInTransit';
import { TripList } from '../../src/components/movement/TripList';
import type { TripRun } from '../../src/data/trips';

const run = (over: Partial<TripRun> = {}): TripRun => ({
  id: 'trip-1796301776988', vehicleUnit: '', vehiclePlate: 'LUR461', tripType: 'clean', departLocation: 'Airport Run',
  arriveLocation: 'Airport Run', departTime: '2026-12-03T19:00:00.000Z', arriveTime: '2026-12-03T19:12:00.000Z',
  gasLevel: '', odometer: 0, driverId: 'me', isVsaInterruption: true, authorization: 'PERSONAL', reason: 'ROUTINE', branchId: 'YWG', ...over,
});

describe('⭐ the run is a timer', () => {
  it('no queue pills, no authorization to pick: Back at Washbay is there from the first second', () => {
    const onArrived = vi.fn();
    render(<TripInTransit authorization="PERSONAL" departureTime={new Date(Date.now() - 12 * 60_000).toISOString()} elapsed="12m 00s"
      onArrived={onArrived} onDelete={() => {}} />);
    expect(screen.queryByText(/Queue/i)).toBeNull();
    expect(screen.queryByText(/Select authorization/)).toBeNull();
    expect(screen.queryByRole('button', { name: 'Management' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /Back at Washbay/ }));
    expect(onArrived).toHaveBeenCalledWith(false);
    expect(screen.getByRole('button', { name: /End Trip/ })).toBeInTheDocument();
  });
});

describe('⭐ the log is where the run is told', () => {
  it('Edit: who sent him and why it ran long, saved together; the editor closes on a save', async () => {
    const onEdit = vi.fn(async () => true);
    render(<TripList trips={[run()]} onEdit={onEdit} />);
    fireEvent.click(screen.getByRole('button', { name: 'Edit' }));
    fireEvent.click(screen.getByRole('button', { name: 'Management' }));
    fireEvent.change(screen.getByRole('textbox'), { target: { value: '  boss   asked for two  ' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(onEdit).toHaveBeenCalledWith('trip-1796301776988', { authorization: 'MANAGEMENT', notes: 'boss asked for two' }));
    await waitFor(() => expect(screen.queryByRole('group', { name: 'Edit this run' })).toBeNull());
  });

  it('⭐ a long run (amber, over 30 min) with no reason yet offers "+ Why so long?", straight to the reason', () => {
    render(<TripList trips={[run({ arriveTime: '2026-12-03T19:41:00.000Z' })]} onEdit={async () => true} />);
    fireEvent.click(screen.getByRole('button', { name: '+ Why so long?' }));
    expect(screen.getByRole('textbox')).toHaveFocus();
  });

  it('no "+ Why so long?" on a short run, or on a long one already told', () => {
    const { rerender } = render(<TripList trips={[run()]} onEdit={async () => true} />);
    expect(screen.queryByRole('button', { name: '+ Why so long?' })).toBeNull();
    rerender(<TripList trips={[run({ arriveTime: '2026-12-03T19:41:00.000Z', notes: 'waited for the shuttle' })]} onEdit={async () => true} />);
    expect(screen.queryByRole('button', { name: '+ Why so long?' })).toBeNull();
    expect(screen.getByText('"waited for the shuttle"')).toBeInTheDocument();
  });

  it("a save that failed keeps the editor open and says so", async () => {
    render(<TripList trips={[run()]} onEdit={async () => false} />);
    fireEvent.click(screen.getByRole('button', { name: 'Edit' }));
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByRole('alert')).toHaveTextContent("That didn't save. Try again.");
    expect(screen.getByRole('group', { name: 'Edit this run' })).toBeInTheDocument();
  });

  it('read-only where no one passed onEdit (the drivers/management log), and never on a run not yet saved', () => {
    const { rerender } = render(<TripList trips={[run()]} />);
    expect(screen.queryByRole('button', { name: 'Edit' })).toBeNull();
    rerender(<TripList trips={[run({ id: 'vsa-session-1' })]} onEdit={async () => true} />);
    expect(screen.queryByRole('button', { name: 'Edit' })).toBeNull();
  });
});
