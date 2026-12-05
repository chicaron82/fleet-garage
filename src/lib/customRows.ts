// His own row labels for the closing inventory: the fence zones and strips the numbered chips don't cover (FF, BR, 6+).
// Aaron, 2026-12-05: *"what about just a custom band that i'd label, and it carries it until i change it?"*, then
// *"we'll try remembered few"*. Ticket: docs/ticket-inventory-custom-rows.md. Pure: the card keeps the list on the phone.

/** How many labels stay as chips. A new one pushes the oldest off. */
export const CUSTOM_ROWS_KEPT = 3;
/** Long enough for "12+/13" or "BR-2A"; short enough to stay a chip. */
export const CUSTOM_ROW_MAX = 8;

/**
 * His typed label as the row it is: trimmed, upper-cased, spaces folded. Null when there's nothing to keep: empty, too
 * long, or a plain number 1–12, which is a numbered row with its own chip already.
 */
export function tidyCustomRow(v: string): string | null {
  const t = v.trim().replace(/\s+/g, ' ').toUpperCase();
  if (!t || t.length > CUSTOM_ROW_MAX) return null;
  if (/^\d+$/.test(t) && Number(t) >= 1 && Number(t) <= 12) return null;
  return t;
}

/** The list with `label` used just now: at the front, never twice, the last few only. */
export function rememberRow(list: readonly string[], label: string): string[] {
  return [label, ...list.filter(l => l !== label)].slice(0, CUSTOM_ROWS_KEPT);
}

const KEY = 'fg.inventoryCustomRows';

export function readCustomRows(): string[] {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(KEY) ?? '[]');
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string' && tidyCustomRow(x) === x).slice(0, CUSTOM_ROWS_KEPT) : [];
  } catch { return []; }
}

export function writeCustomRows(list: readonly string[]): void {
  try { localStorage.setItem(KEY, JSON.stringify(list)); } catch { /* private mode: the chips just won't stay */ }
}
