import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  listStaff,
  createStaff,
  updateStaff,
  toggleStaffStatus,
  listRoles,
  listPlants,
  CreateStaffPayload,
  UpdateStaffPayload
} from "./api";

const staffKeys = {
  all: ["staff"] as const,
  lists: () => [...staffKeys.all, "list"] as const,
  list: (filters: any) => [...staffKeys.lists(), filters] as const,
  roles: () => [...staffKeys.all, "roles"] as const,
  plants: () => [...staffKeys.all, "plants"] as const
};

export const useStaffList = (filters: {
  page?: number;
  pageSize?: number;
  search?: string;
  roleId?: string;
  plantId?: string;
  status?: string;
}, enabled = true) =>
  useQuery({
    queryKey: staffKeys.list(filters),
    queryFn: () => listStaff(filters),
    enabled,
    placeholderData: (previousData) => previousData,
    staleTime: 10_000
  });

export const useCreateStaff = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreateStaffPayload) => createStaff(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: staffKeys.lists() });
      queryClient.invalidateQueries({ queryKey: ["cashiers"] });
    }
  });
};

export const useUpdateStaff = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: UpdateStaffPayload }) =>
      updateStaff(id, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: staffKeys.lists() });
      queryClient.invalidateQueries({ queryKey: ["cashiers"] });
    }
  });
};

export const useToggleStaffStatus = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, status }: { id: string; status: "ACTIVE" | "INACTIVE" }) =>
      toggleStaffStatus(id, status),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: staffKeys.lists() });
      queryClient.invalidateQueries({ queryKey: ["cashiers"] });
    }
  });
};

export const useRoles = (enabled = true) =>
  useQuery({
    queryKey: staffKeys.roles(),
    queryFn: listRoles,
    enabled,
    staleTime: 300_000
  });

export const usePlants = (enabled = true) =>
  useQuery({
    queryKey: staffKeys.plants(),
    queryFn: listPlants,
    enabled,
    staleTime: 300_000
  });
