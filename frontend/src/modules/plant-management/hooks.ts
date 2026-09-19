import { useMutation, useQueryClient } from "@tanstack/react-query";
import { createPlant, CreatePlantPayload, setDefaultPlant, updatePlant, UpdatePlantPayload } from "./api";

export const useCreatePlant = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreatePlantPayload) => createPlant(payload),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["plants"] }),
        queryClient.invalidateQueries({ queryKey: ["activity"] }),
        queryClient.invalidateQueries({ queryKey: ["dashboard"] }),
        queryClient.invalidateQueries({ queryKey: ["profitability"] }),
        queryClient.invalidateQueries({ queryKey: ["subscription"] })
      ]);
    }
  });
};

export const useUpdatePlant = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ plantId, payload }: { plantId: string; payload: UpdatePlantPayload }) => updatePlant(plantId, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["plants"] });
      queryClient.invalidateQueries({ queryKey: ["staff"] });
      queryClient.invalidateQueries({ queryKey: ["activity"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard"] });
    }
  });
};


export const useSetDefaultPlant = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (plantId: string) => setDefaultPlant(plantId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["plants"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard"] });
      queryClient.invalidateQueries({ queryKey: ["activity"] });
    }
  });
};
