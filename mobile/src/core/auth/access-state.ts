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
  setAccess: (mode: AccessMode, user?: UserSummary | null, verifiedAt?: string | null) => void;
  resetAccess: () => void;
};

export const useAuthAccessStore = create<AuthAccessStore>((set) => ({
  mode: 'BOOTSTRAPPING',
  user: null,
  verifiedAt: null,
  setAccess: (mode, user = null, verifiedAt = null) => set({ mode, user, verifiedAt }),
  resetAccess: () => set({ mode: 'ANONYMOUS', user: null, verifiedAt: null })
}));
