"use client";

import { useMutation, useQuery } from "@tanstack/react-query";
import { createPlant, getMyTenant, listPlants, loginAuth, logoutAuth, registerAuth, RegisterPayload } from "./api";
import { useAuthStore } from "@/store/auth.store";

export const useRegister = () => useMutation({ mutationFn: (payload: RegisterPayload) => registerAuth(payload) });

export const useLogin = () => {
  const setAuth = useAuthStore((state) => state.setAuth);

  return useMutation({
    mutationFn: loginAuth,
    onSuccess: (payload) => {
      setAuth(
        {
          accessToken: payload.accessToken,
          refreshToken: payload.refreshToken,
          sessionId: payload.sessionId
        },
        payload.user
      );
    }
  });
};

export const useLogout = () => {
  const clearAuth = useAuthStore((state) => state.clearAuth);
  const sessionId = useAuthStore((state) => state.sessionId);

  return useMutation({
    mutationFn: async () => {
      if (sessionId) await logoutAuth(sessionId);
    },
    onSettled: () => clearAuth()
  });
};

export const useTenantMe = () => useQuery({ queryKey: ["tenant", "me"], queryFn: getMyTenant });
export const usePlants = () => useQuery({ queryKey: ["plants"], queryFn: listPlants });
export const useCreatePlant = () => useMutation({ mutationFn: createPlant });