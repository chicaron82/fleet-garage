// Unit + call-site contract tests for api/_lib/recordSpend.ts
// (docs/bug-misc-serverless-spend-dropped.md).
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { SupabaseClient } from '@supabase/supabase-js';
import { recordSpend, RECORD_SPEND_TIMEOUT_MS } from '../../../api/_lib/recordSpend';
import type { SpendLine } from '../../../api/_lib/apiSpend';

const LINE: SpendLine = {
  model: 'claude-sonnet-4-6',
  costUsd: 0.0123,
  inputTokens: 1000,
  outputTokens: 200,
  cacheReadTokens: 500,
  cacheWriteTokens: 100,
  unpriced: false,
};

function makeFakeSupabase(insertImpl: (row: unknown) => Promise<unknown>): {
  supabase: SupabaseClient;
  insert: ReturnType<typeof vi.fn>;
} {
  const insert = vi.fn(insertImpl);
  const from = vi.fn(() => ({ insert }));
  return { supabase: { from } as unknown as SupabaseClient, insert };
}

describe('recordSpend', () => {
  beforeEach(() => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('writes a priced turn row to effie_ledger and resolves', async () => {
    const { supabase, insert } = makeFakeSupabase(async () => ({ error: null }));
    await recordSpend(supabase, 'fg-chat', [LINE]);

    expect(insert).toHaveBeenCalledTimes(1);
    expect(insert).toHaveBeenCalledWith({
      kind: 'spend',
      amount_usd: 0.0123,
      model: 'claude-sonnet-4-6',
      input_tokens: 1000,
      output_tokens: 200,
      cache_read_tokens: 500,
      cache_write_tokens: 100,
      source: 'fg-chat',
    });
  });

  it('skips inserting when there are no billable lines or the model is unpriced', async () => {
    const { supabase, insert } = makeFakeSupabase(async () => ({ error: null }));
    await recordSpend(supabase, 'fg-chat', []);
    await recordSpend(supabase, 'fg-chat', [{ ...LINE, costUsd: 0, unpriced: true }]);

    expect(insert).not.toHaveBeenCalled();
    expect(console.error).toHaveBeenCalledWith(expect.stringContaining('UNPRICED'));
  });

  it('stays non-fatal when Supabase returns an error object', async () => {
    const { supabase } = makeFakeSupabase(async () => ({ error: { message: 'rls denied' } }));
    await expect(recordSpend(supabase, 'fg-chat', [LINE])).resolves.toBeUndefined();
    expect(console.error).toHaveBeenCalledWith('[recordSpend] insert failed:', 'rls denied');
  });

  it('stays non-fatal when Supabase rejects/throws', async () => {
    const { supabase } = makeFakeSupabase(async () => {
      throw new Error('socket hang up');
    });
    await expect(recordSpend(supabase, 'fg-chat', [LINE])).resolves.toBeUndefined();
    expect(console.error).toHaveBeenCalledWith('[recordSpend] insert threw:', expect.any(Error));
  });

  it('⭐ resolves within RECORD_SPEND_TIMEOUT_MS if the ledger insert hangs (and swallows a late rejection)', async () => {
    vi.useFakeTimers();
    let rejectLate!: (err: Error) => void;
    const { supabase } = makeFakeSupabase(
      () => new Promise((_, reject) => { rejectLate = reject; }),
    );

    let settled = false;
    const p = recordSpend(supabase, 'fg-chat', [LINE]).then(() => { settled = true; });

    await vi.advanceTimersByTimeAsync(RECORD_SPEND_TIMEOUT_MS - 1);
    expect(settled).toBe(false);

    await vi.advanceTimersByTimeAsync(1);
    await p;
    expect(settled).toBe(true);
    expect(console.error).toHaveBeenCalledWith(
      expect.stringContaining(`timed out after ${RECORD_SPEND_TIMEOUT_MS}ms`),
    );

    // A rejection arriving after timeout must NOT become an unhandled rejection.
    rejectLate(new Error('late network abort'));
    await Promise.resolve();
  });
});

describe('recordSpend call-site contract — awaited before response', () => {
  const read = (rel: string) => readFileSync(join(process.cwd(), rel), 'utf8');

  it('api/fg-chat.ts awaits recordSpend BEFORE sending res.status(200).json', () => {
    const src = read('api/fg-chat.ts');
    expect(src).not.toMatch(/void\s+recordSpend\s*\(/);
    const awaitIdx = src.indexOf("await recordSpend(supabase, 'fg-chat'");
    const sendIdx = src.indexOf('res.status(200).json(');
    expect(awaitIdx).toBeGreaterThan(-1);
    expect(sendIdx).toBeGreaterThan(awaitIdx);
  });

  it('api/fg-schedule-parse.ts awaits recordSpend instead of fire-and-forget void', () => {
    const src = read('api/fg-schedule-parse.ts');
    expect(src).not.toMatch(/void\s+recordSpend\s*\(/);
    expect(src).toMatch(/await\s+recordSpend\s*\(\s*supabase,\s*'fg-schedule-parse'/);
  });

  it('api/_lib/keytagReader.ts awaits recordSpend instead of fire-and-forget void', () => {
    const src = read('api/_lib/keytagReader.ts');
    expect(src).not.toMatch(/void\s+recordSpend\s*\(/);
    expect(src).toMatch(/await\s+recordSpend\s*\(\s*supabase,\s*'keytag-read'/);
  });
});
