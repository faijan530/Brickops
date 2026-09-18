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
  logo: {
    available: boolean;
    url: string | null;
  };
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
  uploadLogo: (input: { mimeType: 'image/png' | 'image/jpeg'; dataBase64: string }) =>
    apiRequest<{ available: true; url: string; mimeType: string; width: number; height: number; sizeBytes: number }>(
      '/tenants/me/logo',
      { method: 'POST', body: JSON.stringify(input) },
    ),
  removeLogo: () => apiRequest<{ removed: boolean; available: false; url: null }>(
    '/tenants/me/logo',
    { method: 'DELETE' },
  ),
};
