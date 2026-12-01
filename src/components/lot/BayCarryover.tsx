// "From last night's close": the Available cars he left on the lot, at the top of the morning's bay log (migration 174,
// docs/ticket-clopen-carryover.md). Aaron, 2026-11-30, on a clopen: *"carryover the available to the next day's log?
// maybe separate them … i could mark them up as sent when the drivers take them tomorrow morning"*.
//
// ⚠️ Separate on purpose: these cars were cleaned YESTERDAY, so they never join today's list or its chips. ✈ Sent takes
// a clean off Erin's count (*"yes it should take off a clean"*); the note bar carries its 5-second Undo. Shown only
// when last night's closing inventory had an Available car, which in practice is his clopen.
import type { CarryCar } from '../../lib/closingInventoryArchive';
import { clockOf } from '../../lib/lotBay';

//
// READ ONLY (2026-12-01, docs/ticket-lot-view-carryover.md): /lot/view shows the same list with no `onSent`, so no
// buttons: a sent car reads "✈ sent HH:MM", one still on the lot reads nothing. Aaron at his open: *"Cars from last night
// not showing on read-only, even after I tested the send."*
export function BayCarryover({ cars, busy = null, carOf, onSent }: {
  cars: readonly CarryCar[];
  busy?: string | null;
  /** "2026 Kia Seltos · Grey", from the fleet; empty when FG doesn't know the car. */
  carOf: (car: CarryCar) => string;
  /** Absent = read only. */
  onSent?: (car: CarryCar, sent: boolean) => void;
}) {
  if (cars.length === 0) return null;
  const left = cars.filter(c => !c.sentAt).length;
  return (
    <section aria-label="From last night's close" className="space-y-2">
      <div className="flex items-baseline justify-between gap-2 px-0.5">
        <h2 className="text-xs font-bold uppercase tracking-wide text-gray-500 dark:text-gray-400">From last night's close</h2>
        <span className="text-xs text-gray-500 dark:text-gray-400">
          {left === 0 ? `all ${cars.length} sent up` : `${left} available${left < cars.length ? ` · ${cars.length - left} sent up` : ''}`}
        </span>
      </div>
      <ol className="rounded-2xl border border-sky-200 dark:border-sky-900 bg-sky-50/60 dark:bg-sky-950/30 divide-y divide-sky-100 dark:divide-sky-900">
        {cars.map(c => {
          const car = carOf(c);
          const where = [c.rentalClass, c.row ? `Row ${c.row}` : ''].filter(Boolean).join(' · ');
          return (
            <li key={c.id} className="flex items-center gap-3 px-3 py-2.5">
              <span className="min-w-0 flex-1">
                <span className="block font-mono text-sm font-bold text-gray-900 dark:text-gray-100">{c.plate}</span>
                {car && <span className="block truncate text-xs text-gray-500 dark:text-gray-400">{car}</span>}
                {where && <span className="block text-xs text-gray-500 dark:text-gray-400">{where}</span>}
              </span>
              {!onSent ? (
                c.sentAt && <span className="shrink-0 text-right text-xs font-bold text-sky-700 dark:text-sky-300">✈ sent {clockOf(c.sentAt)}</span>
              ) : c.sentAt ? (
                <button type="button" disabled={busy === c.id} onClick={() => onSent(c, false)}
                  aria-label={`${c.plate} sent up at ${clockOf(c.sentAt)}. Tap to put it back on the lot`}
                  className="shrink-0 min-h-9 text-right text-xs font-bold text-sky-700 dark:text-sky-300 cursor-pointer touch-manipulation disabled:opacity-40">
                  ✈ sent {clockOf(c.sentAt)}
                </button>
              ) : (
                <button type="button" disabled={busy === c.id} onClick={() => onSent(c, true)}
                  aria-label={`${c.plate}: mark sent up, a clean off Erin`}
                  className="shrink-0 min-h-11 rounded-xl border border-sky-300 dark:border-sky-700 bg-white dark:bg-gray-900 px-3 text-sm font-bold text-sky-800 dark:text-sky-200 cursor-pointer touch-manipulation active:scale-95 disabled:opacity-40">
                  ✈ Sent
                </button>
              )}
            </li>
          );
        })}
      </ol>
    </section>
  );
}
