// "From the bay" (migration 176, docs/ticket-bay-board-replaces-whiteboard.md). Aaron, 2026-12-04: *"over in lot lookout i
// can use it to relay messages to the read-only, like: issues from the bay - washbay entrance broken, pressure washure not
// useable / 1 driver pulled to drop off to regent / gone for the day or when it comes "merry christmas""*.
// BayBoardEditor is his (Lot Lookout); BayBoardView is what the read-only page shows: his words, the bay's voice, a day
// on a kept line and never a time.
import { useState } from 'react';
import { BOARD_LINE_MAX, BOARD_LINES_MAX, boardSince } from '../../../api/_lib/lotBayBoard';
import type { BoardLine } from '../../hooks/useBayBoard';

const sinceOf = (l: BoardLine, today: string) => boardSince({ lasts: l.lasts, shift_day: l.shiftDay }, today);

export function BayBoardView({ lines, today, className = '' }: { lines: BoardLine[]; today: string; className?: string }) {
  if (!lines.length) return null;
  return (
    <section aria-label="From the bay" className={`rounded-2xl border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 px-4 py-2.5 ${className}`}>
      <p className="text-[11px] font-extrabold uppercase tracking-wider text-gray-500 dark:text-gray-400">From the bay</p>
      <ul className="mt-1 space-y-1">
        {lines.map(l => {
          const since = sinceOf(l, today);
          return (
            <li key={l.id} className="text-sm font-semibold text-gray-900 dark:text-gray-100">
              {l.body}{since && <span className="ml-1.5 text-xs font-normal text-gray-500 dark:text-gray-400">· {since}</span>}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export function BayBoardEditor({ lines, today, onAdd, onClear }: {
  lines: BoardLine[]; today: string;
  onAdd: (body: string, lasts: BoardLine['lasts']) => Promise<string | null>;
  onClear: (id: number) => Promise<string | null>;
}) {
  const [body, setBody] = useState('');
  const [lasts, setLasts] = useState<BoardLine['lasts']>('today');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const full = lines.length >= BOARD_LINES_MAX;

  const add = async () => {
    if (!body.trim() || busy) return;
    setBusy(true);
    const err = await onAdd(body, lasts);
    setBusy(false);
    setError(err);
    if (!err) { setBody(''); setLasts('today'); }
  };
  const clear = async (id: number) => { setError(await onClear(id)); };
  const pick = (on: boolean) => `flex-1 min-h-9 rounded-lg border text-xs font-semibold cursor-pointer ${on
    ? 'border-fg-yellow bg-yellow-50 dark:bg-yellow-900/20 text-gray-900 dark:text-gray-100'
    : 'border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-400'}`;

  return (
    <section aria-label="From the bay" className="space-y-2">
      <div className="flex items-baseline justify-between gap-2">
        <h2 className="text-xs font-bold uppercase tracking-wide text-gray-500 dark:text-gray-400">From the bay</h2>
        <span className="text-[11px] text-gray-500 dark:text-gray-400">shows on the read-only page</span>
      </div>
      {lines.length > 0 && (
        <ul className="rounded-2xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 divide-y divide-gray-100 dark:divide-gray-800">
          {lines.map(l => {
            const since = sinceOf(l, today);
            return (
              <li key={l.id} className="flex items-center gap-3 px-3 py-2">
                <span className="min-w-0 flex-1 text-sm text-gray-900 dark:text-gray-100">{l.body}</span>
                <span className="shrink-0 text-[11px] text-gray-500 dark:text-gray-400">{l.lasts === 'today' ? 'today' : (since ?? 'until cleared')}</span>
                <button type="button" onClick={() => void clear(l.id)} aria-label={`Clear "${l.body}"`}
                  className="shrink-0 min-h-9 min-w-9 rounded-lg text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-800 cursor-pointer">✕</button>
              </li>
            );
          })}
        </ul>
      )}
      {full ? (
        <p className="px-1 text-xs text-gray-500 dark:text-gray-400">{BOARD_LINES_MAX} lines up. Clear one to add another.</p>
      ) : (
        <div className="space-y-1.5">
          <input type="text" value={body} maxLength={BOARD_LINE_MAX} onChange={e => setBody(e.target.value)}
            onKeyDown={e => { if (e.key === 'Enter') void add(); }}
            placeholder="e.g. Pressure washer not usable" aria-label="A line for the read-only page"
            className="w-full min-h-10 rounded-xl border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-900 px-3 text-sm text-gray-900 dark:text-gray-100" />
          <div className="flex gap-2">
            <button type="button" aria-pressed={lasts === 'today'} onClick={() => setLasts('today')} className={pick(lasts === 'today')}>Today</button>
            <button type="button" aria-pressed={lasts === 'cleared'} onClick={() => setLasts('cleared')} className={pick(lasts === 'cleared')}>Until I clear it</button>
            <button type="button" onClick={() => void add()} disabled={!body.trim() || busy}
              className="flex-1 min-h-9 rounded-lg bg-gray-900 dark:bg-gray-100 text-white dark:text-gray-900 text-xs font-bold disabled:opacity-40 cursor-pointer">
              {busy ? 'Adding…' : 'Add'}
            </button>
          </div>
        </div>
      )}
      {error && <p role="alert" className="px-1 text-xs font-semibold text-red-700 dark:text-red-400">{error}</p>}
    </section>
  );
}
