// A re-held hold and the earlier releases it stands for — one damage, shown once.
//
// ⭐ WHY (Aaron, 2026-10-09, on LZM532): *"When there's a hold. And gets released on exception, then
// reheld for the same damage.. it shows multiple. Since it's the same. Would it be better to have it
// shown once. So when marking it as … done, would only need to tap one. In record it would still
// show as held, released, held again."*
//
// The repair picker listed every unresolved hold flat, so one hail damage appeared as two rows
// (ACTIVE Sep 30, RELEASED Aug 28). Ticking both wrote TWO repair rows for one repair and left the
// August release with no return date; ticking only the active one wrote one repair and closed the
// older hold as returned. Same event, two records, decided by which boxes got ticked.
//
// ⚠️ THE LINK IS THE IDENTITY (his ruling, same day: *"Agree"*). Only `linkedHoldId`, written by the
// re-hold flow, joins two holds. Never description, type or zones — two hail holds can be two storms,
// and a same-damage hold re-added with "+ Add hold" stays its own row.
//
// ⚠️ CHAINS ARE REAL: 10 of the 70 linked holds in the data on the day this was written link to a
// hold that is itself linked (held, released, re-held, released, re-held). So this walks the whole
// chain; closing only the first link would leave the oldest exception open behind a repaired car.

import { deriveHoldStatus, factsFromHold, type HoldDerivedStatus } from './vehicle-status';
import type { Hold } from '../types';

interface LinkHold {
  id: string;
  status: string;
  linkedHoldId?: string | null;
  release?: { releaseType: string; actualReturn?: string | null } | null;
}

export const isOpenException = (h: LinkHold): boolean =>
  h.status === 'RELEASED' && h.release?.releaseType === 'EXCEPTION' && !h.release.actualReturn;

export interface ReHoldSelection<T> {
  /** All holds newest-first. */
  sorted: T[];
  /** The single unambiguous hold to re-hold from, or null when the operator must pick explicitly. */
  defaultSource: T | null;
  /** True when there are multiple open exceptions, or no open exceptions across multiple earlier holds. */
  needsChoice: boolean;
  /** The holds offered to pick from when `needsChoice` is true. */
  choices: T[];
}

/**
 * Which earlier hold a re-hold should copy and link to (docs/bug-rehold-copies-newest-not-open-exception.md).
 *
 * Defaults ONLY when there is one clear answer: a single open exception (even if a newer hold was later
 * repaired), or a single earlier hold on the car. Multiple open exceptions — or multiple earlier holds with
 * no open exception — always ask the operator to pick instead of guessing silently.
 */
export function reHoldCandidates<T extends LinkHold & { flaggedAt: string }>(
  holds: readonly T[],
): ReHoldSelection<T> {
  const sorted = [...holds].sort((a, b) => new Date(b.flaggedAt).getTime() - new Date(a.flaggedAt).getTime());
  const openExceptions = sorted.filter(isOpenException);
  if (openExceptions.length === 1) {
    return { sorted, defaultSource: openExceptions[0], needsChoice: false, choices: openExceptions };
  }
  if (openExceptions.length > 1) {
    return { sorted, defaultSource: null, needsChoice: true, choices: openExceptions };
  }
  if (sorted.length === 1) {
    return { sorted, defaultSource: sorted[0], needsChoice: false, choices: sorted };
  }
  return { sorted, defaultSource: null, needsChoice: sorted.length > 1, choices: sorted };
}

/**
 * Every earlier hold in `hold`'s link chain that still holds an OPEN exception, nearest first.
 *
 * Walks THROUGH a link that is already closed (returned, repaired, pre-existing) to reach an older
 * one that is not, and stops on a missing hold or a loop.
 */
export function linkedOpenExceptionChain<T extends LinkHold>(
  hold: { id: string; linkedHoldId?: string | null },
  holds: readonly T[],
): T[] {
  const chain: T[] = [];
  const seen = new Set<string>([hold.id]);
  let next = hold.linkedHoldId ?? null;
  while (next && !seen.has(next)) {
    seen.add(next);
    const linked = holds.find(h => h.id === next);
    if (!linked) break;
    if (isOpenException(linked)) chain.push(linked);
    next = linked.linkedHoldId ?? null;
  }
  return chain;
}

export interface RepairRow<T> {
  /** The hold the operator resolves. */
  hold: T;
  /** Earlier open exceptions for the same damage, closed with it. Nearest first. */
  earlier: T[];
}

/**
 * The repair picker's rows: one per linked chain.
 *
 * A repairable hold is folded under a LATER repairable hold whose chain reaches it — exactly the
 * holds `linkedOpenExceptionChain` hands the repair to close, so the picker never hides a hold the
 * tap will not resolve. "Later" is by `flaggedAt`, which also means a loop in bad data can never
 * fold every row away.
 */
export function collapseRepairable<T extends LinkHold & { flaggedAt: string }>(
  repairable: readonly T[],
  holds: readonly T[],
): RepairRow<T>[] {
  const earlierOf = new Map<string, T[]>();
  const folded = new Set<string>();
  for (const h of repairable) {
    const earlier = linkedOpenExceptionChain(h, holds).filter(e => e.flaggedAt < h.flaggedAt);
    earlierOf.set(h.id, earlier);
    for (const e of earlier) folded.add(e.id);
  }
  return repairable
    .filter(h => !folded.has(h.id))
    .map(h => ({ hold: h, earlier: earlierOf.get(h.id) ?? [] }));
}

export interface RepairLanding {
  /** Where the car's status lands once the picked holds are repaired. */
  status: HoldDerivedStatus;
  /** Earlier open exceptions that close with the repair. */
  closes: Hold[];
}

/**
 * What a repair will DO, before it is confirmed — the same projection the write runs.
 *
 * ⚠️ The confirm used to print "The vehicle will be set to Clear" for every single-hold repair. It
 * was fixed text. Ticking one row of several, or a car carrying another hold or a pre-existing
 * release, still read Clear, and the car did not become it (found 2026-10-09 on the second pass over
 * the picker change, reading the confirm rendered for LUR307).
 */
export function projectRepair(holdIds: readonly string[], vehicleHolds: readonly Hold[]): RepairLanding {
  const closes = vehicleHolds
    .filter(h => holdIds.includes(h.id))
    .flatMap(t => linkedOpenExceptionChain(t, vehicleHolds))
    .filter((h, i, all) => !holdIds.includes(h.id) && all.findIndex(o => o.id === h.id) === i);
  const closed = new Set(closes.map(h => h.id));
  const projected = vehicleHolds.map(h => {
    if (holdIds.includes(h.id)) return { ...h, status: 'REPAIRED' as const };
    if (closed.has(h.id)) return { ...h, status: 'RETURNED' as const,
      release: h.release ? { ...h.release, actualReturn: 'projected' } : undefined };
    return h;
  });
  return { status: deriveHoldStatus(projected.map(factsFromHold)), closes };
}
