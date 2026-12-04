// Reminders for this shift, on My Day (2026-12-04, docs/ticket-bay-board-replaces-whiteboard.md). Aaron: *"how bout moving
// reminders to "My Day""*. The ones he asked Effie for last shift, on the screen he opens first. Silent when there are none.
import { useAuth } from '../../context/AuthContext';
import { useShiftReminders } from '../../hooks/useShiftReminders';

export function ShiftRemindersCard() {
  const { user } = useAuth();
  const { reminders, done } = useShiftReminders(user?.branchId, user?.id);
  if (!reminders.length) return null;
  return (
    <section aria-label="Reminders for this shift" className="space-y-2">
      <h2 className="px-1 text-xs font-bold uppercase tracking-wide text-gray-500 dark:text-gray-400">📋 Reminders for this shift</h2>
      <ul className="rounded-2xl border border-blue-200 dark:border-blue-800/50 bg-blue-50 dark:bg-blue-900/20 divide-y divide-blue-100 dark:divide-blue-800/40">
        {reminders.map(r => (
          <li key={r.id} className="flex items-center gap-3 px-4 py-2.5">
            <span className="min-w-0 flex-1 text-sm text-gray-900 dark:text-gray-100">{r.body}</span>
            <button type="button" onClick={() => void done(r.id)}
              className="shrink-0 min-h-9 rounded-lg border border-blue-300 dark:border-blue-700 px-3 text-xs font-semibold text-blue-800 dark:text-blue-200 cursor-pointer">
              Done
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
