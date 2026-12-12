import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, act } from '@testing-library/react';
import { OpeningLotCard } from '../../src/components/my-day/OpeningLotCard';

// ⚠️⚠️ 69 CLEAN, 31 DIRTY — Aaron, 2026-09-08, walking into a full lot: *"that's a lot of carry over
// from last night for the stepper."* A hundred taps on a ± control, all thumb, by a man with
// arthritis. The ± are right for a nudge of one and wrong for the case this card exists to serve.
const { submit, setBoth, pill } = vi.hoisted(() => ({
  submit: vi.fn(async (..._a: unknown[]) => true),
  setBoth: vi.fn(async (..._a: unknown[]) => undefined),
  pill: { bay: null as Record<string, unknown> | null },
}));
vi.mock('../../src/context/WashbayContext', () => ({
  useWashbayContext: () => ({ washbayLogs: [], submitWashbayLog: submit }),
}));
vi.mock('../../src/context/AuthContext', () => ({ useAuth: () => ({ user: { id: 'u1', name: 'Aaron Sauddin' } }) }));
vi.mock('../../src/hooks/useLotBay', () => ({
  useLotBay: () => ({ bay: pill.bay, log: [], loaded: true, nowMs: Date.now(), setBay: vi.fn() }),
}));
vi.mock('../../src/hooks/useBayTaps', () => ({ useBayTapsSignedIn: () => ({ setBoth }) }));

beforeEach(() => {
  submit.mockReset(); submit.mockResolvedValue(true); setBoth.mockClear();
  pill.bay = { cleans: 4, cleansAt: '2020-01-01T03:00:00Z', dirties: 2, dirtiesAt: '2020-01-01T03:00:00Z' };   // last night, long ago
});

const dirties = () => screen.getByLabelText('Dirties left in queue') as HTMLInputElement;

describe('OpeningLotCard — the carry-over is typeable', () => {
  it('⭐ a real carry-over is TYPED, not tapped', () => {
    render(<OpeningLotCard />);
    fireEvent.change(dirties(), { target: { value: '31' } });
    expect(dirties().value).toBe('31');
  });

  // ⭐⭐ Without select-on-focus the field starts at "0" and typing 69 lands "069" or "690".
  // The behaviour is what makes the feature real rather than nominal.
  it('⭐⭐ focusing selects the existing value so typing REPLACES it', () => {
    render(<OpeningLotCard />);
    const input = dirties();
    const select = vi.spyOn(input, 'select');
    fireEvent.focus(input);
    expect(select).toHaveBeenCalled();
  });

  it('⚠️ refuses non-digits rather than showing NaN', () => {
    render(<OpeningLotCard />);
    fireEvent.change(dirties(), { target: { value: '4x2' } });
    expect(dirties().value).toBe('42');
  });

  it('⚠️ an emptied field reads as 0 — he is mid-edit, not entering nothing', () => {
    render(<OpeningLotCard />);
    fireEvent.change(dirties(), { target: { value: '' } });
    expect(dirties().value).toBe('0');
  });

  // ⭐ The ± STAY. This was never a replacement — a nudge of one is the other half of how the card
  // is used, and removing it would trade one mis-sized control for another.
  it('⭐ the ± buttons still work for a nudge of one', () => {
    render(<OpeningLotCard />);
    fireEvent.change(dirties(), { target: { value: '31' } });
    fireEvent.click(screen.getByLabelText('More — Dirties left in queue'));
    expect(dirties().value).toBe('32');
    fireEvent.click(screen.getByLabelText('Fewer — Dirties left in queue'));
    expect(dirties().value).toBe('31');
  });
});

// Aaron, 2026-11-09: *"Since we're consistently using A and D, should this be flipped to cleans then dirties"*.
// Every other test here finds a field by its label, so none of them would notice the order (docs/November/
// ticket-close-counts-cleans-first.md).
describe('OpeningLotCard — A then D', () => {
  it('⭐ asks for the cleans before the dirties', () => {
    render(<OpeningLotCard />);
    const cleans = screen.getByLabelText('Clean, not picked up');
    expect(cleans.compareDocumentPosition(dirties()) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });
});

// docs/ticket-walked-into-sets-the-pill.md. Aaron, 2026-12-11: *"could that also update the pill count once submitted so
// i don't have to do update it there too?"*.
describe('OpeningLotCard — what you walked into also sets the Erin pill', () => {
  const log = async (c: string, d: string) => {
    render(<OpeningLotCard />);
    fireEvent.change(screen.getByLabelText('Clean, not picked up'), { target: { value: c } });
    fireEvent.change(dirties(), { target: { value: d } });
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: /Log what you opened with/ })); });
  };

  it('⭐ the pill still holds last night: it is set to his numbers, cleans then dirties, after the close saves', async () => {
    await log('7', '3');
    expect(submit).toHaveBeenCalledOnce();
    await waitFor(() => expect(setBoth).toHaveBeenCalledWith(7, 3, { stamp: true }));
    expect(submit.mock.invocationCallOrder[0]).toBeLessThan(setBoth.mock.invocationCallOrder[0]);
  });

  it('⚠️ the pill already moved today (a mid at 11:00): left alone, and the card says so', async () => {
    pill.bay = { cleans: 9, cleansAt: new Date().toISOString(), dirties: 5, dirtiesAt: '2020-01-01T03:00:00Z' };
    await log('7', '3');
    expect(submit).toHaveBeenCalledOnce();
    expect(setBoth).not.toHaveBeenCalled();
    expect(await screen.findByText(/already has today's count, so it was left as is/)).toBeInTheDocument();
  });

  it('a close that failed to save writes nothing to the pill', async () => {
    submit.mockResolvedValue(false);
    await log('7', '3');
    expect(setBoth).not.toHaveBeenCalled();
  });

  it('no bay row (no signal): the close still saves, the pill is skipped', async () => {
    pill.bay = null;
    await log('7', '3');
    expect(submit).toHaveBeenCalledOnce();
    expect(setBoth).not.toHaveBeenCalled();
  });
});
