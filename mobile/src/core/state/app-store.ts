import { create } from 'zustand';
import type { SupportedLocale } from '@/core/i18n/locale';

export type SyncSummary = {
  pending: number;
  needsAttention: number;
  syncing: boolean;
};

type AppState = {
  activePlantId: string | null;
  locale: SupportedLocale | null;
  sync: SyncSummary;
  setActivePlantId: (plantId: string | null) => void;
  setLocale: (locale: SupportedLocale) => void;
  setSyncSummary: (sync: SyncSummary) => void;
  reset: () => void;
};

const initialSync: SyncSummary = { pending: 0, needsAttention: 0, syncing: false };

export const useAppStore = create<AppState>((set) => ({
  activePlantId: null,
  locale: null,
  sync: initialSync,
  setActivePlantId: (activePlantId) => set({ activePlantId }),
  setLocale: (locale) => set({ locale }),
  setSyncSummary: (sync) => set({ sync }),
  reset: () => set({ activePlantId: null, locale: null, sync: initialSync })
}));
