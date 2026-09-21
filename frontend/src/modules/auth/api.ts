import { apiClient } from "@/services/api/client";
import { ApiResponse, LoginUserDto, OnboardingStatus, PlantDto } from "@/types/api";

export interface RegisterPayload {
  businessName: string;
  ownerName: string;
  mobile: string;
  email?: string;
  password: string;
  gstin?: string | null;
  planCode: string;
  billingCycle: "MONTHLY" | "YEARLY";
}

export interface RegistrationSubscription {
  planCode: string;
  planName: string;
  status: "TRIAL" | "EXPIRED" | string;
  trialDays: number;
  trialStartedAt: string | null;
  trialEndsAt: string | null;
  billingCycle: "MONTHLY" | "YEARLY";
  priceVersionId: string;
  requiresPaymentBeforeUse: boolean;
}

export interface AuthPayload {
  accessToken: string;
  refreshToken: string;
  sessionId: string;
  user: LoginUserDto;
  onboarding: OnboardingStatus;
  activePlantId?: string | null;
  plantReselectionRequired?: boolean;
}

export const registerBusiness = async (payload: RegisterPayload) => {
  const { data } = await apiClient.post<ApiResponse<AuthPayload & { tenant: { id: string; name: string }; subscription: RegistrationSubscription }>>("/auth/register", payload);
  return data.data;
};

export const loginAuth = async (payload: { identifier: string; password: string; activePlantId?: string }) => {
  const { data } = await apiClient.post<ApiResponse<AuthPayload>>("/auth/login", payload);
  return data.data;
};

export const requestPasswordRecovery = async (mobile: string) => {
  const { data } = await apiClient.post<ApiResponse<Record<string, never>>>("/auth/forgot-password", { mobile });
  return data.message;
};

export const resetPasswordWithRecoveryCode = async (payload: { mobile: string; code: string; newPassword: string }) => {
  const { data } = await apiClient.post<ApiResponse<Record<string, never>>>("/auth/reset-password", payload);
  return data.message;
};

export const logoutAuth = async (sessionId: string) => {
  await apiClient.post<ApiResponse<unknown>>("/auth/logout", { sessionId });
};

export const getMyTenant = async () => {
  const { data } = await apiClient.get<ApiResponse<unknown>>("/tenants/me");
  return data.data;
};

export const listPlants = async () => {
  const { data } = await apiClient.get<ApiResponse<PlantDto[]>>("/plants");
  return data.data;
};

export const createPlant = async (payload: {
  plantName: string;
  address: string;
  state: string;
  district: string;
  mobile?: string;
}) => {
  const { data } = await apiClient.post<ApiResponse<{ plant: PlantDto; onboarding: OnboardingStatus }>>("/onboarding/plant", payload);
  return data.data;
};

export const completeDefaults = async (payload: {
  useDefaultBrickSizes: boolean;
  useDefaultUnits: boolean;
  useDefaultMaterialTypes: boolean;
  useDefaultExpenseCategories: boolean;
}) => {
  const { data } = await apiClient.post<ApiResponse<OnboardingStatus>>("/onboarding/masters/defaults", payload);
  return data.data;
};

export const getOnboardingStatus = async () => {
  const { data } = await apiClient.get<ApiResponse<OnboardingStatus>>("/onboarding/status");
  return data.data;
};


export const setSessionActivePlant = async (activePlantId: string) => {
  const { data } = await apiClient.put<ApiResponse<{
    activePlantId: string;
    plant: { id: string; name: string; isDefault: boolean; timezone?: string | null };
    plantReselectionRequired: false;
  }>>("/auth/session/active-plant", { activePlantId });
  return data.data;
};


export interface OwnSession {
  id: string;
  status: string;
  currentSession: boolean;
  deviceSummary: string;
  activePlant: { id: string; name: string; status: string } | null;
  createdAt: string;
  updatedAt: string;
  expiresAt: string;
  revokedAt: string | null;
}

export const listOwnSessions = async () => {
  const { data } = await apiClient.get<ApiResponse<OwnSession[]>>("/auth/sessions");
  return data.data;
};

export const revokeOwnSession = async (sessionId: string) => {
  const { data } = await apiClient.post<ApiResponse<{
    id: string;
    revoked: true;
    alreadyInactive: boolean;
    currentSession: boolean;
  }>>(`/auth/sessions/${sessionId}/revoke`, {});
  return data.data;
};

export const revokeOtherSessions = async () => {
  const { data } = await apiClient.post<ApiResponse<{
    revokedCount: number;
    currentSessionId: string;
  }>>("/auth/sessions/revoke-others", {});
  return data.data;
};
