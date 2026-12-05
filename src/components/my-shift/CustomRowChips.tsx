// His own row labels (FF, BR, 6+), remembered as chips: docs/ticket-inventory-custom-rows.md. Aaron, 2026-12-05: *"what
// about just a custom band that i'd label, and it carries it until i change it?"* and *"we'll try remembered few"*.
// The last few he used stay on this phone, newest first; "+ band" types a new one.
import { useState, type ReactNode } from 'react';
import { CUSTOM_ROW_MAX, readCustomRows, rememberRow, tidyCustomRow, writeCustomRows } from '../../lib/customRows';

export function CustomRowChips({ current, chip, onPick }: {
  /** The car's row now: a custom one not in the list (an older entry being edited) still shows as picked. */
  current: string;
  chip: (value: string, label: string, onPick: () => void) => ReactNode;
  onPick: (row: string) => void;
}) {
  const [list, setList] = useState(readCustomRows);
  const [typing, setTyping] = useState(false);
  const [draft, setDraft] = useState('');
  const typed = tidyCustomRow(draft);

  const pick = (label: string) => {
    const next = rememberRow(list, label);
    setList(next);
    writeCustomRows(next);
    onPick(label);
  };
  const add = () => {
    if (!typed) return;
    pick(typed);
    setDraft('');
    setTyping(false);
  };

  const shown = current && tidyCustomRow(current) === current && !list.includes(current) ? [...list, current] : list;
  return (
    <>
      {shown.map(l => chip(l, l, () => pick(l)))}
      {typing ? (
        <span className="flex items-center gap-1">
          <input type="text" value={draft} maxLength={CUSTOM_ROW_MAX} autoFocus aria-label="Your own row, like FF"
            placeholder="FF" onChange={e => setDraft(e.target.value)}
            onKeyDown={e => { if (e.key === 'Enter') add(); if (e.key === 'Escape') { setTyping(false); setDraft(''); } }}
            className="w-16 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 px-2 py-1.5 text-xs font-semibold uppercase text-gray-900 dark:text-gray-100" />
          <button type="button" onClick={add} disabled={!typed}
            className="px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-gray-900 text-white dark:bg-gray-100 dark:text-gray-900 disabled:opacity-40 cursor-pointer">Use</button>
        </span>
      ) : (
        <button type="button" onClick={() => setTyping(true)}
          className="px-2.5 py-1.5 rounded-lg text-xs font-medium border border-dashed border-gray-300 dark:border-gray-600 text-gray-500 cursor-pointer">+ band</button>
      )}
    </>
  );
}
