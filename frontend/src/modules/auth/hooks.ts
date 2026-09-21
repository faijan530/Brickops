"use client";

import { useMutation, useQuery } from "@tanstack/react-query";
import {
  completeDefaults,
  createPlant,
  getMyTenant,
  getOnboardingStatus,
  listPlants,
  loginAuth,
  logoutAuth,
  registerBusiness,
  RegisterPayload
} from "./api";
import { useAuthStore } from "@/store/auth.store";
import { useProductionStore } from "@/modules/production/store";

export const useRegisterBusiness = () => {
  const setAuth = useAuthStore((state) => state.setAuth);
  return useMutation({
    mutationFn: (payload: RegisterPayload) => registerBusiness(payload),
    onSuccess: (payload) => {
      setAuth({
        accessToken: payload.accessToken,
        refreshToken: payload.refreshToken,
        sessionId: payload.sessionId,
        user: payload.user,
        onboarding: payload.onboarding,
        activePlantId: payload.activePlantId ?? null,
        plantReselectionRequired: payload.plantReselectionRequired ?? false
      });
    }
  });
};

const queryOptions = {
  staleTime: 30_000,
  refetchOnWindowFocus: false,
  refetchOnReconnect: true,
  retry: 1
} as const;

export const useLogin = () => {
  const setAuth = useAuthStore((state) => state.setAuth);

  return useMutation({
    mutationFn: loginAuth,
    onSuccess: (payload) => {
      setAuth({
        accessToken: payload.accessToken,
        refreshToken: payload.refreshToken,
        sessionId: payload.sessionId,
        user: payload.user,
        onboarding: payload.onboarding,
        activePlantId: payload.activePlantId ?? null,
        plantReselectionRequired: payload.plantReselectionRequired ?? false
      });
    }
  });
};

export const useLogout = () => {
  const clearAuth = useAuthStore((state) => state.clearAuth);
  const clearAllQueues = useProductionStore((state) => state.clearAllQueues);
  const sessionId = useAuthStore((state) => state.sessionId);

  return useMutation({
    mutationFn: async () => {
      if (sessionId) await logoutAuth(sessionId);
    },
    onSettled: () => {
      clearAuth();
      clearAllQueues();
    }
  });
};

export const useTenantMe = (enabled = true) => {
  const accessToken = useAuthStore((state) => state.accessToken);
  return useQuery({
    queryKey: ["tenant", "me"],
    queryFn: getMyTenant,
    enabled: Boolean(accessToken) && enabled,
    ...queryOptions
  });
};

export const usePlants = (enabled = true) => {
  const accessToken = useAuthStore((state) => state.accessToken);
  return useQuery({
    queryKey: ["plants"],
    queryFn: listPlants,
    enabled: Boolean(accessToken) && enabled,
    ...queryOptions
  });
};

export const useCreateFirstPlant = () => useMutation({ mutationFn: createPlant });
export const useCompleteDefaults = () => useMutation({ mutationFn: completeDefaults });

export const useOnboardingStatus = (enabled = true) => {
  const accessToken = useAuthStore((state) => state.accessToken);
  return useQuery({
    queryKey: ["onboarding-status"],
    queryFn: getOnboardingStatus,
    enabled: Boolean(accessToken) && enabled,
    ...queryOptions
  });
};
