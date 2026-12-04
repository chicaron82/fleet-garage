// Reminders for this shift, on My Day (docs/ticket-bay-board-replaces-whiteboard.md). Aaron, 2026-12-04: *"how bout moving
// reminders to "My Day""*. Effie files a reminder stamped at the start of his NEXT shift-day, so today's are exactly those
// stamped inside today's shift-day window.
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';

const q: { filters: [string, string, unknown][]; rows: { id: string; body: string }[]; updates: Record<string, unknown>[] } = { filters: [], rows: [], updates: [] };
vi.mock('../../src/lib/supabase', () => ({
  supabase: {
    from: () => {
      const chain: Record<string, unknown> = {};
      for (const op of ['eq', 'gte', 'lt']) chain[op] = (k: string, v: unknown) => { q.filters.push([op, k, v]); return chain; };
      chain.select = () => chain;
      chain.order = () => Promise.resolve({ data: q.rows, error: null });
      chain.update = (p: Record<string, unknown>) => { q.updates.push(p); return { eq: () => Promise.resolve({ error: null }) }; };
      return chain;
    },
  },
  writeWithRefresh: (fn: () => unknown) => fn(),
}));
vi.mock('../../src/context/AuthContext', () => ({ useAuth: () => ({ user: { id: 'me', branchId: 'YWG' } }) }));

const { ShiftRemindersCard } = await import('../../src/components/my-day/ShiftRemindersCard');
const { shiftDateStr, shiftDayStartISO } = await import('../../src/lib/shiftDay');
const { reminderCreatedAtISO } = await import('../../src/lib/whiteboardReminder');

beforeEach(() => { q.filters = []; q.rows = []; q.updates = []; });

describe('⭐ reminders for this shift', () => {
  it("asks for exactly today's shift-day window, active shift_board notes on his branch", async () => {
    q.rows = [{ id: 'a', body: 'Pack the airport' }];
    render(<ShiftRemindersCard />);
    expect(await screen.findByText('Pack the airport')).toBeInTheDocument();
    expect(q.filters).toEqual(expect.arrayContaining([
      ['eq', 'branch_id', 'YWG'], ['eq', 'section', 'shift_board'], ['eq', 'status', 'active'],
      ['gte', 'created_at', shiftDayStartISO(shiftDateStr(0))], ['lt', 'created_at', shiftDayStartISO(shiftDateStr(1))],
    ]));
  });

  it("a reminder Effie filed the evening before lands inside the next shift-day's window (pinned dates, no real clock)", () => {
    const stamped = reminderCreatedAtISO(new Date(2026, 11, 3, 20, 0));   // Thu 20:00, local
    expect(stamped >= shiftDayStartISO('2026-12-04') && stamped < shiftDayStartISO('2026-12-05')).toBe(true);
    const afterMidnight = reminderCreatedAtISO(new Date(2026, 11, 4, 1, 0));   // Fri 01:00, still Thursday's shift
    expect(afterMidnight >= shiftDayStartISO('2026-12-04') && afterMidnight < shiftDayStartISO('2026-12-05')).toBe(true);
  });

  it('Done archives it and it leaves the card; no reminders, no card', async () => {
    q.rows = [{ id: 'a', body: 'Pack the airport' }];
    const { container } = render(<ShiftRemindersCard />);
    fireEvent.click(await screen.findByRole('button', { name: 'Done' }));
    await waitFor(() => expect(q.updates[0]).toMatchObject({ status: 'archived', archived_by_id: 'me' }));
    await waitFor(() => expect(container).toBeEmptyDOMElement());
  });
});
