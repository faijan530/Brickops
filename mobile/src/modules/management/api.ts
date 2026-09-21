import { apiRequest } from '@/core/api/client';

export type PlantOption = {
  id: string;
  name: string;
  address?: string;
  state?: string;
  district?: string;
  latitude?: number | null;
  longitude?: number | null;
  timezone?: string | null;
  isDefault?: boolean;
  status?: 'ACTIVE' | 'INACTIVE';
  responsibleUserId?: string | null;
  responsibleUser?: { id: string; fullName: string; role?: { name: string } } | null;
};

export type CreatePlantPayload = {
  name: string;
  address: string;
  state: string;
  district: string;
  mobile?: string;
  latitude?: number | null;
  longitude?: number | null;
  timezone?: string | null;
};

export type RoleOption = { id: string; name: string };

export type Staff = {
  id: string;
  fullName: string;
  email?: string | null;
  mobile: string;
  status: 'ACTIVE' | 'INACTIVE';
  role: RoleOption;
  memberships: { plant: PlantOption }[];
};

export type MasterRow = {
  id: string;
  name: string;
  code?: string;
  sizeLabel?: string;
  description?: string | null;
  status?: string;
  unit?: { id: string; name: string; code: string };
  unitId?: string;
};

function qs(params: Record<string, string | number | undefined>) {
  const s = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== '') s.set(k, String(v));
  });
  const q = s.toString();
  return q ? `?${q}` : '';
}

export const managementApi = {
  plants: async () => {
    const plants = await apiRequest<PlantOption[]>('/plants');
    return plants.filter((plant) => plant.status !== 'INACTIVE');
  },
  createPlant: (payload: CreatePlantPayload) =>
    apiRequest<PlantOption>('/plants', { method: 'POST', body: JSON.stringify(payload) }),
  roles: () => apiRequest<RoleOption[]>('/staff/options/roles'),
  updatePlantResponsibility: (plantId: string, responsibleUserId: string | null) =>
    apiRequest<PlantOption>(`/plants/${plantId}`, {
      method: 'PATCH',
      body: JSON.stringify({ responsibleUserId })
    }),
  updatePlantMetadata: (plantId: string, patch: Partial<Pick<PlantOption, 'latitude' | 'longitude' | 'timezone'>>) =>
    apiRequest<PlantOption>(`/plants/${plantId}`, {
      method: 'PATCH',
      body: JSON.stringify(patch)
    }),
  setDefaultPlant: (plantId: string) =>
    apiRequest<PlantOption>(`/plants/${plantId}/set-default`, { method: 'POST' }),
  staff: (params: Record<string, string | number | undefined> = {}) =>
    apiRequest<{ rows: Staff[]; total: number; page: number; pageSize: number }>(`/staff${qs({ page: 1, pageSize: 100, ...params })}`),
  createStaff: (payload: {
    fullName: string;
    mobile: string;
    email?: string | null;
    roleId: string;
    plantIds: string[];
    password: string;
    status?: 'ACTIVE' | 'INACTIVE';
  }) => apiRequest<Staff>('/staff', { method: 'POST', body: JSON.stringify(payload) }),
  setStaffStatus: (id: string, status: 'ACTIVE' | 'INACTIVE') =>
    apiRequest<Staff>(`/staff/${id}/status`, { method: 'PATCH', body: JSON.stringify({ status }) }),
  bricks: () => apiRequest<MasterRow[]>('/bricks'),
  units: () => apiRequest<MasterRow[]>('/units'),
  materials: () => apiRequest<MasterRow[]>('/materials'),
  expenseCategories: () => apiRequest<MasterRow[]>('/expense-categories'),
  createBrick: (name: string, sizeLabel: string) =>
    apiRequest<MasterRow>('/bricks', { method: 'POST', body: JSON.stringify({ name, sizeLabel }) }),
  createUnit: (name: string, code: string) =>
    apiRequest<MasterRow>('/units', { method: 'POST', body: JSON.stringify({ name, code }) }),
  createMaterial: (name: string, unitId: string) =>
    apiRequest<MasterRow>('/materials', { method: 'POST', body: JSON.stringify({ name, unitId }) }),
  createExpenseCategory: (name: string) =>
    apiRequest<MasterRow>('/expense-categories', { method: 'POST', body: JSON.stringify({ name }) })
};
