import type { OnboardingStatus } from '@/modules/auth/types';

export function onboardingDestination(status: OnboardingStatus): '/onboarding/plant' | '/onboarding/masters' | '/(tabs)' {
  if (!status.plantSetupCompleted) return '/onboarding/plant';
  if (!status.masterSetupCompleted) return '/onboarding/masters';
  return '/(tabs)';
}
