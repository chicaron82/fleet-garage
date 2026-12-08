// The VSA airport-run lifecycle: form → in_transit → complete. All trip state,
// the in-progress recovery, the elapsed ticker, and the write handlers —
// extracted verbatim from TripStartForm at the 330-cap wall
// (docs/ticket-near-cap-file-extractions.md). State + side effects → a hook;
// the component keeps the render (and the collision-guard UI flow, which wraps
// `startTrip` at the call site).
import { useState, useEffect } from 'react';
import { useRoutedProp } from './useRoutedProp';
import { useAuth } from '../context/AuthContext';
import { useVehicleHoldContext } from '../context/VehicleHoldContext';
import { useActiveSessions } from '../context/ActiveSessionsContext';
import { writeOrEnqueue } from '../lib/vsaTripWrite';
import { withSubmitLock } from '../lib/submitLock';
import { hapticLight, hapticMedium } from '../lib/haptics';
import { useInProgressRecovery } from './useInProgressRecovery';
import { useTripTakesClean } from './useTripTakesClean';
import { initialsOf } from '../lib/lotLookout';
import { elapsedSince, buildArrivalUpdate, buildTripStartInsert, parseRecoveredQueue } from '../lib/vsa-trip';
import type { Reason, Authorization, QueueSnapshot, TripState } from '../lib/vsa-trip';
import { notifyLongRun } from '../lib/tripEnd';
import { pauseBayForTrip, resumeBayForTrip } from './tripPausesBay';
import { detectTeslaByPlate } from '../lib/ev-detection';
import type { TripRun } from '../data/trips';
import type { EvAssetStatus } from '../types';

export type TripStartInfo = {
  departTime: string;
  tripType: 'clean' | 'transfer';
  authorization: Authorization | null;
  reason: Reason;
  queueAtDeparture: QueueSnapshot | null;
  notes: string;
  vehiclePlate?: string;
  evCableStatus?: 'present' | 'missing' | null;
  evAdapterStatus?: 'present' | 'missing' | null;
};

