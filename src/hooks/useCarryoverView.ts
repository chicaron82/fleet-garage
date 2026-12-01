// The read-only /lot/view's copy of "From last night's close" (docs/ticket-lot-view-carryover.md). No writes: it reads
// last night's Available cars and their ✈ sent stamps, and names them itself (this page has no fleet context). It
// re-reads every minute and on wake, like the page's crew line, so a car marked on his phone shows here within a minute.
import { useEffect, useState } from 'react';
import { loadCarryNames, loadCarryover, type CarryCar } from '../lib/closingInventoryArchive';
import { vehicleNameText } from '../lib/vehicleName';

export function useCarryoverView(lastNight: string) {
  const [cars, setCars] = useState<CarryCar[] | null>(null);
  const [names, setNames] = useState<Map<string, string>>(() => new Map());

  useEffect(() => {
    let live = true;
    const read = () => {
      void loadCarryover(lastNight).then(async got => {
        if (!live || !got) return;
        setCars(got);
        const vs = await loadCarryNames(got);
        if (!live) return;
        setNames(new Map([...vs].map(([id, v]) => [id, [vehicleNameText(v), v.color].filter(Boolean).join(' · ')])));
      });
    };
    read();
    const tick = setInterval(read, 60_000);
    const onVisible = () => { if (document.visibilityState === 'visible') read(); };
    document.addEventListener('visibilitychange', onVisible);
    return () => { live = false; clearInterval(tick); document.removeEventListener('visibilitychange', onVisible); };
  }, [lastNight]);

  const carOf = (c: CarryCar) => (c.vehicleId ? names.get(c.vehicleId) ?? '' : '');
  return { cars, carOf };
}
