// A logged run, told afterwards (docs/ticket-vsa-run-is-a-timer.md). Aaron, 2026-12-03: *"what if we made the log editable.
// and that's where i can change the authorization and add reason (if there's an extended delay)"*. The run itself is a
// timer now; this is where who sent him, and why it ran long, get said, only when there is something to say.
import { useState } from 'react';
import { Pill } from './VSATripComponents';
import type { Authorization } from '../../lib/vsa-trip';

/** A reason is a line, not a report. */
export const TRIP_REASON_MAX = 120;

export interface TripEdit { authorization: Authorization; notes: string }

export function TripEditor({ authorization, notes, focusReason = false, onSave, onCancel }: {
  authorization: Authorization | undefined;
  notes: string | undefined;
  /** Opened from "+ Why so long?": straight to the reason. */
  focusReason?: boolean;
  onSave: (edit: TripEdit) => Promise<boolean>;
  onCancel: () => void;
}) {
  const [auth, setAuth] = useState<Authorization>(authorization ?? 'PERSONAL');
  const [reason, setReason] = useState(notes ?? '');
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);

  const save = async () => {
    setSaving(true);
    setFailed(false);
    const ok = await onSave({ authorization: auth, notes: reason.trim().replace(/\s+/g, ' ') });
    setSaving(false);
    if (!ok) setFailed(true);
  };

  return (
    <div role="group" aria-label="Edit this run" className="mt-3 space-y-2.5 border-t border-gray-100 dark:border-gray-800 pt-3">
      <p className="text-[11px] font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">Who sent you</p>
      <div className="flex gap-2">
        <Pill label="Personal" active={auth === 'PERSONAL'} onClick={() => setAuth('PERSONAL')} />
        <Pill label="Lead / Sr VSA" active={auth === 'LEAD_VSA'} onClick={() => setAuth('LEAD_VSA')} />
        <Pill label="Management" active={auth === 'MANAGEMENT'} onClick={() => setAuth('MANAGEMENT')} />
      </div>
      <label className="block">
        <span className="text-[11px] font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">Reason, if it ran long</span>
        <input type="text" value={reason} maxLength={TRIP_REASON_MAX} autoFocus={focusReason}
          onChange={e => setReason(e.target.value)} placeholder="e.g. waited for the shuttle"
          className="mt-1 w-full min-h-10 rounded-lg border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-900 px-3 text-sm text-gray-900 dark:text-gray-100" />
      </label>
      {failed && <p role="alert" className="text-xs font-semibold text-red-700 dark:text-red-400">That didn't save. Try again.</p>}
      <div className="flex gap-2">
        <button type="button" onClick={onCancel}
          className="flex-1 py-2 rounded-lg border border-gray-300 dark:border-gray-600 text-sm font-semibold text-gray-700 dark:text-gray-300 cursor-pointer">
          Cancel
        </button>
        <button type="button" onClick={() => void save()} disabled={saving}
          className="flex-1 py-2 rounded-lg bg-green-600 hover:bg-green-500 disabled:opacity-50 text-white text-sm font-semibold cursor-pointer">
          {saving ? 'Saving…' : 'Save'}
        </button>
      </div>
    </div>
  );
}
