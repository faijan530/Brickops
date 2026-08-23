import { apiRequest } from '@/core/api/client';
import type { OnboardingStatus } from '@/modules/auth/types';

export type PlantInput = { plantName: string; address: string; state: string; district: string; mobile?: string };
export type PlantSummary = { id: string; name?: string; plantName?: string; isActive?: boolean };

export const onboardingApi = {
  status: () => apiRequest<OnboardingStatus>('/onboarding/status'),
  createPlant: (input: PlantInput) => apiRequest<unknown>('/onboarding/plant', { method: 'POST', body: JSON.stringify(input) }),
  completeDefaults: () => apiRequest<OnboardingStatus>('/onboarding/masters/defaults', {
    method: 'POST',
    body: JSON.stringify({
      useDefaultBrickSizes: true,
      useDefaultUnits: true,
      useDefaultMaterialTypes: true,
      useDefaultExpenseCategories: true
    })
  }),
  plants: () => apiRequest<PlantSummary[]>('/plants')
};

export function onboardingDestination(status: OnboardingStatus): '/onboarding/plant' | '/onboarding/masters' | '/(tabs)' {
  if (!status.plantSetupCompleted) return '/onboarding/plant';
  if (!status.masterSetupCompleted) return '/onboarding/masters';
  return '/(tabs)';
}
