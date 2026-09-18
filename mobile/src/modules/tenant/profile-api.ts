import { apiRequest } from '@/core/api/client';

export type TenantProfile = {
  id: string;
  businessName: string;
  legalName: string | null;
  businessType: string | null;
  gstin: string | null;
  address: string | null;
  state: string | null;
  district: string | null;
  pincode: string | null;
  mobile: string | null;
  email: string | null;
  defaultTimezone: string;
  defaultLocale: string;
  status: 'ACTIVE' | 'INACTIVE';
  createdAt: string;
  updatedAt: string;
};

export type TenantProfileUpdate = Partial<Pick<
  TenantProfile,
  | 'businessName'
  | 'legalName'
  | 'gstin'
  | 'address'
  | 'state'
  | 'district'
  | 'pincode'
  | 'mobile'
  | 'email'
  | 'defaultTimezone'
  | 'defaultLocale'
>>;

export const tenantProfileApi = {
  get: () => apiRequest<TenantProfile>('/tenants/me/profile'),
  update: (patch: TenantProfileUpdate) => apiRequest<TenantProfile>('/tenants/me/profile', {
    method: 'PATCH',
    body: JSON.stringify(patch),
  }),
};
