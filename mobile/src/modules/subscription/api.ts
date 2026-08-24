import { apiRequest } from '@/core/api/client';
import type { SubscriptionSnapshot } from './model';

export type { SubscriptionSnapshot } from './model';
export { operationalSubscriptionStatus } from './model';

export const subscriptionApi = {
  current: () => apiRequest<SubscriptionSnapshot>('/subscription/me')
};
