"use client";

import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import { LoginUserDto, OnboardingStatus } from "@/types/api";

interface AuthState {
  accessToken: string | null;
  refreshToken: string | null;
  sessionId: string | null;
  user: LoginUserDto | null;
  activePlantId: string | null;
  onboarding: OnboardingStatus | null;
  setAuth: (input: {
    accessToken: string;
    refreshToken: string;
    sessionId: string;
    user: LoginUserDto;
    onboarding: OnboardingStatus | null;
  }) => void;
  setAccessToken: (token: string) => void;
  setActivePlantId: (plantId: string) => void;
  setOnboarding: (onboarding: OnboardingStatus) => void;
  clearAuth: () => void;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      accessToken: null,
      refreshToken: null,
      sessionId: null,
      user: null,
      activePlantId: null,
      onboarding: null,
      setAuth: ({ accessToken, refreshToken, sessionId, user, onboarding }) =>
        set({ accessToken, refreshToken, sessionId, user, onboarding }),
      setAccessToken: (token) => set({ accessToken: token }),
      setActivePlantId: (plantId) => set({ activePlantId: plantId }),
      setOnboarding: (onboarding) => set({ onboarding }),
      clearAuth: () =>
        set({ accessToken: null, refreshToken: null, sessionId: null, user: null, activePlantId: null, onboarding: null })
    }),
    {
      name: "brickops-auth-cache",
      storage: createJSONStorage(() => localStorage)
    }
  )
);