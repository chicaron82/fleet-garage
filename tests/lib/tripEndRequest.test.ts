// Back asks the pill to end the run (docs/ticket-back-and-run-end-are-one-move.md).
import { describe, it, expect, vi } from 'vitest';
import { onTripEndRequest, requestTripEnd } from '../../src/lib/tripEndRequest';

describe('tripEndRequest', () => {
  it('reaches the listener, and says whether anyone heard', () => {
    expect(requestTripEnd()).toBe(false);
    const fn = vi.fn();
    const off = onTripEndRequest(fn);
    expect(requestTripEnd()).toBe(true);
    expect(fn).toHaveBeenCalledOnce();
    off();
    expect(requestTripEnd()).toBe(false);
  });

  it('carries Back\'s put-back to the listener (docs/ticket-back-undo-restores-pulled-away.md)', () => {
    const fn = vi.fn();
    const off = onTripEndRequest(fn);
    const onUndo = vi.fn();
    requestTripEnd({ onUndo });
    expect(fn).toHaveBeenCalledWith({ onUndo });
    requestTripEnd();
    expect(fn).toHaveBeenLastCalledWith({});
    off();
  });

  it('a stale unsubscribe never removes the newer listener', () => {
    const offOld = onTripEndRequest(vi.fn());
    const fresh = vi.fn();
    const offNew = onTripEndRequest(fresh);
    offOld();
    requestTripEnd();
    expect(fresh).toHaveBeenCalledOnce();
    offNew();
  });
});
