// "From the bay" (migration 176, docs/ticket-bay-board-replaces-whiteboard.md): the lines showing now, live. Read by FG's
// Lot Lookout (where he writes them) and by the read-only page (anon). Same habits as useLotBay: one channel name per
// mount, a read on every (re)subscribe, on waking, and when signal returns; and a tick, so a Today line leaves at the
// cutover without anyone touching it.
import { useCallback, useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { shiftDateStr } from '../lib/shiftDay';
import { isOnBoard } from '../../api/_lib/lotBayBoard';
import { postLotSignedIn } from './useLotPin';

export interface BoardLine { id: number; body: string; lasts: 'today' | 'cleared'; shiftDay: string }
interface BoardRow { id: number; body: string; lasts: string; shift_day: string; cleared_at: string | null }

let channelSeq = 0;

export function useBayBoard() {
  const [rows, setRows] = useState<BoardRow[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [today, setToday] = useState(shiftDateStr());

  const read = useCallback(() => {
    void supabase.from('lot_bay_board').select('id, body, lasts, shift_day, cleared_at').is('cleared_at', null)
      .order('created_at', { ascending: true })
      .then(({ data, error }) => { if (!error) setRows((data ?? []) as BoardRow[]); setLoaded(true); });
  }, []);

  useEffect(() => {
    read();
    let joined = false;
    const channel = supabase
      .channel(`lot-bay-board-${channelSeq++}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'lot_bay_board' }, () => read())
      .subscribe(status => { if (status === 'SUBSCRIBED') { if (joined) read(); joined = true; } });
    const tick = setInterval(() => setToday(shiftDateStr()), 60_000);
    const onVisible = () => { if (document.visibilityState === 'visible') { setToday(shiftDateStr()); read(); } };
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('online', read);
    return () => {
      void supabase.removeChannel(channel);
      clearInterval(tick);
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('online', read);
    };
  }, [read]);

  const lines: BoardLine[] = rows.filter(r => isOnBoard(r, today))
    .map(r => ({ id: r.id, body: r.body, lasts: r.lasts as BoardLine['lasts'], shiftDay: r.shift_day }));

  /** His writes go through api/lot.ts, signed in (the table is read-only to every browser key). */
  const add = useCallback(async (body: string, lasts: BoardLine['lasts']) => {
    const r = await postLotSignedIn({ action: 'boardAdd', body, lasts });
    if (r.ok) read();
    return r.ok ? null : (r.error ?? 'That line did not save.');
  }, [read]);
  const clear = useCallback(async (id: number) => {
    const r = await postLotSignedIn({ action: 'boardClear', id });
    read();
    return r.ok ? null : (r.error ?? 'That line did not clear.');
  }, [read]);

  return { lines, loaded, today, add, clear };
}
