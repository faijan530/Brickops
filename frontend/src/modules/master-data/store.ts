"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import { MasterSyncSnapshot } from "./types";

type MasterCacheState = {
  snapshot: MasterSyncSnapshot | null;
  lastSyncedAt: string | null;
  setSnapshot: (snapshot: MasterSyncSnapshot) => void;
  clear: () => void;
};

export const useMasterCacheStore = create<MasterCacheState>()(
  persist(
    (set) => ({
      snapshot: null,
      lastSyncedAt: null,
      setSnapshot: (snapshot) => set({ snapshot, lastSyncedAt: new Date().toISOString() }),
      clear: () => set({ snapshot: null, lastSyncedAt: null })
    }),
    {
      name: "brickops-master-cache"
    }
  )
);
