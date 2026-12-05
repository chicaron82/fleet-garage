import type { BranchConfig, BranchId } from '../types';

// ── Branch Configs ────────────────────────────────────────────────────────────
// Static per-branch module availability. Demo USERS/VEHICLES/HOLDS fixtures that
// once lived alongside this have been retired — live data comes from Supabase.
export const BRANCH_CONFIGS: Record<BranchId, BranchConfig> = {
  'YWG':       { id: 'YWG',       name: 'Airport (YWG)',          enabledModules: ['my-day', 'holds', 'movement-log', 'my-shift', 'lost-and-found', 'audits', 'analytics', 'schedule', 'issue-log', 'manifest', 'fleet-master', 'lot-lookout'] },
  'YWG-South': { id: 'YWG-South', name: 'Neighborhood (South)',    enabledModules: ['holds', 'movement-log', 'manifest'] },
  'YYC':       { id: 'YYC',       name: 'Calgary (YYC)',           enabledModules: ['holds', 'movement-log', 'my-shift', 'lost-and-found', 'audits', 'analytics', 'schedule', 'issue-log', 'manifest', 'fleet-master'] },
  'YVR':       { id: 'YVR',       name: 'Vancouver (YVR)',         enabledModules: ['holds', 'movement-log', 'my-shift', 'lost-and-found', 'audits', 'analytics', 'schedule', 'issue-log', 'manifest', 'fleet-master'] },
  'ALL':       { id: 'ALL',       name: 'All Branches',            enabledModules: ['holds', 'movement-log', 'my-shift', 'lost-and-found', 'audits', 'analytics', 'schedule', 'issue-log', 'manifest', 'fleet-master'] },
};
