// "From last night's close" (migration 174, docs/ticket-clopen-carryover.md). Aaron, 2026-11-30: *"they'll be on the lot
// tomorrow morning. and i could mark them up as sent when the drivers take them tomorrow morning"*.
import { describe, it, expect, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { BayCarryover } from '../../src/components/lot/BayCarryover';
import type { CarryCar } from '../../src/lib/closingInventoryArchive';

const car = (plate: string, sentAt: string | null = null, row = '3'): CarryCar =>
  ({ id: `id-${plate}`, plate, vehicleId: null, unitNumber: null, rentalClass: 'B5', row, sentAt });

describe('BayCarryover', () => {
  it('nothing carried, no section (a day after someone else closed shows nothing)', () => {
    const { container } = render(<BayCarryover cars={[]} busy={null} carOf={() => ''} onSent={() => {}} />);
    expect(container.firstChild).toBeNull();
  });

  it('⭐ each Available car with its ✈ Sent; the count says how many are still on the lot', () => {
    const onSent = vi.fn();
    render(<BayCarryover cars={[car('LUR111'), car('LUR222')]} busy={null} carOf={() => '2026 Kia Seltos · Grey'} onSent={onSent} />);
    expect(screen.getByText("From last night's close")).toBeTruthy();
    expect(screen.getByText('2 available')).toBeTruthy();
    expect(screen.getAllByText('2026 Kia Seltos · Grey')).toHaveLength(2);
    expect(screen.getAllByText('B5 · Row 3')).toHaveLength(2);
    fireEvent.click(screen.getByRole('button', { name: /LUR111: mark sent up/ }));
    expect(onSent).toHaveBeenCalledWith(expect.objectContaining({ plate: 'LUR111' }), true);
  });

  it('a sent car shows its time and taps back; all sent says so', () => {
    const onSent = vi.fn();
    render(<BayCarryover cars={[car('LUR111', '2026-12-01T11:52:00Z')]} busy={null} carOf={() => ''} onSent={onSent} />);
    expect(screen.getByText('all 1 sent up')).toBeTruthy();
    expect(screen.getByText('✈ sent 06:52')).toBeTruthy();   // Winnipeg, UTC−5
    fireEvent.click(screen.getByRole('button', { name: /LUR111 sent up at 06:52/ }));
    expect(onSent).toHaveBeenCalledWith(expect.objectContaining({ plate: 'LUR111' }), false);
  });

  it('a car mid-save cannot be tapped twice', () => {
    render(<BayCarryover cars={[car('LUR111')]} busy="id-LUR111" carOf={() => ''} onSent={() => {}} />);
    expect((screen.getByRole('button', { name: /LUR111/ }) as HTMLButtonElement).disabled).toBe(true);
  });

  // /lot/view (docs/ticket-lot-view-carryover.md): no onSent = read only. Aaron: *"Cars from last night not showing on
  // read-only, even after I tested the send."*
  it('read only: the list with no buttons, and a sent car shows its time', () => {
    render(<BayCarryover cars={[car('LUR111'), car('LUR222', '2026-12-01T11:46:00Z')]} carOf={() => '2026 Kia Seltos · Grey'} />);
    expect(screen.getByText('LUR111')).toBeTruthy();
    expect(screen.getByText('LUR222')).toBeTruthy();
    expect(screen.queryAllByRole('button')).toHaveLength(0);
    expect(screen.getByText(/✈ sent/)).toBeTruthy();
    expect(screen.getByText('1 available · 1 sent up')).toBeTruthy();
  });
});
