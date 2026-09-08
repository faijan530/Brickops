import { apiClient } from "@/services/api/client";
import { ApiResponse, PlantDto } from "@/types/api";

export type UpdatePlantPayload = Partial<{
  name: string;
  address: string;
  state: string;
  district: string;
  status: "ACTIVE" | "INACTIVE";
  responsibleUserId: string | null;
}>;

export const updatePlant = async (plantId: string, payload: UpdatePlantPayload) => {
  const response = await apiClient.patch<ApiResponse<PlantDto>>(`/plants/${plantId}`, payload);
  return response.data.data;
};
