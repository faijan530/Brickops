import { apiClient } from "@/services/api/client";
import { ApiResponse, PlantDto, UserDto } from "@/types/api";

export interface RegisterPayload {
  tenant: { name: string; businessType: string; gstin?: string; mobile: string; email: string };
  owner: { fullName: string; mobile: string; email: string; password: string };
  plant: { name: string; address: string; state: string; district: string };
}

export const registerAuth = async (payload: RegisterPayload) => {
  const { data } = await apiClient.post<ApiResponse<unknown>>("/auth/register", payload);
  return data;
};

export const loginAuth = async (payload: { identifier: string; password: string; activePlantId?: string }) => {
  const { data } = await apiClient.post<
    ApiResponse<{ accessToken: string; refreshToken: string; sessionId: string; user: UserDto }>
  >("/auth/login", payload);
  return data.data;
};

export const logoutAuth = async (sessionId: string) => {
  await apiClient.post<ApiResponse<unknown>>("/auth/logout", { sessionId });
};

export const getMyTenant = async () => {
  const { data } = await apiClient.get<ApiResponse<unknown>>("/tenants/me");
  return data.data;
};

export const listPlants = async () => {
  const { data } = await apiClient.get<ApiResponse<PlantDto[]>>("/plants");
  return data.data;
};

export const createPlant = async (payload: { name: string; address: string; state: string; district: string }) => {
  const { data } = await apiClient.post<ApiResponse<PlantDto>>("/plants", payload);
  return data.data;
};