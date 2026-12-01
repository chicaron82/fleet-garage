// The clopen carryover (migration 174, docs/ticket-clopen-carryover.md): last night's Available cars on this morning's
// bay log, each ✈ Sent when a driver takes it. Aaron, 2026-11-30: *"they'll be on the lot tomorrow morning. and i could
// mark them up as sent when the drivers take them"*. A Sent takes a clean off Erin's count (*"yes it should take off a
// clean"*); the server does both, and the count itself arrives by useLotBay's realtime.
import { useCallback, useEffect, useState } from 'react';
import { loadCarryover, type CarryCar } from '../lib/closingInventoryArchive';
import { postLotSignedIn } from './useLotPin';

/** `lastNight`: the shift-day before today. `show`: the page's note bar (with its 5-second Undo). */
export function useCarryover(lastNight: string, by: string, show: (msg: string, undo?: () => void) => void) {
  const [cars, setCars] = useState<CarryCar[] | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  // The read, as the repo's other day-loaders do it: the promise sets state, never the effect body (react-hooks rule).
  const load = useCallback(() => { void loadCarryover(lastNight).then(got => { if (got) setCars(got); }); }, [lastNight]);

  useEffect(() => {
    let live = true;
    const read = () => { void loadCarryover(lastNight).then(got => { if (live && got) setCars(got); }); };
    read();
    // A phone that slept through the drivers' run reads fresh when it wakes (another phone may have marked them).
    const onVisible = () => { if (document.visibilityState === 'visible') read(); };
    document.addEventListener('visibilitychange', onVisible);
    return () => { live = false; document.removeEventListener('visibilitychange', onVisible); };
  }, [lastNight]);

  /** One write and its answer. Undefined = it didn't save (already said, and the list re-read from the server). */
  const put = useCallback(async (car: CarryCar, sent: boolean): Promise<{ at: string | null; warning: string | null } | undefined> => {
    setBusy(car.id);
    const res = await postLotSignedIn({ action: 'bayCarrySent', id: car.id, sent, by });
    setBusy(null);
    if (!res.ok) {
      show(res.error ?? 'That did not save. Try again.');
      load();   // the server's word on where the car stands, never a guess
      return undefined;
    }
    const at = (res.json.carry as { sent_up_at?: string | null } | undefined)?.sent_up_at ?? null;
    setCars(prev => prev?.map(c => (c.id === car.id ? { ...c, sentAt: at } : c)) ?? prev);
    const warning = typeof res.json.warning === 'string' ? res.json.warning : null;
    if (warning) show(warning);
    else if (!sent) show(`${car.plate} back on the lot · the clean back on Erin`);
    return { at, warning };
  }, [by, load, show]);

  /** ✈ Sent carries the note bar's 5-second Undo; a take-back is its own tap on the line. */
  const mark = useCallback(async (car: CarryCar, sent: boolean): Promise<void> => {
    const out = await put(car, sent);
    if (sent && out && !out.warning) show(`${car.plate} ✈ sent up · a clean off Erin`, () => void put({ ...car, sentAt: out.at }, false));
  }, [put, show]);

  return { cars, busy, mark };
}
