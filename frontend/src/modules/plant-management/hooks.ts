import { useMutation, useQueryClient } from "@tanstack/react-query";
import { updatePlant, UpdatePlantPayload } from "./api";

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
