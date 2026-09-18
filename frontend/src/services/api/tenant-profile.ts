import { apiClient } from "./client";
import type { ApiResponse } from "@/types/api";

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
  status: "ACTIVE" | "INACTIVE";
  createdAt: string;
  updatedAt: string;
  logo: {
    available: boolean;
    url: string | null;
  };
};

export type TenantProfileUpdate = Partial<Pick<
  TenantProfile,
  | "businessName"
  | "legalName"
  | "gstin"
  | "address"
  | "state"
  | "district"
  | "pincode"
  | "mobile"
  | "email"
  | "defaultTimezone"
  | "defaultLocale"
>>;

export async function getTenantProfile() {
  const response = await apiClient.get<ApiResponse<TenantProfile>>("/tenants/me/profile");
  return response.data.data;
}

export async function updateTenantProfile(patch: TenantProfileUpdate) {
  const response = await apiClient.patch<ApiResponse<TenantProfile>>("/tenants/me/profile", patch);
  return response.data.data;
}


export type TenantLogoUpload = {
  mimeType: "image/png" | "image/jpeg";
  dataBase64: string;
};

export async function uploadTenantLogo(input: TenantLogoUpload) {
  const response = await apiClient.post<ApiResponse<{
    available: true;
    url: string;
    mimeType: "image/png" | "image/jpeg";
    width: number;
    height: number;
    sizeBytes: number;
  }>>("/tenants/me/logo", input);
  return response.data.data;
}

export async function removeTenantLogo() {
  const response = await apiClient.delete<ApiResponse<{
    removed: boolean;
    available: false;
    url: null;
  }>>("/tenants/me/logo");
  return response.data.data;
}

export async function getTenantLogoBlob() {
  const response = await apiClient.get<Blob>("/tenants/me/logo", {
    responseType: "blob"
  });
  return response.data;
}
