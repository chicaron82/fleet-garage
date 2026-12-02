// The day's first Find match scrolls up above the keyboard (src/hooks/useRevealFirstMatch.ts,
// docs/ticket-bay-find-scrolls-match-above-keyboard.md). Aaron, 2026-12-02: *"Would we be able to scroll the results up so
// the keyboard doesn't cover it if there's a match?"*. jsdom has no layout, so the boxes are set by hand: 400px showing.
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, act } from '@testing-library/react';
import type { BayLogRow } from '../../src/lib/lotBayLog';
import { BayLogList } from '../../src/components/lot/BayLogList';
import { REVEAL_PAUSE_MS } from '../../src/hooks/useRevealFirstMatch';
import { REVEAL_MARGIN } from '../../src/lib/bayFind';
import { shiftDateStr } from '../../src/lib/shiftDay';

const today = shiftDateStr();
const row = (id: number, plate: string): BayLogRow => ({
  id, vehicle_id: `v${id}`, plate, unit_number: null, car: null, odometer: null, took_dirty: true, redo_of: null,
  shift_day: today, started_at: `${today}T11:${10 + id}:00.000Z`, exit: 'clean', exited_at: `${today}T11:${20 + id}:00.000Z`, note: null, hold_id: null,
});
const day = [row(1, 'LUR173'), row(2, 'LUR326'), row(3, 'LUR492')];
const box = (top: number, h: number) => ({ top, bottom: top + h, left: 0, right: 0, width: 0, height: h, x: 0, y: top, toJSON: () => ({}) }) as DOMRect;

let scrollBy: ReturnType<typeof vi.fn>;
let liTop = 450;
beforeEach(() => {
  vi.useFakeTimers();
  scrollBy = vi.fn();
  window.scrollBy = scrollBy as unknown as typeof window.scrollBy;
  Object.defineProperty(window, 'visualViewport', { configurable: true, value: { offsetTop: 0, height: 400 } });
  liTop = 450;
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
    if (this.dataset.panel !== undefined) return box(56, 344);   // FG's main panel: under the 56px header, down to 400
    return this.tagName === 'LI' ? box(liTop, 100) : this.tagName === 'INPUT' ? box(60, 44) : box(0, 0);
  });
});
afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks(); });

describe('⭐ Find lifts the match above the keyboard', () => {
  it('LUR173 under the keyboard: one scroll, after the pause, by the overlap plus the margin', () => {
    render(<BayLogList heading="The bay log" rows={day} plate="LUR173" />);
    act(() => { vi.advanceTimersByTime(REVEAL_PAUSE_MS - 50); });
    expect(scrollBy).not.toHaveBeenCalled();
    act(() => { vi.advanceTimersByTime(100); });
    expect(scrollBy).toHaveBeenCalledTimes(1);
    expect(scrollBy).toHaveBeenCalledWith({ top: 150 + REVEAL_MARGIN, behavior: 'smooth' });
  });

  it('typed letter by letter, it scrolls once at the end', () => {
    const { rerender } = render(<BayLogList heading="The bay log" rows={day} plate="LUR" />);
    act(() => { vi.advanceTimersByTime(200); });
    rerender(<BayLogList heading="The bay log" rows={day} plate="LUR1" />);
    act(() => { vi.advanceTimersByTime(200); });
    rerender(<BayLogList heading="The bay log" rows={day} plate="LUR17" />);
    act(() => { vi.advanceTimersByTime(REVEAL_PAUSE_MS + 50); });
    expect(scrollBy).toHaveBeenCalledTimes(1);
  });

  it('the search box he is typing in stays on screen: the scroll stops at it', () => {
    liTop = 700;
    const input = document.createElement('input');
    document.body.appendChild(input);
    input.focus();
    render(<BayLogList heading="The bay log" rows={day} plate="LUR173" />);
    act(() => { vi.advanceTimersByTime(REVEAL_PAUSE_MS + 50); });
    expect(scrollBy).toHaveBeenCalledWith({ top: 60, behavior: 'smooth' });
    input.remove();
  });

  // ⚠️ The first render of this scrolled the WINDOW and nothing moved: FG scrolls inside its main panel (overflow-auto).
  it("inside FG's scrolling panel, the panel scrolls, not the window, measured from the panel's own box", () => {
    const panelBy = vi.fn();
    render(<div data-panel style={{ overflowY: 'auto' }} ref={el => { if (el) el.scrollBy = panelBy as unknown as typeof el.scrollBy; }}>
      <BayLogList heading="The bay log" rows={day} plate="LUR173" />
    </div>);
    act(() => { vi.advanceTimersByTime(REVEAL_PAUSE_MS + 50); });
    expect(scrollBy).not.toHaveBeenCalled();
    expect(panelBy).toHaveBeenCalledWith({ top: 150 + REVEAL_MARGIN, behavior: 'smooth' });
  });

  it('already in sight, no match, or no search: nothing moves', () => {
    liTop = 200;
    const { rerender } = render(<BayLogList heading="The bay log" rows={day} plate="LUR173" />);
    act(() => { vi.advanceTimersByTime(REVEAL_PAUSE_MS + 50); });
    liTop = 450;
    rerender(<BayLogList heading="The bay log" rows={day} plate="ZZZ999" />);
    act(() => { vi.advanceTimersByTime(REVEAL_PAUSE_MS + 50); });
    rerender(<BayLogList heading="The bay log" rows={day} plate={null} />);
    act(() => { vi.advanceTimersByTime(REVEAL_PAUSE_MS + 50); });
    expect(scrollBy).not.toHaveBeenCalled();
  });
});
