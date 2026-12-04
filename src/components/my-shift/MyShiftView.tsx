import { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import { ModuleHeader } from '../shared/ModuleHeader';
import { useWashbayContext } from '../../context/WashbayContext';
import { useSchedule } from '../../context/ScheduleContext';
import { toISO } from '../../lib/schedule-helpers';
import { WashbayClosingLog } from '../washbay/WashbayClosingLog';
import { HandoffForm } from '../washbay/HandoffForm';
import { AfternoonCheckIn } from '../check-in/AfternoonCheckIn';
import { MidShiftCheckIn } from '../check-in/MidShiftCheckIn';
import { ShiftSummarySection } from '../analytics/ShiftSummarySection';
import { ShiftRatesCard } from '../analytics/ShiftRatesCard';
import { ShiftReportExport } from '../analytics/ShiftReportExport';
import { PayEstimateCard } from './PayEstimateCard';
import { FuelPumpReadings } from './FuelPumpReadings';
import { PastGasSheet } from './PastGasSheet';
import { AirportFlipSection } from './AirportFlipSection';
import { PendingWritesSection } from '../pending/PendingWritesSection';
import { EffieAuditSection } from '../pending/EffieAuditSection';
import { EffieMisfiresSection } from '../pending/EffieMisfiresSection';
import { KeytagAuditSection } from './KeytagAuditSection';
import { HybridGapsSection } from './HybridGapsSection';
import { ClosingInventorySection } from './ClosingInventorySection';
import { localDateStr } from '../../hooks/useFleetBalance';
import { useFleetBalanceContext } from '../../context/FleetBalanceContext';
import { FleetBalanceEntryForm } from '../vehicle';
import { businessDateOf } from '../../lib/shiftDay';
import type { LotStatus, HandoffNote } from '../../types';
import { ShiftLogPhotoView } from '../washbay/ShiftLogPhotoView';
import { canLogHandoff } from '../../types';

// ── Style helpers ──────────────────────────────────────────────────────────────

const LOT_STATUS_BANNER: Record<LotStatus, { bg: string; border: string; text: string; dot: string }> = {
  zeroed:     { bg: 'bg-green-50 dark:bg-green-900/20',   border: 'border-green-200 dark:border-green-800',   text: 'text-green-800 dark:text-green-300',   dot: 'bg-green-500' },
  manageable: { bg: 'bg-yellow-50 dark:bg-yellow-900/20', border: 'border-yellow-200 dark:border-yellow-800', text: 'text-yellow-800 dark:text-yellow-300', dot: 'bg-yellow-500' },
  backlog:    { bg: 'bg-red-50 dark:bg-red-900/20',       border: 'border-red-200 dark:border-red-800',       text: 'text-red-800 dark:text-red-300',       dot: 'bg-red-500' },
};

// ── HandoffSection ─────────────────────────────────────────────────────────────

function HandoffSection({ latestHandoff, canLog, onLogHandoff }: {
  latestHandoff: HandoffNote | undefined;
  canLog: boolean;
  onLogHandoff: () => void;
}) {
  const isToday = latestHandoff ? businessDateOf(latestHandoff.loggedAt) === localDateStr(0) : false;

  if (!latestHandoff || !isToday) {
    // ⚠️⚠️ THIS IS A SOLID BUTTON BECAUSE A DASHED ONE COST HIM A TAP, EVERY DAY (Aaron,
    // 2026-09-16): *"why I need to tap log shift hand-off twice before I can actually log
    // anything"* — then, pinning it exactly: *"Shift hand-off, then log shift hand-off."*
    //
    // Nothing was broken. `StepSection` renders its COLLAPSED state as a dashed, rounded, full-width
    // `py-3` grey row, and this CTA was a dashed, rounded, full-width `py-3` grey row — so the first
    // tap swapped a placeholder for a near-identical placeholder IN THE SAME SLOT. One shade of
    // grey, one font weight, and ▶ becoming → were the entire difference. The tap worked; it just
    // did not LOOK like it had, so the honest reading of the screen was "that did nothing."
    //
    // ⭐ The rule: **a dashed border means "nothing here yet"; an action must not wear it.** This is
    // the section's primary action, so it takes the same solid `bg-fg-yellow` the Check In button
    // above it uses — now expanding visibly turns an empty step into a thing to press.
    //
    // ⚠️ And note WHEN it bit: only while no hand-off exists. Once one is logged this renders a
    // coloured status card and the ambiguity disappears — so the failure mode lived exactly in the
    // state where he needed the button. A bug that hides once you have succeeded once is one only
    // the operator can report; no gate would have asked.
    return (
      <button type="button" onClick={onLogHandoff}
        className="w-full py-3 rounded-xl bg-fg-yellow hover:bg-fg-yellow-hi text-gray-900 text-sm font-semibold transition cursor-pointer">
        Log Morning Shift Handoff →
      </button>
    );
  }

  const s = LOT_STATUS_BANNER[latestHandoff.lotStatus];
  const time = new Date(latestHandoff.loggedAt).toLocaleTimeString('en-CA', { hour: '2-digit', minute: '2-digit', hour12: false });

  // ⭐⭐ THE WHOLE CARD IS THE EDIT TARGET (Aaron, 2026-09-16: *"Show it if already logged, with tap
  // to edit."*) — not a small "Log again" link in the corner. The card already SHOWS the hand-off,
  // so showing it and letting him tap it is one affordance instead of two, and the tap target is
  // the card rather than a 40px word. The corner still carries "Edit →" as the visible signal that
  // the card does something; both fire the same handler.
  //
  // ⚠️ A <div onClick> would be a trap for the keyboard and for the ⓘ readers, so when he can log,
  // the card IS the button. When he cannot, it stays a plain div — a disabled-looking button that
  // does nothing is worse than no button ([[feedback_blank_is_an_answer]]).
  const Card = canLog ? 'button' : 'div';
  return (
    <Card
      {...(canLog ? { type: 'button' as const, onClick: onLogHandoff, 'aria-label': 'Edit today’s shift handoff' } : {})}
      className={`w-full text-left rounded-xl border px-4 py-3 space-y-2 transition-colors ${s.bg} ${s.border} ${canLog ? 'cursor-pointer hover:brightness-95 dark:hover:brightness-110' : ''}`}
    >
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className={`w-2 h-2 rounded-full shrink-0 ${s.dot}`} />
          <p className={`text-xs font-semibold uppercase tracking-wide ${s.text}`}>
            {latestHandoff.lotStatus.charAt(0).toUpperCase() + latestHandoff.lotStatus.slice(1)} · Shift Handoff
          </p>
        </div>
        {canLog && <span className={`text-xs font-semibold ${s.text}`} aria-hidden="true">Edit →</span>}
      </div>
      <div className={`flex gap-4 text-xs ${s.text}`}>
        <span><strong>{latestHandoff.fullPages * 19 + latestHandoff.lastPageEntries}</strong> cars cleaned this shift</span>
        <span>team of <strong>{latestHandoff.teamSize}</strong></span>
      </div>
      {latestHandoff.notes && <p className={`text-xs ${s.text} opacity-80`}>{latestHandoff.notes}</p>}

      {/* ⚠️ THE HALF THAT WAS MISSING UNTIL 2026-08-18. The photo field shipped on BOTH shift logs
          in `1c92130`, and only the closing log ever got a way to look at the result — so every
          board photo taken at hand-off uploaded, saved, mapped back into this very object, and was
          rendered by nothing. Aaron found it by asking "does the photo I take of the board show up
          anywhere?", which no gate could have asked. Same renderer as the close, so the two can't
          drift apart again. */}
      <ShiftLogPhotoView url={latestHandoff.photoUrl} alt="The board at hand-off" caption="Logged with this hand-off" />

      <p className={`text-[10px] ${s.text} opacity-60`}>Logged by {latestHandoff.loggedByName} · {time}</p>
    </Card>
  );
}

// ── StepSection ───────────────────────────────────────────────────────────────
// Collapsed: dashed placeholder row (tappable to jump ahead). Expanded: children.

function StepSection({ title, open, onToggle, children }: {
  title: string; open: boolean; onToggle: () => void; children: React.ReactNode;
}) {
  if (!open) {
    return (
      <button type="button" onClick={onToggle}
        className="w-full rounded-xl border border-dashed border-gray-200 dark:border-gray-700 px-4 py-3 flex items-center justify-between text-sm font-medium text-gray-400 dark:text-gray-500 hover:border-gray-300 dark:hover:border-gray-600 hover:text-gray-600 dark:hover:text-gray-400 transition-colors cursor-pointer">
        <span>{title}</span>
        <span className="text-xs">▶</span>
      </button>
    );
  }
  return <>{children}</>;
}

// ── Main component ─────────────────────────────────────────────────────────────

export function MyShiftView({ onOpenVehicle }: {
  /** Threaded from App.tsx exactly as AnalyticsView's is — the cards that NAME a car should be able
   *  to open it. Optional so the view still renders anywhere it isn't wired. */
  onOpenVehicle?: (vehicleId: string) => void;
}) {
  const { user, activeBranch } = useAuth();
  const { latestHandoff, loadError, reload } = useWashbayContext();
  const { shifts } = useSchedule();

  const todayISO          = toISO(new Date());
  const isScheduledToday  = shifts.some(s => s.userId === user!.id && s.date === todayISO);
  const isMidShift        = shifts.some(s => s.userId === user!.id && s.date === todayISO && s.shiftType === 'mid');
  const isManagementRole  = ['Lead VSA', 'Branch Manager', 'Operations Manager'].includes(user!.role);
  const canSeeCheckIn     = isScheduledToday || isManagementRole;

  const { upsertEntry, getTodayEntry, getProjection } = useFleetBalanceContext();

  const handoffDoneToday  = !!latestHandoff && businessDateOf(latestHandoff.loggedAt) === localDateStr(0);
  const [activeTab, setActiveTab]             = useState<'closing-duties' | 'summary'>('closing-duties');
  const [showHandoffForm, setShowHandoffForm] = useState(false);
  // ⭐⭐ THE HAND-OFF IS NEVER COLLAPSED (Aaron, 2026-09-16: *"Yes just open. That's the reason for
  // the complaint. Why I need to tap twice to log something."*)
  //
  // It used to seed `useState(checkInDoneToday)` — collapsed until the mid-shift check-in was done,
  // on the theory that the hand-off is a LATER step. That theory cost a tap on every single shift,
  // in both states: collapsed → expand → then act. Progressive disclosure is only worth a tap when
  // it hides complexity, and what it was hiding was one button.
  //
  // ⚠️ Kept for `closingLogOpen`, deliberately: the closing log expands into a whole multi-field
  // form, so gating it behind the hand-off is real staging rather than a toll booth.
  const [handoffOpen, setHandoffOpen]         = useState(true);
  const [closingLogOpen, setClosingLogOpen]   = useState(handoffDoneToday);
  const [airportFlipOpen, setAirportFlipOpen] = useState(true); // surfaced high + open: the no-HIR flip tool is what he opens My Shift for mid-shift

  // The hand-off's re-open effect went with its seed — it only ever set `true`, which is now the
  // initial value, so it had nothing left to do.
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { if (handoffDoneToday)  setClosingLogOpen(true); }, [handoffDoneToday]);

  if (loadError) {
    return (
      <div className="flex flex-col items-center justify-center min-h-64 gap-4 text-center px-4">
        <p className="text-sm text-gray-500 dark:text-gray-400">Failed to load shift data. Check your connection.</p>
        <button
          type="button"
          onClick={reload}
          className="px-4 py-2 rounded-lg bg-fg-yellow hover:bg-fg-yellow-hi text-black text-sm font-semibold transition cursor-pointer"
        >
          Retry
        </button>
      </div>
    );
  }

  const today = new Date().toLocaleDateString('en-CA', {
    weekday: 'long', year: 'numeric', month: 'long', day: 'numeric',
  });

  return (
    <div className="py-6 space-y-5">

      {/* Header */}
      <ModuleHeader title="My Shift" subtitle={today} />

      {/* Tab strip */}
      <div className="flex bg-gray-100 dark:bg-gray-800 rounded-xl p-1 gap-1 transition-colors">
        {([
          { id: 'closing-duties', label: 'Shift Duties' },
          { id: 'summary',        label: 'Shift Summary' },
        ] as const).map(tab => (
          <button key={tab.id} type="button" onClick={() => setActiveTab(tab.id)}
            className={`flex-1 py-2 rounded-lg text-sm font-semibold transition-colors cursor-pointer ${
              activeTab === tab.id
                ? 'bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 shadow-sm'
                : 'text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-300'
            }`}>
            {tab.label}
          </button>
        ))}
      </div>

      {/* Read the tags FG couldn't — one car at a time, between cars, no API spend */}
      <KeytagAuditSection onOpenVehicle={onOpenVehicle} />

      {/* An older sheet's odos, on the day it was written (migration 168). In place, like the key audit beside it:
          *"i feel like it's something that should be integrated in. like the key audit"* (2026-11-10). */}
      <PastGasSheet />

      {/* Cars the fleet's own data says are hybrids that nobody flagged — found without him having
          handled the car. Self-hides when empty. */}
      <HybridGapsSection onOpenVehicle={onOpenVehicle} />

      {/* Step 3 of the closing checklist. Collapsed — most nights he is not closing. */}
      <ClosingInventorySection />

      {/* Effie's staged writes — review/approve when you have a minute (self-hides when empty) */}
      <PendingWritesSection />

      {/* Where Effie misfires — the tuning signal grouped from rejected writes (self-hides when empty) */}
      <EffieMisfiresSection />

      {/* Shift Duties */}
      {activeTab === 'closing-duties' && (
        <>
          <StepSection title="Airport Flip" open={airportFlipOpen} onToggle={() => setAirportFlipOpen(o => !o)}>
            <AirportFlipSection />
          </StepSection>
          <FleetBalanceEntryForm
            onSubmit={(out, inc) => upsertEntry(localDateStr(), out, inc, user!.id)}
            todayEntry={getTodayEntry()}
            projection={getProjection()}
          />
          {canSeeCheckIn && (isMidShift ? <MidShiftCheckIn /> : <AfternoonCheckIn />)}
          <StepSection title="Shift Handoff" open={handoffOpen} onToggle={() => setHandoffOpen(o => !o)}>
            <HandoffSection latestHandoff={latestHandoff} canLog={canLogHandoff(user!.role)} onLogHandoff={() => setShowHandoffForm(true)} />
          </StepSection>
          <StepSection title="Closing Log" open={closingLogOpen} onToggle={() => setClosingLogOpen(o => !o)}>
            <WashbayClosingLog />
          </StepSection>
          <FuelPumpReadings user={user!} />
        </>
      )}

      {/* Shift Summary */}
      {activeTab === 'summary' && (
        <>
          <ShiftRatesCard />
          <ShiftSummarySection activeBranch={activeBranch} />
          <ShiftReportExport date={localDateStr(0)} />
          <PayEstimateCard />
        </>
      )}

      {/* The Whiteboard tab retired 2026-12-04 (6 notes ever, the last in July): what he writes for others is Lot
          Lookout's "From the bay", and Effie's next-shift reminders show on My Day. docs/ticket-bay-board-replaces-whiteboard.md */}

      {/* ⭐ Effie's write history — LAST ON PURPOSE (Aaron, 2026-09-19). It is a provenance trail he
          reads rarely and never acts on mid-shift, so it sits below the work. Self-hides when empty. */}
      <EffieAuditSection />

      {/* Handoff form */}
      {/* `existing` only when today's — so tapping the card EDITS today's entry, while a stale
          hand-off from a previous shift-day correctly opens a fresh one. */}
      {showHandoffForm && (
        <HandoffForm
          onClose={() => setShowHandoffForm(false)}
          existing={handoffDoneToday ? latestHandoff : undefined}
        />
      )}

    </div>
  );
}
