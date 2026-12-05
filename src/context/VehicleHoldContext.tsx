import { createContext, useContext, useState, useEffect, useMemo, useRef } from 'react';
import type { UpdateFieldsResult } from './vehicleFieldsWrite';
import type { KeytagAuditEdits, KeytagAuditSaveResult, KeytagFlag } from './keytagAuditWrite';
import type { Vehicle, Hold, Release, Repair, HoldType, DetailReason, MechanicalSubType, EvSource, EvAssetLoan, EvLoanAsset, VehicleStatus, Disposition, VinSource } from '../types';
import { useAuth } from './AuthContext';
import { supabase } from '../lib/supabase';
import { mapVehicle, mapHold } from '../lib/garage-mappers';
import { useVehicleOperations } from './useVehicleOperations';
import { isStaleHold } from '../lib/holdFilters';
import { fetchAll, dedupeById } from '../lib/fetchAll';
import { indexVehicles, indexVehiclesById, indexHoldsByVehicle } from '../lib/fleetIndexes';
import { useFleetSync } from '../hooks/useFleetSync';
import { releaseStreak as computeReleaseStreak } from '../lib/chronicIssues';
import { makeEvAssetLoanOps, loadOpenLoans, type EvLoanReturnOutcome } from './evAssetLoanWrite';
import type { KeytagFill } from '../lib/resolveKeytag';
import type { OnLotObservation } from '../lib/onLotObservation';
import type { MarkPanelsRepaired } from '../lib/panelRepair';

