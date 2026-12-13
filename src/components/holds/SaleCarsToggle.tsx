import { hapticLight } from '../../lib/haptics';

interface Props {
  count: number;
  showSaleCars: boolean;
  onlySaleCars: boolean;
  onToggleShow: (checked: boolean) => void;
  onToggleOnly: () => void;
}

/**
 * Sale cars stay off the default Holds worklist behind a remembered checkbox (2026-09-10 / 2026-12-11):
 * unticked hides EVERY car with an ACTIVE `sale_car` hold (even when another hold keeps its status HELD),
 * and ticking reveals a 1-tap `Sale only` pill so they don't scatter across work pages.
 */
export function SaleCarsToggle({ count, showSaleCars, onlySaleCars, onToggleShow, onToggleOnly }: Props) {
  if (count <= 0) return null;
  return (
    <div className="-mt-2 flex flex-wrap items-center gap-2 py-1.5 text-xs text-gray-600 dark:text-gray-400">
      <label className="flex items-center gap-2 cursor-pointer select-none">
        <input
          type="checkbox"
          checked={showSaleCars}
          onChange={e => { hapticLight(); onToggleShow(e.target.checked); }}
          className="h-4 w-4 cursor-pointer accent-teal-600"
        />
        <span className="font-medium">Show sale cars</span>
        <span className="rounded-full border border-teal-200 dark:border-teal-800/40 bg-teal-100 dark:bg-teal-900/30 px-1.5 py-0.5 text-[10px] font-bold tabular-nums text-teal-700 dark:text-teal-400">
          🏷️ {count}
        </span>
        {!showSaleCars && <span className="text-gray-400 dark:text-gray-500">hidden · still searchable</span>}
      </label>
      {showSaleCars && (
        <button
          type="button"
          aria-pressed={onlySaleCars}
          onClick={() => { hapticLight(); onToggleOnly(); }}
          className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold transition cursor-pointer ${
            onlySaleCars
              ? 'bg-teal-600 text-white'
              : 'border border-teal-300 dark:border-teal-700/60 text-teal-700 dark:text-teal-300 hover:bg-teal-50 dark:hover:bg-teal-900/30'
          }`}
        >
          {onlySaleCars ? '✓ Sale only' : 'Sale only'}
        </button>
      )}
    </div>
  );
}
