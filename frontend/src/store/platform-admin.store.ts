"use client";

import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

export type PlatformAdminIdentity = {
  id: string;
  fullName: string;
  email: string;
  role: "SUPER_ADMIN" | "SUPPORT_ADMIN";
  permissions: string[];
};

type PlatformAdminAuthState = {
  accessToken: string | null;
  refreshToken: string | null;
  sessionId: string | null;
  admin: PlatformAdminIdentity | null;
  setAuth: (input: { accessToken: string; refreshToken: string; sessionId: string; admin: PlatformAdminIdentity }) => void;
  setAccessToken: (accessToken: string) => void;
  clearAuth: () => void;
};

export const usePlatformAdminStore = create<PlatformAdminAuthState>()(
  persist(
    (set) => ({
      accessToken: null,
      refreshToken: null,
      sessionId: null,
      admin: null,
      setAuth: (input) => set(input),
      setAccessToken: (accessToken) => set({ accessToken }),
      clearAuth: () => set({ accessToken: null, refreshToken: null, sessionId: null, admin: null })
    }),
    {
      name: "brickops-platform-admin-auth-cache",
      storage: createJSONStorage(() => localStorage)
    }
  )
);