export interface VehicleHoldContextValue {
  vehicles: Vehicle[];
  allVehicles: Vehicle[];
  holds: Hold[];
  staleHolds: Hold[];
  loading: boolean;
  loadError: boolean;
  reload: () => void;
  getVehicle: (id: string) => Vehicle | undefined;
  /** Includes ARCHIVED cars. Only the vehicle-record screen should use this — see the impl. */
  getAnyVehicle: (id: string) => Vehicle | undefined;
  getVehicleByUnit: (unitNumber: string) => Vehicle | undefined;
  getHoldsForVehicle: (vehicleId: string) => Hold[];
  getActiveHold: (vehicleId: string) => Hold | undefined;
  getActiveHolds: (vehicleId: string) => Hold[];
  releaseStreak: (vehicleId: string) => number;
  evAssetLoans: EvAssetLoan[];
  createEvAssetLoan: (lenderVehicleId: string, assetType: EvLoanAsset, borrowerUnit: string, notes: string | null) => Promise<void>;
  returnEvAssetLoan: (loan: EvAssetLoan) => Promise<EvLoanReturnOutcome>;
  /** Resolves the new vehicle id — or `undefined` when a same-plate call was in flight (dropped re-entrant, see submit lock). */
  addVehicle: (vehicle: Omit<Vehicle, 'id' | 'status' | 'branchId'> & { branchId?: string; status?: VehicleStatus }) => Promise<string | undefined>;
  /** Resolves false when the canonical status write failed — callers that report success must check it. */
  updateVehicleEVAssets: (vehicleId: string, hasMobileCable: boolean, hasJ1772Adapter: boolean, source: EvSource, notes?: string) => Promise<boolean>;
  updateVehicleFields: (vehicleId: string, fills: KeytagFill[]) => Promise<UpdateFieldsResult>;
  /** Record the owning branch read off a tag, if the vehicle has none yet. See owningAreaWrite. */
  recordOwningArea: (vehicleId: string, owningArea: string) => Promise<void>;
  /** Record the class code read off a tag, if the vehicle has none yet. See classCodeWrite. */
  recordClassCode: (vehicleId: string, classCode: string) => Promise<void>;
  /** Record the last 9 of the VIN read off a tag, if the vehicle has none yet. Immutable — the
   *  first good read stands. See vinWrite. */
  /** `source` defaults to 'tag' — every in-app caller is a tag read (migration 147). */
  recordVinLast9: (vehicleId: string, vinLast9: string, source?: VinSource) => Promise<void>;
  /** The auditor's write: a HUMAN read the stored tag photo. May CORRECT any tag field (a VIN
   *  included — the one place that is allowed) and stamps every non-blank field 'manual', which
   *  locks it against later misreads. Returns a unit# conflict when that one field was blocked.
   *  See keytagAuditWrite. */
  saveKeytagAudit: (vehicleId: string, edits: KeytagAuditEdits) => Promise<KeytagAuditSaveResult>;
  /** "I couldn't get it off the tag." Stamps the car audited-without-values — which IS the
   *  watchlist, not a separate table. Writes no identity fields; he did not read them. Defaults to
   *  'unreadable' (the photo failed);
   *  pass 'check-vehicle' when the photo is fine and the TAG is what has no answer on it.
   *  See keytagAuditWrite. */
  flagKeytag: (vehicleId: string, result?: KeytagFlag) => Promise<void>;
  /** Put an audited car back in the queue — the auditor's undo. Clears only the audit stamp; the
   *  'manual' locks on its fields stay, so nothing can overwrite them in the meantime. */
  reopenKeytagAudit: (vehicleId: string) => Promise<void>;
  /** Adopt a new plate off the tag after a RE-PLATE. Returns false when refused — including when the
   *  difference classifies as a misread, so nothing can claim a plate changed that didn't. */
  adoptPlate: (vehicleId: string, tagPlate: string) => Promise<boolean>;
  /** Record an odometer reading. Latest reading wins. False when the write failed. See odometerWrite. */
  recordOdometer: (vehicleId: string, km: number) => Promise<boolean>;
  /** Back to "not logged" — the escape the forward-only guard was missing. See odometerWrite. */
  clearOdometer: (vehicleId: string) => Promise<boolean>;
  /** The one write allowed to move an odometer DOWN — a correction, never an ordinary log.
   *  See context/odometerWrite.makeCorrectOdometer. */
  correctOdometer: (vehicleId: string, km: number) => Promise<boolean>;
  /** "Still reads X": the reading on file seen again today; only its date moves. See odometerWrite. */
  confirmOdometer: (vehicleId: string, km: number) => Promise<boolean>;
  /** Undo a reading just saved: number and date back to what they were. See odometerWrite. */
  restoreOdometer: (vehicleId: string, savedKm: number, prevKm: number | null, prevAt: string | null) => Promise<boolean>;
  /** Release a manual lock on one identity field — the un-lock half of the provenance ladder
   *  (inferred < tag < manual). Deletes the field from field_sources; the value is untouched. */
  unlockVehicleField: (vehicleId: string, field: string) => Promise<void>;
  /** Record the keys-on-ring count observed at a check-in (deliberate overwrite — latest is truth). */
  recordKeyCount: (vehicleId: string, keyCount: number) => Promise<void>;
  /** Winter tires as observed NOW, latest-wins, stamped with the moment. False when nothing wrote. */
  recordWinterTires: (vehicleId: string, fitted: boolean) => Promise<boolean>;
  /** ⭐ Was the held car on the lot when he looked? Takes the CURRENT observation and flips it —
   *  three-state (present / looked-and-absent / never looked), so the rule lives in
   *  `lib/onLotObservation`, not in the caller. False when nothing was written. */
  recordOnLot: (vehicleId: string, current: OnLotObservation) => Promise<boolean>;
  /** Set the car's current note, or clear it with null (migrations/122). */
  setVehicleNote: (vehicleId: string, note: string | null) => Promise<void>;
  /** Upload the scanned key tag and keep it on the vehicle as the read's evidence. */
  attachKeytagPhotoIfMissing: (vehicleId: string, photo: string) => Promise<void>;
  /** Replace the stored key tag with a fresh photo. Deliberate, operator-initiated, and the one
   *  keytag write that overwrites — the old URL survives in vehicle_changes. False when nothing wrote. */
  retakeKeytagPhoto: (vehicleId: string, photo: string) => Promise<boolean>;
  /** Turn a sideways tag on the record. NOT the audit path — that one stamps the car verified. */
  rotateKeytagPhoto: (vehicleId: string, rotation: number) => Promise<boolean>;
  /** "This tag really is this car's" — overrules a MISREAD plate so the re-read stops vetoing it.
   *  Pass false to un-confirm; a retake clears it automatically. */
  confirmKeytagPhoto: (vehicleId: string, confirmed: boolean) => Promise<boolean>;
  releaseUnitNumber: (vehicleId: string) => Promise<void>;
  addHold: (vehicleId: string, damageDescription: string, notes: string, flaggedById: string, photos?: string[], holdTypes?: HoldType[], detailReason?: DetailReason, mechanicalSubType?: MechanicalSubType | null, linkedHoldId?: string, flaggedSource?: string | null, disposition?: Disposition | null) => Promise<{ holdId: string; photoUrls: string[]; photosFailed: number; failedPhotos: string[] } | undefined>;
  addRelease: (holdId: string, release: Omit<Release, 'id'>) => Promise<void>;
  /** Returns how many photos landed and how many could not be uploaded (after one retry) — a
   *  silent drop is the defect this reports; see docs/September/ticket-photos-that-never-uploaded.md. */
  addPhotosToHold: (holdId: string, newPhotos: string[]) => Promise<{ added: number; failed: number }>;
  markRepaired: (holdId: string, repair: Omit<Repair, 'id'>) => Promise<void>;
  markRepairedBatch: (holdIds: string[], repair: Omit<Repair, 'id'>) => Promise<void>;
  markIssueRepaired: (holdId: string, type: HoldType, repair?: Omit<Repair, 'id'>) => Promise<void>;
  /** Repair SOME of a hold's panels: the fixed ones split onto a new REPAIRED row (context/panelRepair). */
  markPanelsRepaired: MarkPanelsRepaired;
  markReturned: (holdId: string) => Promise<void>;
  clearSaleHold: (holdId: string, clearedByName: string) => Promise<void>;
  /** Accept an open exception as pre-existing in place (re-types the release EXCEPTION→PRE_EXISTING),
   *  closing the lingering exception so the vehicle re-derives out of OUT_ON_EXCEPTION. Per-hold. */
  convertToPreExisting: (holdId: string, reason: string, byName: string) => Promise<void>;
  // Destructive hold-history edits — corrections, not lifecycle. See holdEditing.ts.
  voidHold: (holdId: string) => Promise<void>;
  deleteHold: (holdId: string) => Promise<void>;
  deleteHoldPhoto: (holdId: string, photoUrl: string) => Promise<void>;
  editHoldDescription: (holdId: string, description: string) => Promise<void>;
  /** Undo one entry in a car's change log. Throws with a plain reason when the record has moved
   *  since — see lib/changeRevert for why it refuses rather than half-reverting. */
  revertVehicleChange: (vehicleId: string, changed: Record<string, unknown>, op: 'UPDATE' | 'DELETE') => Promise<void>;
  /** Set which body panels this hold's damage sits on. Empty array clears them. */
  editHoldDamageZones: (holdId: string, zones: string[]) => Promise<void>;
  /** Answer the backfill's "which panel?" with "none applies" — queue state only, the hold is
   *  untouched. `false` clears it and puts the hold back in the queue. See migrations/125. */
  markZonesReviewed: (holdId: string, reviewed?: boolean) => Promise<void>;
  closeException: (holdId: string, resolvedByName: string) => Promise<void>;
  syncVehicleStatus: (vehicleId: string) => Promise<boolean>;
  archiveVehicle: (vehicleId: string) => Promise<void>;
  /** True once the car is back; false when the write failed. */
  restoreVehicle: (vehicleId: string) => Promise<boolean>;
  archivedVehicles: Vehicle[];
  setCoverPhoto: (vehicleId: string, url: string | null) => Promise<void>;
  markVehicleEditPending: (vehicleId: string, patch: { unit: string | null; plate: string; by: string; at: string; note: string }) => void;
  applyVehicleIdentity: (vehicleId: string, unit: string | null, plate: string) => Promise<void>;
  directEditVehicleIdentity: (vehicleId: string, unit: string | null, plate: string, identity?: { make: string; model: string; year: number; color: string; rentalClass: string | null; classCode?: string | null; isHybrid?: boolean }) => Promise<boolean>;
  shuttlePlate: string;
  setShuttlePlate: (plate: string) => void;
}

