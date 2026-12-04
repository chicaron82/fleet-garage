import { useState, type Dispatch, type SetStateAction } from 'react';
import { insertAutoTripEntry } from '../../lib/tripEnd';
import { localDateStr } from '../../hooks/useFleetBalance';
import { createOrEnrichRegistry } from '../../lib/vehicleRegistry';
import { useActiveSessions } from '../../context/ActiveSessionsContext';
import { TripStartForm, type TripStartInfo } from './TripStartForm';
import { OffStandardTimeLog } from '../off-standard/OffStandardTimeLog';
import { TripList } from './TripList';
import type { TripEdit } from './TripEditor';
import { writeOrEnqueue } from '../../lib/vsaTripWrite';
import { runEditPatch } from '../../lib/vsa-trip';
import { ModuleHeader } from '../shared/ModuleHeader';
import type { TripRun } from '../../data/trips';
import type { User } from '../../types';

interface Props {
  user: User;
  today: string;
  /** From the scan-router's "Start trip" — pre-fills the trip form's plate. */
  prefillPlate?: string;
  /** Bumped per scan so a repeat scan of the same tag re-fills (see Screen.prefillNonce). */
  prefillNonce?: number;
  /** Scan-router "Start trip" → fire a Routine Transport run on arrival (land on the live timer). */
  autoStart?: boolean;
  liveTrips: TripRun[];
  setLiveTrips: Dispatch<SetStateAction<TripRun[]>>;
}

/** VSA / Lead-VSA movement screen: Movement Log + Off-Standard Time tabs. Both
 *  tabs stay mounted so the OTH timer survives switches. Owns its own tab +
 *  off-standard-refresh state — separate from the driver/management view. */
export function MovementLogVsaView({ user, today, prefillPlate, prefillNonce, autoStart, liveTrips, setLiveTrips }: Props) {
  const [offStandardRefresh, setOffStandardRefresh] = useState(0);
  // One-way ("staying here") end of an airport run = the VSA stayed to flip returns. Bumping this
  // signals OffStandardTimeLog to auto-start the flipping timer (see lib/autoStartSignal).
  const [autoFlipSignal, setAutoFlipSignal] = useState(0);
  // Tab is context-owned so a pill tap (from anywhere in the shell) selects it as
  // controlled state — no consume-and-clear signal, no effect.
  const { refresh: refreshActiveSessions, movementTab: activeTab, setMovementTab: setActiveTab } = useActiveSessions();

  const myLiveTrips = liveTrips.filter(t => t.driverId === user.id);
  // His run, told afterwards (docs/ticket-vsa-run-is-a-timer.md): who sent him, and why it ran long. Two columns, nothing else.
  const editRun = async (id: string, edit: TripEdit) => {
    const patch = runEditPatch(edit);
    const { ok } = await writeOrEnqueue('update', patch, 'id', id);
    if (ok) setLiveTrips(prev => prev.map(t => (t.id === id ? { ...t, authorization: patch.auth_type, notes: patch.notes ?? undefined } : t)));
    return ok;
  };

  const handleTripStarted = (info: TripStartInfo) => {
    refreshActiveSessions(); // surface the pill the moment a trip starts
    if (info.vehiclePlate) {
      void createOrEnrichRegistry({
        branchId: user.branchId,
        plate: info.vehiclePlate,
        dispatchedAt: info.departTime,
      });
    }
  };

  const handleTripComplete = (trip: TripRun) => {
    refreshActiveSessions(); // trip ended — drop the pill
    setLiveTrips(prev => [trip, ...prev.filter(t => t.id !== trip.id)]);

    // "Staying here" (one-way): stayed at the airport to flip returns. Auto-start the flipping
    // timer AND switch to the off-standard tab so the running timer is visible, not a silent start.
    if (trip.oneWay) {
      setAutoFlipSignal(n => n + 1);
      setActiveTab('off-standard');
    }

    // The run's own off-standard entry, ≥ 5 min (lib/tripEnd, shared with the header pill's end).
    if (trip.isVsaInterruption) {
      void insertAutoTripEntry(user, trip.departTime, trip.arriveTime, localDateStr(0)).then(wrote => {
        if (wrote) setOffStandardRefresh(n => n + 1);
      });
    }
  };

  return (
    <div className="py-6 space-y-5">
      {/* Header */}
      <ModuleHeader title="Movement Log" subtitle={today} />

      {/* Tab strip */}
      <div className="flex bg-gray-100 dark:bg-gray-800 rounded-xl p-1 gap-1 transition-colors">
        {(['movement-log', 'off-standard'] as const).map(tab => (
          <button
            key={tab}
            type="button"
            onClick={() => setActiveTab(tab)}
            className={`flex-1 py-2 rounded-lg text-sm font-semibold transition-colors cursor-pointer ${
              activeTab === tab
                ? 'bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 shadow-sm'
                : 'text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-300'
            }`}
          >
            {tab === 'movement-log' ? 'Movement Log' : 'Off-Standard Time'}
          </button>
        ))}
      </div>

      {/* Tab content — both tabs stay mounted so OTH timer state survives tab switches */}
      <div className={activeTab === 'movement-log' ? 'space-y-5' : 'hidden'}>
        {/* ⭐ ONE CARD. The overflow half moved INSIDE the trip form on 2026-09-09 — same plate,
            two outcomes — so this tab no longer asks "which car?" twice. */}
        <TripStartForm onTripComplete={handleTripComplete} onTripStarted={handleTripStarted} initialPlate={prefillPlate} initialPlateNonce={prefillNonce} autoStart={autoStart} onOverflowLogged={refreshActiveSessions} />
        {myLiveTrips.length > 0 && (
          <div className="space-y-2">
            <p className="text-xs font-semibold text-gray-400 dark:text-gray-500 uppercase tracking-widest">Your Runs Today</p>
            <TripList trips={myLiveTrips} onEdit={editRun} />
          </div>
        )}
      </div>
      <div className={activeTab === 'off-standard' ? undefined : 'hidden'}>
        <OffStandardTimeLog user={user} refreshTrigger={offStandardRefresh} autoFlipTrigger={autoFlipSignal} />
      </div>
    </div>
  );
}
