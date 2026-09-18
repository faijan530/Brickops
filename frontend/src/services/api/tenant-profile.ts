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
