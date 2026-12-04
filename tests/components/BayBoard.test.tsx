// "From the bay" (migration 176, docs/ticket-bay-board-replaces-whiteboard.md). Aaron, 2026-12-04: *"over in lot lookout i
// can use it to relay messages to the read-only, like: issues from the bay - washbay entrance broken, pressure washure not
// useable / 1 driver pulled to drop off to regent / gone for the day or when it comes "merry christmas""*.
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { BayBoardEditor, BayBoardView } from '../../src/components/lot/BayBoard';
import type { BoardLine } from '../../src/hooks/useBayBoard';

const today = '2026-12-04';
const kept: BoardLine = { id: 1, body: 'Pressure washer not usable', lasts: 'cleared', shiftDay: '2026-12-01' };
const todays: BoardLine = { id: 2, body: '1 driver pulled to drop off to Regent', lasts: 'today', shiftDay: today };

describe('⭐ the read-only view: his words, a day on a kept line, never a time', () => {
  it('both lines; the kept one says since when', () => {
    render(<BayBoardView lines={[kept, todays]} today={today} />);
    expect(screen.getByRole('region', { name: 'From the bay' })).toBeInTheDocument();
    expect(screen.getByText('Pressure washer not usable')).toBeInTheDocument();
    expect(screen.getByText('· since Tue')).toBeInTheDocument();
    expect(screen.getByText('1 driver pulled to drop off to Regent')).toBeInTheDocument();
    expect(screen.queryByText(/\d{1,2}:\d{2}/)).toBeNull();
  });
  it('nothing on the board: nothing on the page', () => {
    const { container } = render(<BayBoardView lines={[]} today={today} />);
    expect(container).toBeEmptyDOMElement();
  });
});

describe('⭐ his editor on Lot Lookout', () => {
  it('Today by default; "Until I clear it" when picked; the field clears on a save', async () => {
    const onAdd = vi.fn(async () => null);
    render(<BayBoardEditor lines={[]} today={today} onAdd={onAdd} onClear={async () => null} />);
    const field = screen.getByRole('textbox', { name: 'A line for the read-only page' });
    fireEvent.change(field, { target: { value: 'Merry Christmas' } });
    fireEvent.click(screen.getByRole('button', { name: 'Add' }));
    await waitFor(() => expect(onAdd).toHaveBeenCalledWith('Merry Christmas', 'today'));
    await waitFor(() => expect(field).toHaveValue(''));
    fireEvent.change(field, { target: { value: 'Washbay entrance broken' } });
    fireEvent.click(screen.getByRole('button', { name: 'Until I clear it' }));
    fireEvent.click(screen.getByRole('button', { name: 'Add' }));
    await waitFor(() => expect(onAdd).toHaveBeenLastCalledWith('Washbay entrance broken', 'cleared'));
  });
  it('✕ clears that line; a refusal is said', async () => {
    const onClear = vi.fn(async () => 'That line is already off the board.');
    render(<BayBoardEditor lines={[kept]} today={today} onAdd={async () => null} onClear={onClear} />);
    fireEvent.click(screen.getByRole('button', { name: 'Clear "Pressure washer not usable"' }));
    await waitFor(() => expect(onClear).toHaveBeenCalledWith(1));
    expect(await screen.findByRole('alert')).toHaveTextContent('That line is already off the board.');
  });
  it('a full board (3) hides the field and says why', () => {
    const three = [kept, todays, { ...todays, id: 3, body: 'Gone for the day' }];
    render(<BayBoardEditor lines={three} today={today} onAdd={async () => null} onClear={async () => null} />);
    expect(screen.queryByRole('textbox')).toBeNull();
    expect(screen.getByText('3 lines up. Clear one to add another.')).toBeInTheDocument();
  });
});
