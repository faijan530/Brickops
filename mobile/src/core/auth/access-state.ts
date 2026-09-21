import { create } from 'zustand';
import type { UserSummary } from '@/modules/auth/types';

export type AccessMode =
  | 'BOOTSTRAPPING'
  | 'ANONYMOUS'
  | 'OPERATIONAL'
  | 'OFFLINE_LAST_VERIFIED'
  | 'OWNER_RECOVERY'
  | 'STAFF_BLOCKED'
  | 'VERIFY_ERROR';

type AuthAccessStore = {
  mode: AccessMode;
  user: UserSummary | null;
  verifiedAt: string | null;
  plantReselectionRequired: boolean;
  setAccess: (mode: AccessMode, user?: UserSummary | null, verifiedAt?: string | null) => void;
  setPlantReselectionRequired: (required: boolean) => void;
  resetAccess: () => void;
};

export const useAuthAccessStore = create<AuthAccessStore>((set) => ({
  mode: 'BOOTSTRAPPING',
  user: null,
  verifiedAt: null,
  plantReselectionRequired: false,
  setAccess: (mode, user = null, verifiedAt = null) => set({ mode, user, verifiedAt }),
  setPlantReselectionRequired: (plantReselectionRequired) => set({ plantReselectionRequired }),
  resetAccess: () => set({ mode: 'ANONYMOUS', user: null, verifiedAt: null, plantReselectionRequired: false })
}));
