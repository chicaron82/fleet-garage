import { useMemo, useState } from 'react';
import { invalidTimeSpan } from '../../lib/ot';
import { useEscapeKey } from '../../hooks/useEscapeKey';
import { useSchedule } from '../../context/ScheduleContext';
import { useAuth } from '../../context/AuthContext';
import { useTeamMembers } from '../../hooks/useTeamMembers';
import { getTypeDefaults } from '../../lib/shiftDefaults';
import { ShiftTimeChips } from './ShiftTimeChips';
import { SwapShiftSheet } from './SwapShiftSheet';
import { canManageSchedule, isFullDayShift } from '../../types';
import type { ShiftType, ShiftWithUser } from '../../types';

const SHIFT_TYPE_OPTIONS: { value: ShiftType; label: string }[] = [
  { value: 'opening', label: 'Opening' },
  { value: 'mid',     label: 'Mid' },
  { value: 'closing', label: 'Closing' },
  { value: 'day-off', label: 'Day Off' },
  { value: 'pto',     label: 'PTO / Vacation' },
  { value: 'sick',    label: 'Sick Day' },
];

// A new shift pre-fills the type you last scheduled, so a run of openings doesn't
// mean re-picking off the Closing default every time. Falls back to closing.
const LAST_TYPE_KEY = 'fg.schedule.lastShiftType';
function rememberedShiftType(): ShiftType {
  try {
    const t = localStorage.getItem(LAST_TYPE_KEY);
    if (t && SHIFT_TYPE_OPTIONS.some(o => o.value === t)) return t as ShiftType;
  } catch { /* ignore */ }
  return 'closing';
}

type AddProps = {
  mode: 'add';
  initialDate: string;
  initialUserId?: string;
  /** When set, the "For" picker is scoped to these (the staff visible in the
   *  grid) so scheduling one group doesn't list every other role. */
  visibleUserIds?: Set<string>;
  onClose: () => void;
};

type EditProps = {
  mode: 'edit';
  initial: ShiftWithUser;
  onClose: () => void;
};

type Props = AddProps | EditProps;

