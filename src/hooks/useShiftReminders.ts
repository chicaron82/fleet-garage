// The reminders filed for THIS shift, for My Day (2026-12-04, docs/ticket-bay-board-replaces-whiteboard.md). Aaron: *"how
// bout moving reminders to "My Day""*. Effie's propose_reminder files a shift_board note stamped at the start of his NEXT
// shift-day (whiteboardReminder.ts), so the ones for today are exactly those stamped inside today's shift-day: nothing
// stale can show, with no archive sweep needed (the whiteboard tab that ran one is retired). Done archives one by hand.
import { useCallback, useEffect, useState } from 'react';
import { supabase, writeWithRefresh } from '../lib/supabase';
import { shiftDateStr, shiftDayStartISO } from '../lib/shiftDay';

export interface ShiftReminder { id: string; body: string }

export function useShiftReminders(branchId: string | null | undefined, userId: string | null | undefined) {
  const [reminders, setReminders] = useState<ShiftReminder[]>([]);

  const read = useCallback(() => {
    if (!branchId) return;
    void supabase.from('whiteboard_notes').select('id, body')
      .eq('branch_id', branchId).eq('section', 'shift_board').eq('status', 'active')
      .gte('created_at', shiftDayStartISO(shiftDateStr(0))).lt('created_at', shiftDayStartISO(shiftDateStr(1)))
      .order('created_at', { ascending: true })
      .then(({ data, error }) => { if (!error) setReminders((data ?? []) as ShiftReminder[]); });
  }, [branchId]);

  useEffect(() => { read(); }, [read]);

  const done = useCallback(async (id: string) => {
    setReminders(r => r.filter(x => x.id !== id));
    const { error } = await writeWithRefresh(() => supabase.from('whiteboard_notes')
      .update({ status: 'archived', archived_at: new Date().toISOString(), archived_by_id: userId ?? 'system' }).eq('id', id));
    if (error) read();
  }, [read, userId]);

  return { reminders, done };
}
