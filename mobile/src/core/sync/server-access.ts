import {
  clearLastVerifiedAccess,
  createLastVerifiedAccess,
  readLastVerifiedAccess,
  writeLastVerifiedAccess
} from '@/core/auth/access-snapshot';
import { readSessionCredentials } from '@/core/auth/secure-session';
import { onboardingApi, onboardingDestination } from '@/modules/onboarding/api';
import { operationalSubscriptionStatus, subscriptionApi } from '@/modules/subscription/api';

export type VerifiedSyncAccess = {
  tenantId: string;
  userId: string;
  allowedPlantIds: string[];
};

export async function verifyServerAccessForBackgroundSync(): Promise<VerifiedSyncAccess | null> {
  const [credentials, snapshot] = await Promise.all([readSessionCredentials(), readLastVerifiedAccess()]);
  if (!credentials || !snapshot?.user) return null;

  const subscription = await subscriptionApi.current();
  const operational = operationalSubscriptionStatus(subscription);
  if (!operational) {
    await clearLastVerifiedAccess();
    return null;
  }

  const onboarding = await onboardingApi.status();
  if (onboardingDestination(onboarding) !== '/(tabs)') return null;

  const plants = await onboardingApi.plants();
  const allowedPlantIds = plants.map((plant) => plant.id).filter(Boolean);
  if (allowedPlantIds.length === 0) return null;

  const refreshed = createLastVerifiedAccess({
    user: snapshot.user,
    tenantId: snapshot.user.tenantId,
    allowedPlantIds,
    subscriptionStatus: operational
  });
  await writeLastVerifiedAccess(refreshed);
  return { tenantId: refreshed.tenantId, userId: refreshed.user.id, allowedPlantIds };
}
