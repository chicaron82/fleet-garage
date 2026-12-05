// His own row labels, remembered (docs/ticket-inventory-custom-rows.md). Aaron, 2026-12-05: *"it doesn't support erin
// st's overflow bands. (FF, BR, 6+ etc)"*, then *"we'll try remembered few"*.
import { describe, it, expect, beforeEach } from 'vitest';
import { CUSTOM_ROWS_KEPT, readCustomRows, rememberRow, tidyCustomRow, writeCustomRows } from '../../src/lib/customRows';

describe('tidyCustomRow', () => {
  it('his label as the row it is: trimmed, upper-cased, spaces folded', () => {
    expect(tidyCustomRow(' ff ')).toBe('FF');
    expect(tidyCustomRow('6+')).toBe('6+');
    expect(tidyCustomRow('br  2a')).toBe('BR 2A');
    expect(tidyCustomRow('12+/13')).toBe('12+/13');
  });
  it('nothing, too long, or a numbered row that already has its chip: not a custom label', () => {
    expect(tidyCustomRow('   ')).toBeNull();
    expect(tidyCustomRow('FRONTFENCE')).toBeNull();
    expect(tidyCustomRow('7')).toBeNull();
    expect(tidyCustomRow('12')).toBeNull();
    expect(tidyCustomRow('13')).toBe('13');
  });
});

describe('rememberRow: the last few, newest first', () => {
  it('⭐ newest at the front, never twice, only the last few', () => {
    expect(rememberRow([], 'FF')).toEqual(['FF']);
    expect(rememberRow(['FF', 'BR'], 'BR')).toEqual(['BR', 'FF']);
    expect(rememberRow(['FF', 'BR', '6+'], '13')).toEqual(['13', 'FF', 'BR']);
    expect(rememberRow(['FF', 'BR', '6+'], '13')).toHaveLength(CUSTOM_ROWS_KEPT);
  });
});

describe('kept on the phone', () => {
  beforeEach(() => localStorage.clear());
  it('⭐ written, then read back as written (a real store, not a no-op)', () => {
    writeCustomRows(['FF', 'BR']);
    expect(localStorage.getItem('fg.inventoryCustomRows')).toBe('["FF","BR"]');
    expect(readCustomRows()).toEqual(['FF', 'BR']);
  });
  it('junk in the store reads as nothing, and an untidy label is dropped', () => {
    localStorage.setItem('fg.inventoryCustomRows', '{nope');
    expect(readCustomRows()).toEqual([]);
    localStorage.setItem('fg.inventoryCustomRows', JSON.stringify(['FF', 'ff', 7, '']));
    expect(readCustomRows()).toEqual(['FF']);
  });
});
