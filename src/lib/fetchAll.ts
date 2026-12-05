// ⚠️⚠️ THE API RETURNS AT MOST 1,000 ROWS PER REQUEST, WHATEVER `.limit()` ASKS FOR.
// `useFleetHistory` used to ask for `.limit(20000)` sightings and silently got the first 1,000.
// On 2026-09-10 the table held 1,131, so the "cars met" card read 801 sightings / 455 cars since
// Aug 17 against a true 926 / 491 since Aug 16. The number looked reasonable, which is why nothing
// caught it; the gap grew every day. Found while building the top 10 on the same rows, by checking
// the card against a direct count.
//
// So every growing whole-table read (`vehicles`, `holds`, `vehicle_sightings`, `vsa_trips`) pages
// through here in a deterministic, UNIQUE order (e.g. `.order('id')` or
// `.order('flagged_at', { ascending: false }).order('id', { ascending: false })`) until a short
// page says it's done.
//
// ⚠️ On any page error, `fetchAll` returns `data: []` (never the partial earlier pages) so a caller
// can never accidentally publish half a table as truth.

export const PAGE_SIZE = 1000;

export async function fetchAll<T>(
  page: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: unknown }>,
  pageSize = PAGE_SIZE,
): Promise<{ data: T[]; error: unknown }> {
  const data: T[] = [];
  for (let from = 0; ; from += pageSize) {
    const res = await page(from, from + pageSize - 1);
    if (res.error) return { data: [], error: res.error };
    const rows = res.data ?? [];
    data.push(...rows);
    if (rows.length < pageSize) return { data, error: null };
  }
}

/**
 * Deduplicate paged rows by `id`, preserving first-seen order.
 *
 * Offset/range paging can surface the same row on adjacent pages if another row is inserted
 * between page 1 and page 2 (shifting the boundary row down by one). Deduplicating by `id`
 * guarantees no duplicate cards or double counts when tables cross 1,000 rows during a live shift.
 */
export function dedupeById<T extends { id: string }>(rows: readonly T[]): T[] {
  const seen = new Map<string, T>();
  for (const row of rows) {
    if (!seen.has(row.id)) seen.set(row.id, row);
  }
  return Array.from(seen.values());
}
