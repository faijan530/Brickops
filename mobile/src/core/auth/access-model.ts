import type { UserSummary } from '@/modules/auth/types';

export const OFFLINE_ACCESS_WINDOW_MS = 24 * 60 * 60 * 1000;

export type LastVerifiedAccess = {
  user: UserSummary;
  tenantId: string;
  allowedPlantIds: string[];
  subscriptionStatus: 'TRIAL' | 'ACTIVE' | 'GRACE';
  verifiedAt: string;
  offlineUntil: string;
};

export function isOfflineAccessValid(snapshot: LastVerifiedAccess | null, now = Date.now()): snapshot is LastVerifiedAccess {
  if (!snapshot) return false;
  const until = Date.parse(snapshot.offlineUntil);
  return Number.isFinite(until) && until >= now && snapshot.allowedPlantIds.length > 0;
}

export function createLastVerifiedAccess(input: Omit<LastVerifiedAccess, 'verifiedAt' | 'offlineUntil'>, now = Date.now()): LastVerifiedAccess {
  return {
    ...input,
    verifiedAt: new Date(now).toISOString(),
    offlineUntil: new Date(now + OFFLINE_ACCESS_WINDOW_MS).toISOString()
  };
}
