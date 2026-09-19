import { clearLastVerifiedAccess, createLastVerifiedAccess, writeLastVerifiedAccess } from '@/core/auth/access-snapshot';
import { useAuthAccessStore } from '@/core/auth/access-state';
import { useAppStore } from '@/core/state/app-store';
import {
  clearActivePlantPreference,
  readActivePlantPreference,
  resolveActivePlantId,
  writeActivePlantPreference,
} from '@/core/plant/plant-preference';
import { requiresExplicitPlantReselection } from '@/core/plant/session-plant';
import { onboardingApi, onboardingDestination } from '@/modules/onboarding/api';
import { operationalSubscriptionStatus, subscriptionApi } from '@/modules/subscription/api';
import { authApi } from './api';
import type { UserSummary } from './types';

export type PostAuthDestination = '/subscription' | '/access-ended' | '/onboarding/plant' | '/onboarding/masters' | '/plant-context' | '/(tabs)';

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

  const sessionPlant = await authApi.getActivePlant();
  if (requiresExplicitPlantReselection(sessionPlant, allowedPlantIds)) {
    await clearActivePlantPreference();
    useAppStore.getState().setActivePlantId(null);
    useAuthAccessStore.getState().setAccess('OPERATIONAL', user, snapshot.verifiedAt);
    useAuthAccessStore.getState().setPlantReselectionRequired(true);
    return '/plant-context';
  }

  let activePlantId = sessionPlant.activePlantId;
  if (!activePlantId) {
    const savedPlantId = await readActivePlantPreference();
    const preferredPlantId = resolveActivePlantId(savedPlantId, allowedPlantIds, null);
    if (preferredPlantId) {
      const selected = await authApi.setActivePlant(preferredPlantId);
      activePlantId = selected.activePlantId;
    }
  }

  if (activePlantId) {
    await writeActivePlantPreference(activePlantId);
    useAppStore.getState().setActivePlantId(activePlantId);
  } else {
    await clearActivePlantPreference();
    useAppStore.getState().setActivePlantId(null);
  }

  useAuthAccessStore.getState().setAccess('OPERATIONAL', user, snapshot.verifiedAt);
  useAuthAccessStore.getState().setPlantReselectionRequired(false);
  return '/(tabs)';
}
