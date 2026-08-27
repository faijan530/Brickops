import { apiRequest } from '@/core/api/client';

export interface PlantOption {
  id: string;
  name: string;
}

export interface RoleOption {
  id: string;
  name: string;
}

export interface StaffMembership {
  plant: PlantOption;
}

export interface StaffCashier {
  id: string;
  plantId: string;
  isActive: boolean;
  plant?: PlantOption;
}

export interface Staff {
  id: string;
  fullName: string;
  email?: string | null;
  mobile: string;
  status: 'ACTIVE' | 'INACTIVE';
  createdAt?: string;
  role: RoleOption;
  memberships: StaffMembership[];
  cashiersUser: StaffCashier[];
}

export interface CreateStaffPayload {
  fullName: string;
  mobile: string;
  email?: string | null | undefined;
  roleId: string;
  plantIds: string[];
  password: string;
  status?: 'ACTIVE' | 'INACTIVE' | undefined;
  createCashier?: boolean | undefined;
  cashierPlantId?: string | undefined;
  openingBalance?: number | undefined;
}

export interface UpdateStaffPayload {
  fullName?: string | undefined;
  mobile?: string | undefined;
  email?: string | null | undefined;
  roleId?: string | undefined;
  plantIds?: string[] | undefined;
  status?: 'ACTIVE' | 'INACTIVE' | undefined;
}

function qs(params: Record<string, string | number | undefined>): string {
  const s = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== '') {
      s.set(k, String(v));
    }
  });
  const q = s.toString();
  return q ? `?${q}` : '';
}

export const staffApi = {
  list: (params: Record<string, string | number | undefined> = {}) =>
    apiRequest<{ rows: Staff[]; total: number; page: number; pageSize: number }>(
      `/staff${qs({ page: 1, pageSize: 100, ...params })}`
    ),

  get: (id: string) => apiRequest<Staff>(`/staff/${id}`),

  create: (payload: CreateStaffPayload) =>
    apiRequest<Staff>('/staff', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  update: (id: string, payload: UpdateStaffPayload) =>
    apiRequest<Staff>(`/staff/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  toggleStatus: (id: string, status: 'ACTIVE' | 'INACTIVE') =>
    apiRequest<Staff>(`/staff/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    }),

  roles: () => apiRequest<RoleOption[]>('/staff/options/roles'),

  plants: () => apiRequest<PlantOption[]>('/staff/options/plants'),
};
