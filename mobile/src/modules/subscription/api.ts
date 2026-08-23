import { apiRequest } from '@/core/api/client';

export type SubscriptionSnapshot = {
  id: string;
  status: string;
  effectiveStatus: string;
  trialEndsAt?: string | null;
  currentPeriodEnd?: string | null;
  graceEndsAt?: string | null;
  plan: {
    id: string;
    code: string;
    name: string;
    trialDays: number;
    billingCycle: string;
    price: number;
    currency: string;
    maxPlants?: number | null;
    maxUsers?: number | null;
  };
};

export const subscriptionApi = {
  current: () => apiRequest<SubscriptionSnapshot>('/subscription/me')
};

export function operationalSubscriptionStatus(subscription: SubscriptionSnapshot): 'TRIAL' | 'ACTIVE' | 'GRACE' | null {
  const status = (subscription.effectiveStatus || subscription.status).toUpperCase();
  return status === 'TRIAL' || status === 'ACTIVE' || status === 'GRACE' ? status : null;
}
