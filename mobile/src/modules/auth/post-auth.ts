import { clearLastVerifiedAccess, createLastVerifiedAccess, writeLastVerifiedAccess } from '@/core/auth/access-snapshot';
import { useAuthAccessStore } from '@/core/auth/access-state';
import { useAppStore } from '@/core/state/app-store';
import { onboardingApi, onboardingDestination } from '@/modules/onboarding/api';
import { operationalSubscriptionStatus, subscriptionApi } from '@/modules/subscription/api';
import type { UserSummary } from './types';

export type PostAuthDestination = '/subscription' | '/access-ended' | '/onboarding/plant' | '/onboarding/masters' | '/(tabs)';

export async function resolvePostAuth(user: UserSummary): Promise<PostAuthDestination> {
  const subscription = await subscriptionApi.current();
  const operational = operationalSubscriptionStatus(subscription);
  if (!operational) {
    await clearLastVerifiedAccess();
    const owner = user.role.name.toLowerCase() === 'owner';
    useAuthAccessStore.getState().setAccess(owner ? 'OWNER_RECOVERY' : 'STAFF_BLOCKED', user);
    return owner ? '/subscription' : '/access-ended';
  }

  const onboarding = await onboardingApi.status();
  const destination = onboardingDestination(onboarding);
  if (destination !== '/(tabs)') {
    const provisional = createLastVerifiedAccess({ user, tenantId: user.tenantId, allowedPlantIds: [], subscriptionStatus: operational });
    await writeLastVerifiedAccess(provisional);
    useAuthAccessStore.getState().setAccess('OPERATIONAL', user, provisional.verifiedAt);
    return destination;
  }

  const plants = await onboardingApi.plants();
  const allowedPlantIds = plants.map((plant) => plant.id).filter(Boolean);
  if (allowedPlantIds.length === 0) return '/onboarding/plant';

  const snapshot = createLastVerifiedAccess({ user, tenantId: user.tenantId, allowedPlantIds, subscriptionStatus: operational });
  await writeLastVerifiedAccess(snapshot);
  const currentPlant = useAppStore.getState().activePlantId;
  if (!currentPlant || !allowedPlantIds.includes(currentPlant)) useAppStore.getState().setActivePlantId(allowedPlantIds[0] ?? null);
  useAuthAccessStore.getState().setAccess('OPERATIONAL', user, snapshot.verifiedAt);
  return '/(tabs)';
}