const VehicleHoldContext = createContext<VehicleHoldContextValue | null>(null);

export function VehicleHoldProvider({ children }: { children: React.ReactNode }) {
  const { user, activeBranch } = useAuth();
  const [allVehicles, setAllVehicles] = useState<Vehicle[]>([]);
  const [allHolds, setAllHolds] = useState<Hold[]>([]);
  const [evAssetLoans, setEvAssetLoans] = useState<EvAssetLoan[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [shuttlePlate, setShuttlePlate] = useState('KUR 261');

  function reload() { setLoadError(false); setLoading(true); setLoadAttempt(a => a + 1); }

  const vehicles = useMemo(() => {
    if (activeBranch === 'ALL') return allVehicles.filter(v => !v.archivedAt);
    return allVehicles.filter(v => v.branchId === activeBranch && !v.archivedAt);
  }, [allVehicles, activeBranch]);

  const archivedVehicles = useMemo(() => {
    if (activeBranch === 'ALL') return allVehicles.filter(v => !!v.archivedAt);
    return allVehicles.filter(v => v.branchId === activeBranch && !!v.archivedAt);
  }, [allVehicles, activeBranch]);

  const holds = useMemo(() => {
    if (activeBranch === 'ALL') return allHolds;
    return allHolds.filter(h => h.branchId === activeBranch);
  }, [allHolds, activeBranch]);

  // ── Initial data load ────────────────────────────────────────────────────────
  useEffect(() => {
    async function load() {
      try {
        const [vRes, hRes, loans] = await Promise.all([
          fetchAll((from, to) => supabase
            .from('vehicles')
            .select('*')
            .order('created_at', { ascending: false })
            .order('id', { ascending: false })
            .range(from, to)),
          fetchAll((from, to) => supabase
            .from('holds')
            .select('*, releases(*), repairs(*)')
            .order('flagged_at', { ascending: false })
            .order('id', { ascending: false })
            .range(from, to)),
          loadOpenLoans(),
        ]);
        if (vRes.error || hRes.error) {
          console.error('[VehicleHoldContext] Initial load failed:', vRes.error ?? hRes.error);
          setLoadError(true);
          setLoading(false);
          return;
        }
        setAllVehicles(dedupeById(vRes.data.map(mapVehicle)));
        setAllHolds(dedupeById(hRes.data.map(mapHold)));
        setEvAssetLoans(loans);
      } catch (err) {
        console.error('[VehicleHoldContext] Initial load failed:', err);
        setLoadError(true);
      }
      setLoading(false);
    }
    load();
  }, [loadAttempt]);

  // ── Realtime holds subscription ──────────────────────────────────────────────
  const allHoldsRef = useRef(allHolds);
  useEffect(() => { allHoldsRef.current = allHolds; });

  useEffect(() => {
    const refetch = async (id: string) => {
      const { data } = await supabase
        .from('holds')
        .select('*, releases(*), repairs(*)')
        .eq('id', id)
        .single();
      return data ? mapHold(data) : null;
    };

    const channel = supabase
      .channel('vehicle-holds-realtime')
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'holds' }, (payload) => {
        const id = (payload.new as { id: string }).id;
        if (allHoldsRef.current.some(h => h.id === id)) return;
        void refetch(id).then(hold => {
          if (!hold) return;
          setAllHolds(prev => prev.some(h => h.id === hold.id) ? prev : [hold, ...prev]);
        });
      })
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'holds' }, async (payload) => {
        const hold = await refetch((payload.new as { id: string }).id);
        if (!hold) return;
        setAllHolds(prev => prev.map(h => h.id === hold.id ? hold : h));
      })
      .subscribe();

    return () => { void supabase.removeChannel(channel); };
  }, []);

  // ── Realtime vehicles subscription ───────────────────────────────────────────
  // Holds realtime alone leaves the roster stale across clients: a register, an
  // archive, an identity edit/suggestion, or an EV-asset update writes to `vehicles`
  // and another user wouldn't see it until reload. Refetch-and-map is safe — the
  // pending edit-suggestion is persisted (VehicleEditSuggestionSheet), so reading
  // committed DB state preserves it rather than clobbering the optimistic echo.
  //
  // ⚠️⚠️ AND UNTIL 2026-09-11 NONE OF THAT ACTUALLY HAPPENED. `vehicles` was not in the
  // `supabase_realtime` publication, and a channel on an unpublished table subscribes
  // successfully and never fires — no error, no warning, no failed promise. This code
  // was correct, commented, shipped, and inert for months; it was found only by checking
  // the publication before adding a DIFFERENT subscription (migration 140, vsa_trips).
  // Migration 141 publishes this one. ⭐ THE LESSON: a realtime subscription is not done
  // when it compiles — it is done when its table is published. Check the publication.
  //
  // ⚠️ Load shape, since this is the table every scan touches: one event costs ONE
  // single-row refetch per open client, which is nothing at FG's handful of clients. A
  // BULK write is the expensive case — a fleet-wide backfill would fire one event per row
  // per client. For anything that size, drop `vehicles` from the publication first.
  const allVehiclesRef = useRef(allVehicles);
  useEffect(() => { allVehiclesRef.current = allVehicles; });

  useEffect(() => {
    const refetch = async (id: string) => {
      const { data } = await supabase.from('vehicles').select('*').eq('id', id).single();
      return data ? mapVehicle(data) : null;
    };

    const channel = supabase
      .channel('vehicles-realtime')
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'vehicles' }, (payload) => {
        const id = (payload.new as { id: string }).id;
        if (allVehiclesRef.current.some(v => v.id === id)) return;
        void refetch(id).then(vehicle => {
          if (!vehicle) return;
          setAllVehicles(prev => prev.some(v => v.id === vehicle.id) ? prev : [vehicle, ...prev]);
        });
      })
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'vehicles' }, async (payload) => {
        const vehicle = await refetch((payload.new as { id: string }).id);
        if (!vehicle) return;
        setAllVehicles(prev => prev.map(v => v.id === vehicle.id ? vehicle : v));
      })
      .subscribe();

    return () => { void supabase.removeChannel(channel); };
  }, []);

  // Realtime covers changes made while this client is awake and connected; it has no replay, so a
  // change made while the phone was in his pocket is simply lost. useFleetSync is the other half.
  useFleetSync(setAllVehicles);

  // ── Computed values (O(1) Map indexes — lib/fleetIndexes) ────────────────────
  // Two lists, two indexes: `vehicleIndex` covers IN-SERVICE cars (`vehicles`) only,
  // while `allVehiclesById` covers `allVehicles` (archived too) for `getAnyVehicle` alone.
  const vehicleIndex = useMemo(() => indexVehicles(vehicles), [vehicles]);
  const allVehiclesById = useMemo(() => indexVehiclesById(allVehicles), [allVehicles]);
  const holdIndex = useMemo(() => indexHoldsByVehicle(holds), [holds]);

  const getVehicle = (id: string) => vehicleIndex.byId.get(id);
  /** ⭐ The record screen's lookup — the ONE place archived cars must resolve (2026-09-15).
   *
   *  Aaron: *"i really just need the ability to view archived vehicles without having to restore it
   *  first."* He had been RESTORING a car merely to look at it, which the 60-day sweep then undid on
   *  the next Fleet open — so the workaround could not work even in principle.
   *
   *  ⚠️⚠️ DELIBERATELY NOT A WIDENING OF `getVehicle`. Every other consumer — the scan router, holds,
   *  trips, the register form — asks "is this a car in service?" and must keep getting `undefined`
   *  for an archived one. Widening the shared accessor would silently let an archived car be flagged,
   *  scanned onto a trip or re-registered. One screen needs the wider view; one screen gets it. */
  const getAnyVehicle = (id: string) => allVehiclesById.get(id);
  const getVehicleByUnit = (unitNumber: string) =>
    vehicleIndex.byUnit.get(unitNumber.toLowerCase());

  // `holdLatestActivity` is shared with the Holds worklist (lib/displayHold). It used to be defined
  // here AND in HoldsView, byte-identical — one domain rule with two copies, which is a rule that
  // can drift. Change it there and both a car's own hold order and the board's agree by construction.
  // Returns a fresh `.slice()` copy so a caller sorting/pushing in place cannot mutate the index.
  const getHoldsForVehicle = (vehicleId: string) =>
    (holdIndex.byVehicle.get(vehicleId) ?? []).slice();

  const getActiveHold = (vehicleId: string) =>
    holdIndex.firstActiveByVehicle.get(vehicleId);

  const getActiveHolds = (vehicleId: string) =>
    (holdIndex.activeByVehicle.get(vehicleId) ?? []).slice();

  const releaseStreak = (vehicleId: string): number => computeReleaseStreak(holds, vehicleId);

  const staleHolds = useMemo(() => holds.filter(h => isStaleHold(h)), [holds]);

  // ── Vehicle & hold write operations (extracted hook) ─────────────────────────
  const ops = useVehicleOperations({
    allVehicles, holds, activeBranch,
    userId: user?.id ?? '',
    userName: user?.name ?? '',
    userEmployeeId: user?.employeeId ?? '',
    setAllVehicles, setAllHolds,
  });

  // EV asset loans — create + the two-sided return (auto-restores the lender).
  const loanOps = useMemo(() => makeEvAssetLoanOps({ setAllVehicles, setLoans: setEvAssetLoans }), []);
  const createEvAssetLoan = (lenderVehicleId: string, assetType: EvLoanAsset, borrowerUnit: string, notes: string | null) =>
    loanOps.createEvAssetLoan(lenderVehicleId, assetType, borrowerUnit, notes, user?.id ?? '');
  const returnEvAssetLoan = (loan: EvAssetLoan) =>
    loanOps.returnEvAssetLoan(loan, allVehicles.find(v => v.id === loan.lenderVehicleId), user?.id ?? '');

  return (
    <VehicleHoldContext.Provider value={{
      vehicles, allVehicles, holds, staleHolds, loading, loadError, reload,
      getVehicle, getVehicleByUnit,
      getHoldsForVehicle, getActiveHold, getActiveHolds, releaseStreak,
      evAssetLoans, createEvAssetLoan, returnEvAssetLoan,
      ...ops,
      archivedVehicles,
      getAnyVehicle,
      shuttlePlate, setShuttlePlate,
    }}>
      {children}
    </VehicleHoldContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useVehicleHoldContext(): VehicleHoldContextValue {
  const ctx = useContext(VehicleHoldContext);
  if (!ctx) throw new Error('useVehicleHoldContext must be used within VehicleHoldProvider');
  return ctx;
}
