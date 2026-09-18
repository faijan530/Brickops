import { apiClient } from "@/services/api/client";
import { ApiResponse, PlantDto } from "@/types/api";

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

export type UpdatePlantPayload = Partial<{
  name: string;
  address: string;
  state: string;
  district: string;
  status: "ACTIVE" | "INACTIVE";
  responsibleUserId: string | null;
  latitude: number | null;
  longitude: number | null;
  timezone: string | null;
}>;

export const createPlant = async (payload: CreatePlantPayload) => {
  const response = await apiClient.post<ApiResponse<PlantDto>>("/plants", payload);
  return response.data.data;
};

export const updatePlant = async (plantId: string, payload: UpdatePlantPayload) => {
  const response = await apiClient.patch<ApiResponse<PlantDto>>(`/plants/${plantId}`, payload);
  return response.data.data;
};


export const setDefaultPlant = async (plantId: string) => {
  const response = await apiClient.post<ApiResponse<PlantDto>>(`/plants/${plantId}/set-default`, {});
  return response.data.data;
};
