import { describe, it, expect, vi } from 'vitest';
import { fetchAll, dedupeById, PAGE_SIZE } from '../../src/lib/fetchAll';

function makeRows(count: number, offset = 0): { id: number }[] {
  return Array.from({ length: count }, (_, i) => ({ id: offset + i }));
}

describe('fetchAll', () => {
  it('returns all rows in a single call when fewer than a full page', async () => {
    const page = vi.fn(async () => ({ data: makeRows(42), error: null }));
    const res = await fetchAll(page);
    expect(res.error).toBeNull();
    expect(res.data).toHaveLength(42);
    expect(page).toHaveBeenCalledTimes(1);
    expect(page).toHaveBeenCalledWith(0, PAGE_SIZE - 1);
  });

  it('pages past 1,000 rows until a short page ends the loop', async () => {
    const page = vi.fn(async (from: number) => {
      if (from === 0) return { data: makeRows(PAGE_SIZE, 0), error: null };
      return { data: makeRows(5, PAGE_SIZE), error: null };
    });

    const res = await fetchAll(page);
    expect(res.error).toBeNull();
    expect(res.data).toHaveLength(PAGE_SIZE + 5);
    expect(res.data[0]).toEqual({ id: 0 });
    expect(res.data[PAGE_SIZE + 4]).toEqual({ id: PAGE_SIZE + 4 });
    expect(page).toHaveBeenCalledTimes(2);
    expect(page).toHaveBeenNthCalledWith(1, 0, PAGE_SIZE - 1);
    expect(page).toHaveBeenNthCalledWith(2, PAGE_SIZE, PAGE_SIZE * 2 - 1);
  });

  it('handles an exact multiple of PAGE_SIZE cleanly via trailing empty page', async () => {
    const page = vi.fn(async (from: number) => {
      if (from === 0) return { data: makeRows(PAGE_SIZE, 0), error: null };
      return { data: [], error: null };
    });

    const res = await fetchAll(page);
    expect(res.error).toBeNull();
    expect(res.data).toHaveLength(PAGE_SIZE);
    expect(page).toHaveBeenCalledTimes(2);
  });

  it('collects across 3+ pages in order', async () => {
    const page = vi.fn(async (from: number, to: number) => {
      const size = to - from + 1;
      if (from < 2 * size) return { data: makeRows(size, from), error: null };
      return { data: makeRows(3, from), error: null };
    });

    const res = await fetchAll(page, 10);
    expect(res.error).toBeNull();
    expect(res.data).toHaveLength(23);
    expect(res.data.map(r => r.id)).toEqual(Array.from({ length: 23 }, (_, i) => i));
    expect(page).toHaveBeenCalledTimes(3);
  });

  it('fails loud on page-1 error with empty data', async () => {
    const err = { message: 'boom' };
    const page = vi.fn(async () => ({ data: null, error: err }));

    const res = await fetchAll(page);
    expect(res.error).toBe(err);
    expect(res.data).toEqual([]);
    expect(page).toHaveBeenCalledTimes(1);
  });

  it('drops partial pages and fails loud when a later page errors', async () => {
    const err = { message: 'page 2 failed' };
    const page = vi.fn(async (from: number) => {
      if (from === 0) return { data: makeRows(PAGE_SIZE, 0), error: null };
      return { data: null, error: err };
    });

    const res = await fetchAll(page);
    expect(res.error).toBe(err);
    expect(res.data).toEqual([]);
    expect(page).toHaveBeenCalledTimes(2);
  });
});

describe('dedupeById', () => {
  it('removes overlapping rows from adjacent pages while preserving first-seen order', () => {
    const out = dedupeById([
      { id: 'a', label: 'first' },
      { id: 'b', label: 'boundary-p1' },
      { id: 'b', label: 'boundary-p2' },
      { id: 'c', label: 'tail' },
    ]);
    expect(out).toEqual([
      { id: 'a', label: 'first' },
      { id: 'b', label: 'boundary-p1' },
      { id: 'c', label: 'tail' },
    ]);
  });
});
