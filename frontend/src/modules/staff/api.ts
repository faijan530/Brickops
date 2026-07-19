import { apiClient } from "@/services/api/client";
import { ApiResponse } from "@/types/api";

export interface RoleDto {
  id: string;
  name: string;
}

export interface PlantDto {
  id: string;
  name: string;
}

export interface StaffMembershipDto {
  plant: {
    id: string;
    name: string;
  };
}

export interface StaffCashierDto {
  id: string;
  plantId: string;
  isActive: boolean;
}

export interface StaffDto {
  id: string;
  fullName: string;
  email?: string | null;
  mobile: string;
  status: "ACTIVE" | "INACTIVE";
  createdAt: string;
  role: RoleDto;
  memberships: StaffMembershipDto[];
  cashiersUser: StaffCashierDto[];
}

export interface ListStaffResponse {
  rows: StaffDto[];
  total: number;
  page: number;
  pageSize: number;
}

export interface CreateStaffPayload {
  fullName: string;
  mobile: string;
  email?: string | null;
  roleId: string;
  plantIds: string[];
  password: string;
  status?: "ACTIVE" | "INACTIVE";
  createCashier?: boolean;
  cashierPlantId?: string;
  openingBalance?: number;
}

export interface UpdateStaffPayload {
  fullName?: string;
  mobile?: string;
  email?: string | null;
  roleId?: string;
  plantIds?: string[];
  status?: "ACTIVE" | "INACTIVE";
}

export const listStaff = async (params?: {
  page?: number;
  pageSize?: number;
  search?: string;
  roleId?: string;
  plantId?: string;
  status?: string;
}) => {
  const response = await apiClient.get<ApiResponse<ListStaffResponse>>("/staff", { params });
  return response.data.data;
};

export const createStaff = async (payload: CreateStaffPayload) => {
  const response = await apiClient.post<ApiResponse<StaffDto>>("/staff", payload);
  return response.data.data;
};

export const updateStaff = async (id: string, payload: UpdateStaffPayload) => {
  const response = await apiClient.patch<ApiResponse<StaffDto>>(`/staff/${id}`, payload);
  return response.data.data;
};

export const toggleStaffStatus = async (id: string, status: "ACTIVE" | "INACTIVE") => {
  const response = await apiClient.patch<ApiResponse<StaffDto>>(`/staff/${id}/status`, { status });
  return response.data.data;
};

export const listRoles = async () => {
  const response = await apiClient.get<ApiResponse<RoleDto[]>>("/staff/options/roles");
  return response.data.data;
};

export const listPlants = async () => {
  const response = await apiClient.get<ApiResponse<PlantDto[]>>("/staff/options/plants");
  return response.data.data;
};