export function useTripLifecycle({
  initialPlate,
  initialPlateNonce,
  onTripStarted,
  onTripComplete,
}: {
  initialPlate?: string;
  initialPlateNonce?: number;
  onTripStarted?: (info: TripStartInfo) => void;
  onTripComplete?: (trip: TripRun) => void;
}) {
  const { user } = useAuth();
  const { shuttlePlate } = useVehicleHoldContext();
  const { refresh: refreshActiveSessions } = useActiveSessions();
  // A trip that is not a shuttle run takes a clean off Erin St (2026-11-03); its Reset gives it back. Not one marked
  // Other: *"don't include "other""* (his ruling, 2026-11-03 21:13; docs/ticket-trip-clean-not-other.md).
  const by = initialsOf(user?.name ?? null) || 'FG';
  const erinClean = useTripTakesClean(by);

  const [tripState, setTripState]           = useState<TripState>('form');
  const [reason, setReason]                 = useState<Reason | null>(null);
  const [queue, setQueue]                   = useState<QueueSnapshot | null>(null);
  const [queueArrival, setQueueArrival]     = useState<QueueSnapshot | null>(null);
  const [authorization, setAuthorization]   = useState<Authorization | null>(null);
  const [notes, setNotes]                   = useState('');
  const [isShuttle, setIsShuttle]           = useState(false);
  const [departureTime, setDepartureTime]   = useState('');
  const [arrivalTime, setArrivalTime]       = useState('');
  const [elapsed, setElapsed]               = useState('');
  const [completedOneWay, setCompletedOneWay] = useState(false);

  const [vehiclePlate, setVehiclePlate]       = useState(initialPlate ?? '');

  // The header scan-router routes here with a freshly-scanned plate. `useState(initialPlate)` above
  // reads it only on MOUNT — so scanning a tag while ALREADY on the Movement Log re-navigates to the
  // same mounted component and the plate must be re-seeded (found 2026-07-19: Aaron scanned LJF691,
  // got dropped on an empty field). We re-seed keyed on the SCAN NONCE, not the plate value — because
  // a repeat scan of the SAME tag is a distinct event but an identical string, and a value-keyed
  // re-seed fires once then no-ops the second scan, leaving the field empty after a reset/complete
  // (found 2026-07-21: Aaron scanned LZM531 twice, second scan didn't fill). The nonce bumps per scan.
  //
  // Render-time adjustment (React's "adjusting state when a prop changes"), NOT a useEffect — the repo
  // lints `react-hooks/set-state-in-effect`, and an effect also costs a render pass with a stale flash.
  // Truthy-guarded (no nonce = hand-typed nav = never blank a plate the operator typed himself).
  useRoutedProp(initialPlateNonce, () => setVehiclePlate(initialPlate ?? ''));
  const [isTeslaRun, setIsTeslaRun]           = useState(false);
  const [evCableStatus, setEvCableStatus]     = useState<EvAssetStatus | null>(null);
  const [evAdapterStatus, setEvAdapterStatus] = useState<EvAssetStatus | null>(null);
  const [pendingTripId, setPendingTripId]     = useState<string | null>(null);
  const [starting, setStarting]               = useState(false);
  const [startError, setStartError]           = useState(false);

  useEffect(() => {
    if (tripState !== 'in_transit' || !departureTime) return;
    const id = setInterval(() => setElapsed(elapsedSince(departureTime)), 1000);
    return () => clearInterval(id);
  }, [tripState, departureTime]);

  useInProgressRecovery(
    {
      table: 'vsa_trips',
      userField: 'driver_id',
      userId: user?.id,
      columns: 'id, vehicle_plate, depart_location, depart_time, trip_type, is_shuttle, auth_type, reason, queue_at_departure, ev_cable_status, ev_adapter_status',
      orderBy: 'depart_time',
    },
    row => {
      setDepartureTime(row.depart_time as string);
      setVehiclePlate((row.vehicle_plate as string) ?? '');
      setIsShuttle((row.is_shuttle as boolean) ?? false);
      setAuthorization((row.auth_type as Authorization) ?? null);
      setReason((row.reason as Reason) ?? null);
      setQueue(parseRecoveredQueue(row.queue_at_departure));
      setPendingTripId(row.id as string);
      setTripState('in_transit');
      const plate = (row.vehicle_plate as string) ?? '';
      if (plate) {
        detectTeslaByPlate(plate).then(res => {
          if (res.isTesla) {
            setIsTeslaRun(true);
            setEvCableStatus((row.ev_cable_status as EvAssetStatus) ?? null);
            setEvAdapterStatus((row.ev_adapter_status as EvAssetStatus) ?? null);
          }
        });
      }
    },
  );

  const handleShuttleToggle = (checked: boolean) => {
    if (checked === isShuttle) return;
    hapticLight();
    setIsShuttle(checked);
    if (checked && shuttlePlate) setVehiclePlate(shuttlePlate.toUpperCase());
    else if (!checked && shuttlePlate && vehiclePlate === shuttlePlate.toUpperCase()) setVehiclePlate('');
  };

  // `plate` lets a caller (the key-tag scan) run detection on a freshly-set value before
  // React state catches up; a plain blur passes nothing and uses the current field.
  const handlePlateBlur = async (plate?: string) => {
    const result = await detectTeslaByPlate(plate ?? vehiclePlate);
    if (result.isTesla) {
      setIsTeslaRun(true);
      setEvCableStatus(result.lastCable);
      setEvAdapterStatus(result.lastAdapter);
    }
  };

  // ─── WRITE-FIRST RULE ────────────────────────────────────────────────────────
  // Always await the Supabase insert before setting tripState.
  // Never delegate the write to a parent callback.
  // Violating this causes silent persistence failure on module switch —
  // the component unmounts before the write lands, recovery finds nothing.
  //
  // Reference implementation: handleStartWith() in OffStandardTimeLog.tsx
  // ─────────────────────────────────────────────────────────────────────────────
  const startTrip = async (r: Reason, auth: Authorization | null, tripNotes: string) => {
    if (!user || starting) return;
    setStarting(true);
    hapticMedium();
    const now = new Date().toISOString();
    const tripId = `trip-${Date.now()}`;

    const { ok } = await writeOrEnqueue('insert', buildTripStartInsert({
      tripId, vehiclePlate, isShuttle, driverId: user.id, branchId: user.branchId,
      auth, reason: r, queue, notes: tripNotes, isTeslaRun, evCableStatus, evAdapterStatus,
    }, now));

    if (!ok) {
      console.error('[TripStartForm] trip start write failed');
      setStartError(true);
      setStarting(false);
      return;
    }
    setStartError(false);
    setStarting(false);
    const took = !isShuttle && r !== 'OTHER' ? erinClean.take(tripId, vehiclePlate) : undefined;
    // The run pauses the bay; its return lifts only that pause (docs/ticket-vsa-run-is-a-timer.md). Any run: he's away.
    // After its clean-take answers, or the take's count stamp ends the pause (docs/ticket-run-pause-waits-for-its-clean.md).
    void pauseBayForTrip(tripId, by, took);

    setPendingTripId(tripId);

    setReason(r);
    setAuthorization(auth);
    setNotes(tripNotes);
    setDepartureTime(now);
    setElapsed('0m 00s');
    setTripState('in_transit');

    onTripStarted?.({
      departTime:       now,
      tripType:         isShuttle ? 'transfer' : 'clean',
      authorization:    auth,
      reason:           r,
      queueAtDeparture: queue,
      notes:            tripNotes.trim(),
      vehiclePlate:     vehiclePlate.trim() || undefined,
      evCableStatus:    isTeslaRun ? evCableStatus : undefined,
      evAdapterStatus:  isTeslaRun ? evAdapterStatus : undefined,
    });
  };

  const handleCodeRedDispatch = () => {
    void startTrip('CODE_RED', 'MANAGEMENT', 'Code Red dispatch');
  };

  // oneWay=true → "⬛ End Trip" (one-way, queue nulled); false → "✓ Back at Washbay".
  // `at`: the header pill's tap time (docs/ticket-pill-tap-ends-session.md); the card's buttons are now.
  const handleArrived = async (oneWay: boolean, at?: string) => {
    if (tripState !== 'in_transit') return;
    await withSubmitLock(`trip-arrive:${pendingTripId ?? 'vsa'}`, async () => {
    hapticMedium();
    const arrived = at ?? new Date().toISOString();
    setCompletedOneWay(oneWay);

    if (user && pendingTripId) {
      const { ok } = await writeOrEnqueue('update', buildArrivalUpdate(
        { oneWay, authorization, queue, queueArrival, notes, isTeslaRun, evCableStatus, evAdapterStatus },
        arrived,
      ), 'id', pendingTripId);
      if (!ok) console.error('[TripStartForm] trip arrive update failed');
      void resumeBayForTrip(pendingTripId, by);
    }

    setArrivalTime(arrived);
    setTripState('complete');

    if (onTripComplete && user) {
      onTripComplete({
        id:                pendingTripId ?? `vsa-session-${Date.now()}`,
        vehicleUnit:       '',
        vehiclePlate:      vehiclePlate.trim(),
        tripType:          isShuttle ? 'transfer' : 'clean',
        departLocation:    'Airport Run',
        arriveLocation:    'Airport Run',
        departTime:        departureTime,
        arriveTime:        arrived,
        gasLevel:          '',
        odometer:          0,
        driverId:          user.id,
        isVsaInterruption: true,
        authorization:     authorization ?? undefined,
        reason:            reason ?? undefined,
        queueAtDeparture:  queue ?? undefined,
        oneWay,
        notes:             notes.trim() || undefined,
        branchId:          user.branchId,
      });
    }

    if (user && departureTime) await notifyLongRun(user, departureTime, arrived);
    });
  };

  const handleReset = () => {
    // Abandoning a started-but-not-arrived trip: delete its in_progress row so
    // it doesn't orphan in the DB (orphaned in_progress rows break recovery).
    // A completed trip is left alone — Reset there just clears the form.
    if (tripState === 'in_transit' && pendingTripId) {
      // Drop the pill once the delete COMMITS — firing refresh synchronously races
      // the not-yet-committed delete and re-reads the still-present in_progress row.
      void writeOrEnqueue('delete', {}, 'id', pendingTripId).then(refreshActiveSessions);
      void erinClean.giveBack(pendingTripId);
      void resumeBayForTrip(pendingTripId, by);
    }
    setTripState('form');
    setPendingTripId(null);
    setReason(null);
    setQueue(null);
    setQueueArrival(null);
    setAuthorization(null);
    setNotes('');
    setIsShuttle(false);
    setDepartureTime('');
    setArrivalTime('');
    setElapsed('');
    setCompletedOneWay(false);
    setVehiclePlate('');
    setIsTeslaRun(false);
    setEvCableStatus(null);
    setEvAdapterStatus(null);
    setStarting(false);
  };

  return {
    tripState,
    reason,
    queue, setQueue,
    queueArrival, setQueueArrival,
    authorization, setAuthorization,
    notes, setNotes,
    isShuttle,
    departureTime, arrivalTime, elapsed, completedOneWay,
    vehiclePlate, setVehiclePlate,
    isTeslaRun, setIsTeslaRun,
    evCableStatus, setEvCableStatus,
    evAdapterStatus, setEvAdapterStatus,
    startError,
    countNote: erinClean.note,
    handleShuttleToggle,
    handlePlateBlur,
    startTrip,
    handleCodeRedDispatch,
    handleArrived,
    handleReset,
  };
}
