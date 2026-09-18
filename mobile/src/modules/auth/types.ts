export type RoleSummary = { id?: string; name: string };

export type UserSummary = {
  id: string;
  tenantId: string;
  fullName: string;
  email?: string | null;
  mobile?: string | null;
  role: RoleSummary;
};

export type OnboardingStatus = {
  plantSetupCompleted: boolean;
  masterSetupCompleted: boolean;
  completed?: boolean;
};

export type AuthSessionResult = {
  accessToken: string;
  refreshToken: string;
  sessionId: string;
  user: UserSummary;
  onboarding: OnboardingStatus;
  activePlantId?: string | null;
  plantReselectionRequired?: boolean;
  tenant?: { id: string; name: string };
  subscription?: {
    status: string;
    requiresPaymentBeforeUse?: boolean;
  };
};

export type LoginInput = { identifier: string; password: string; activePlantId?: string };
export type RegisterInput = {
  businessName: string;
  ownerName: string;
  mobile: string;
  password: string;
  email?: string;
  gstin?: string | null;
  planCode: string;
  billingCycle: 'MONTHLY' | 'YEARLY';
};

export type PublicPlanPrice = {
  priceVersionId: string;
  billingCycle: 'MONTHLY' | 'YEARLY' | 'CUSTOM';
  amount: number;
  currency: string;
};

export type PublicPlan = {
  id: string;
  code: string;
  name: string;
  trialDays: number;
  isRecommended?: boolean;
  ctaMode?: string;
  prices: PublicPlanPrice[];
};