export function ShiftForm(props: Props) {
  const { createShift, updateShift, deleteShift, isPeakSeason } = useSchedule();
  const { user, activeBranch } = useAuth();
  const teamMembers = useTeamMembers();

  useEscapeKey(props.onClose);
  const isEdit = props.mode === 'edit';
  const existing = isEdit ? props.initial : null;

  // Managers + leads can enter a shift for someone else (self by default). The
  // list is everyone at the active branch — real users + board-only roster staff.
  const canSchedule = user ? canManageSchedule(user.role) : false;
  const [targetUserId, setTargetUserId] = useState(
    isEdit ? (existing?.userId ?? user?.id ?? '') : (props.initialUserId ?? user?.id ?? ''),
  );
  // Scope the picker to the staff currently visible in the grid (the group you're
  // viewing) when the caller passes that set — so scheduling the Floor doesn't wade
  // through drivers, CSRs, and managers. Self + the pre-targeted person are always
  // kept so the current selection can never fall out of the list.
  const scopedIds = props.mode === 'add' ? props.visibleUserIds : undefined;
  const pinnedId  = props.mode === 'add' ? props.initialUserId : undefined;
  const people = useMemo(
    () => teamMembers
      .filter(m => activeBranch === 'ALL' || m.branchId === activeBranch)
      .filter(m => !scopedIds || scopedIds.has(m.id) || m.id === pinnedId || m.id === user?.id)
      .sort((a, b) => (a.id === user?.id ? -1 : b.id === user?.id ? 1 : a.name.localeCompare(b.name))),
    [teamMembers, activeBranch, user?.id, scopedIds, pinnedId],
  );

  const initialShiftType: ShiftType = existing?.shiftType ?? rememberedShiftType();
  const initialDefaults = getTypeDefaults(isPeakSeason)[initialShiftType];

  const [date,      setDate]      = useState(existing?.date ?? (props.mode === 'add' ? props.initialDate : ''));
  const [shiftType, setShiftType] = useState<ShiftType>(initialShiftType);
  const [startTime, setStartTime] = useState(existing?.startTime ?? initialDefaults.start);
  const [endTime,   setEndTime]   = useState(existing?.endTime   ?? initialDefaults.end);
  const [notes,     setNotes]     = useState(existing?.notes     ?? '');
  const [saving,    setSaving]    = useState(false);
  const [error,     setError]     = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [showSwap, setShowSwap] = useState(false);

  const isDayOff = isFullDayShift(shiftType);

  const validate = (): string => {
    if (!date)                     return 'Date is required.';
    if (!isDayOff && !startTime)   return 'Start time is required.';
    if (!isDayOff && !endTime)     return 'End time is required.';
    // ⚠️ Not a string compare — an overnight span is legal; only a ZERO span is not. lib/ot.ts.
    if (!isDayOff && invalidTimeSpan(startTime, endTime)) return 'Start and end time can\u2019t be the same.';
    return '';
  };

  const handleSave = async () => {
    const err = validate();
    if (err) { setError(err); return; }
    setSaving(true);
    setError('');
    try {
      if (isEdit && existing) {
        await updateShift(existing.id, {
          date,
          shiftType,
          startTime: isDayOff ? undefined : startTime,
          endTime:   isDayOff ? undefined : endTime,
          notes:     notes.trim() || undefined,
        });
      } else {
        if (!user) return;
        await createShift({
          userId:    canSchedule ? (targetUserId || user.id) : user.id,
          date,
          shiftType,
          startTime: isDayOff ? undefined : startTime,
          endTime:   isDayOff ? undefined : endTime,
          notes:     notes.trim() || undefined,
        });
      }
      try { localStorage.setItem(LAST_TYPE_KEY, shiftType); } catch { /* ignore */ }
      props.onClose();
    } catch {
      setError('Failed to save. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!existing) return;
    setSaving(true);
    try {
      await deleteShift(existing.id);
      props.onClose();
    } catch {
      setError('Failed to delete. Please try again.');
      setSaving(false);
    }
  };

  return (
    <>
    {/* A swap that went through closes this form too: its fields still hold the shift as it was, and a Save here wrote
        that back over the swap. Aaron, 2026-12-03 (Rohan → Vladimir): "both show as 18:00 to 22:00".
        docs/ticket-swap-leaves-stale-shift-form.md */}
    {showSwap && existing && <SwapShiftSheet shift={existing} onClose={() => setShowSwap(false)} onDone={props.onClose} />}
    <div className="fixed inset-0 bg-black/50 z-50 flex items-end justify-center p-4" onClick={props.onClose}>
      <div
        className="bg-white dark:bg-gray-900 rounded-2xl w-full max-w-sm p-5 space-y-4 transition-colors"
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between">
          <h2 className="font-semibold text-gray-900 dark:text-gray-100 text-base">
            {isEdit ? 'Edit Shift' : 'Add Shift'}
          </h2>
          <button onClick={props.onClose} aria-label="Close" className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 text-xl cursor-pointer">×</button>
        </div>

        {/* Who — managers/leads scheduling for someone else (add mode only) */}
        {!isEdit && canSchedule && (
          <div>
            <label className="block text-xs font-medium text-gray-600 dark:text-gray-400 mb-1">For</label>
            <select
              value={targetUserId}
              onChange={e => setTargetUserId(e.target.value)}
              className="w-full px-3 py-2.5 rounded-lg border border-gray-300 dark:border-gray-700 text-sm text-gray-900 dark:text-gray-100 bg-white dark:bg-gray-950 focus:outline-none focus:ring-2 focus:ring-fg-yellow focus:border-transparent transition"
            >
              {people.map(p => (
                <option key={p.id} value={p.id}>
                  {p.id === user?.id ? 'Me' : p.name}{p.rosterOnly ? ' (roster)' : ''} · {p.role}
                </option>
              ))}
            </select>
          </div>
        )}

        {/* Date */}
        <div>
          <label className="block text-xs font-medium text-gray-600 dark:text-gray-400 mb-1">Date</label>
          <input
            type="date"
            value={date}
            onChange={e => setDate(e.target.value)}
            className="w-full px-3 py-2.5 rounded-lg border border-gray-300 dark:border-gray-700 text-sm text-gray-900 dark:text-gray-100 bg-white dark:bg-gray-950 focus:outline-none focus:ring-2 focus:ring-fg-yellow focus:border-transparent transition"
          />
        </div>

        {/* Shift type */}
        <div>
          <label className="block text-xs font-medium text-gray-600 dark:text-gray-400 mb-1">Shift Type</label>
          <select
            value={shiftType}
            onChange={e => {
              const t = e.target.value as ShiftType;
              setShiftType(t);
              const defaults = getTypeDefaults(isPeakSeason);
              setStartTime(defaults[t].start);
              setEndTime(defaults[t].end);
            }}
            className="w-full px-3 py-2.5 rounded-lg border border-gray-300 dark:border-gray-700 text-sm text-gray-900 dark:text-gray-100 bg-white dark:bg-gray-950 focus:outline-none focus:ring-2 focus:ring-fg-yellow focus:border-transparent transition"
          >
            {SHIFT_TYPE_OPTIONS.map(o => (
              <option key={o.value} value={o.value}>{o.label}</option>
            ))}
          </select>
        </div>

        {/* Times — hidden for day-off */}
        {!isDayOff && (
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-gray-600 dark:text-gray-400 mb-1">Start Time</label>
              <input
                type="time"
                value={startTime}
                onChange={e => setStartTime(e.target.value)}
                className="w-full px-3 py-2.5 rounded-lg border border-gray-300 dark:border-gray-700 text-sm text-gray-900 dark:text-gray-100 bg-white dark:bg-gray-950 focus:outline-none focus:ring-2 focus:ring-fg-yellow focus:border-transparent transition"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-600 dark:text-gray-400 mb-1">End Time</label>
              <input
                type="time"
                value={endTime}
                onChange={e => setEndTime(e.target.value)}
                className="w-full px-3 py-2.5 rounded-lg border border-gray-300 dark:border-gray-700 text-sm text-gray-900 dark:text-gray-100 bg-white dark:bg-gray-950 focus:outline-none focus:ring-2 focus:ring-fg-yellow focus:border-transparent transition"
              />
            </div>
          </div>
        )}

        {/* Quick-pick times, ranked by what is actually worked. */}
        {!isDayOff && (
          <ShiftTimeChips
            shiftType={shiftType}
            startTime={startTime}
            endTime={endTime}
            onPick={(st, en) => { setStartTime(st); setEndTime(en); }}
          />
        )}

        {/* Notes */}
        <div>
          <label className="block text-xs font-medium text-gray-600 dark:text-gray-400 mb-1">Notes <span className="font-normal text-gray-400">(optional)</span></label>
          <textarea
            rows={2}
            value={notes}
            onChange={e => setNotes(e.target.value)}
            placeholder="e.g. Covering for Belle"
            className="w-full px-3 py-2 rounded-lg border border-gray-200 dark:border-gray-700 text-xs text-gray-800 dark:text-gray-200 bg-gray-50 dark:bg-gray-950 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-fg-yellow focus:border-transparent transition resize-none"
          />
        </div>

        {error && <p className="text-xs text-red-500">{error}</p>}

        {/* Delete confirmation */}
        {confirmDelete && (
          <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg p-3 space-y-2">
            <p className="text-xs text-red-700 dark:text-red-400">Delete this shift?</p>
            <div className="flex gap-2">
              <button
                onClick={() => setConfirmDelete(false)}
                className="flex-1 py-1.5 border border-gray-300 dark:border-gray-600 text-gray-600 dark:text-gray-400 text-xs font-medium rounded-lg cursor-pointer hover:bg-gray-50 dark:hover:bg-gray-800 transition"
              >
                Cancel
              </button>
              <button
                onClick={handleDelete}
                disabled={saving}
                className="flex-1 py-1.5 bg-red-500 hover:bg-red-400 disabled:opacity-50 text-white text-xs font-semibold rounded-lg cursor-pointer transition"
              >
                Delete
              </button>
            </div>
          </div>
        )}

        {/* Swap / give away — managers, on an existing shift */}
        {!confirmDelete && isEdit && canSchedule && (
          <button
            onClick={() => setShowSwap(true)}
            className="w-full py-2 rounded-lg border border-gray-200 dark:border-gray-700 text-xs font-semibold text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-800 transition cursor-pointer"
          >
            ⇄ Swap / give away
          </button>
        )}

        {/* Actions */}
        {!confirmDelete && (
          <div className="flex gap-2">
            {isEdit && (
              <button
                onClick={() => setConfirmDelete(true)}
                className="px-3 py-2.5 border border-red-300 dark:border-red-700 text-red-600 dark:text-red-400 text-sm font-medium rounded-lg cursor-pointer hover:bg-red-50 dark:hover:bg-red-900/20 transition"
              >
                Delete
              </button>
            )}
            <button
              onClick={props.onClose}
              className="flex-1 py-2.5 border border-gray-300 dark:border-gray-700 text-gray-700 dark:text-gray-300 font-medium text-sm rounded-lg hover:bg-gray-50 dark:hover:bg-gray-800 transition cursor-pointer"
            >
              Cancel
            </button>
            <button
              onClick={handleSave}
              disabled={saving}
              className="flex-1 py-2.5 bg-gray-900 dark:bg-gray-100 hover:bg-gray-700 dark:hover:bg-gray-300 disabled:opacity-40 text-white dark:text-gray-900 font-semibold text-sm rounded-lg transition cursor-pointer"
            >
              {saving ? 'Saving…' : 'Save Shift'}
            </button>
          </div>
        )}
      </div>
    </div>
    </>
  );
}
