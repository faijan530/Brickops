"use client";

import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import { AuthTokens, UserDto } from "@/types/api";

interface AuthState {
  accessToken: string | null;
  refreshToken: string | null;
  sessionId: string | null;
  user: UserDto | null;
  activePlantId: string | null;
  setAuth: (tokens: AuthTokens, user: UserDto) => void;
  setAccessToken: (token: string) => void;
  setActivePlantId: (plantId: string) => void;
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
      setAuth: (tokens, user) =>
        set({
          accessToken: tokens.accessToken,
          refreshToken: tokens.refreshToken,
          sessionId: tokens.sessionId,
          user
        }),
      setAccessToken: (token) => set({ accessToken: token }),
      setActivePlantId: (plantId) => set({ activePlantId: plantId }),
      clearAuth: () => set({ accessToken: null, refreshToken: null, sessionId: null, user: null, activePlantId: null })
    }),
    {
      name: "brickops-auth-cache",
      storage: createJSONStorage(() => localStorage)
    }
  )
);