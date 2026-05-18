"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  createBrick,
  createCustomer,
  createExpenseCategory,
  createMaterial,
  createUnit,
  createVendor,
  deleteBrick,
  deleteCustomer,
  deleteExpenseCategory,
  deleteMaterial,
  deleteUnit,
  deleteVendor,
  getMasterSyncSnapshot,
  getMasterSyncVersion,
  listBricks,
  listCustomers,
  listExpenseCategories,
  listMaterials,
  listUnits,
  listVendors,
  getCustomerById,
  updateBrick,
  updateCustomer,
  updateExpenseCategory,
  updateMaterial,
  updateUnit,
  updateVendor
} from "./api";
import { useMasterCacheStore } from "./store";
import { useAuthStore } from "@/store/auth.store";

const keys = {
  bricks: ["masters", "bricks"] as const,
  units: ["masters", "units"] as const,
  materials: ["masters", "materials"] as const,
  expenses: ["masters", "expense-categories"] as const,
  customers: ["masters", "customers"] as const,
  vendors: ["masters", "vendors"] as const,
  version: ["masters", "sync-version"] as const
};

const useInvalidate = () => {
  const queryClient = useQueryClient();
  return async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: keys.bricks }),
      queryClient.invalidateQueries({ queryKey: keys.units }),
      queryClient.invalidateQueries({ queryKey: keys.materials }),
      queryClient.invalidateQueries({ queryKey: keys.expenses }),
      queryClient.invalidateQueries({ queryKey: keys.customers }),
      queryClient.invalidateQueries({ queryKey: keys.vendors }),
      queryClient.invalidateQueries({ queryKey: keys.version })
    ]);
  };
};

const queryOptions = {
  staleTime: 30_000,
  refetchOnWindowFocus: false,
  refetchOnReconnect: true,
  retry: 1
} as const;

const useMasterQuery = <T>(queryKey: readonly string[], queryFn: () => Promise<T>) => {
  const accessToken = useAuthStore((state) => state.accessToken);
  return useQuery({
    queryKey,
    queryFn,
    enabled: Boolean(accessToken),
    ...queryOptions
  });
};

export const useBricks = () => useMasterQuery(keys.bricks, listBricks);
export const useUnits = () => useMasterQuery(keys.units, listUnits);
export const useMaterials = () => useMasterQuery(keys.materials, listMaterials);
export const useExpenseCategories = () => useMasterQuery(keys.expenses, listExpenseCategories);
export const useCustomers = (params?: { search?: string; status?: "ACTIVE" | "INACTIVE" | "ALL"; page?: number; pageSize?: number }) =>
  useMasterQuery([...keys.customers, JSON.stringify(params ?? {})], () => listCustomers(params));
export const useCustomerById = (id?: string) =>
  useQuery({
    queryKey: id ? [...keys.customers, "detail", id] : [...keys.customers, "detail", "none"],
    queryFn: () => getCustomerById(id!),
    enabled: Boolean(id),
    ...queryOptions
  });
export const useVendors = () => useMasterQuery(keys.vendors, listVendors);

export const useMasterSyncVersion = () => useQuery({
  queryKey: keys.version,
  queryFn: getMasterSyncVersion,
  refetchInterval: 60_000,
  ...queryOptions
});

export const useSyncMasters = () => {
  const setSnapshot = useMasterCacheStore((s) => s.setSnapshot);
  return useMutation({ mutationFn: getMasterSyncSnapshot, onSuccess: (snapshot) => setSnapshot(snapshot) });
};

export const useCreateBrick = () => { const invalidate = useInvalidate(); return useMutation({ mutationFn: createBrick, onSuccess: invalidate }); };
export const useUpdateBrick = () => { const invalidate = useInvalidate(); return useMutation({ mutationFn: ({ id, payload }: { id: string; payload: Parameters<typeof updateBrick>[1] }) => updateBrick(id, payload), onSuccess: invalidate }); };
export const useDeleteBrick = () => { const invalidate = useInvalidate(); return useMutation({ mutationFn: deleteBrick, onSuccess: invalidate }); };

export const useCreateUnit = () => { const invalidate = useInvalidate(); return useMutation({ mutationFn: createUnit, onSuccess: invalidate }); };
export const useUpdateUnit = () => { const invalidate = useInvalidate(); return useMutation({ mutationFn: ({ id, payload }: { id: string; payload: Parameters<typeof updateUnit>[1] }) => updateUnit(id, payload), onSuccess: invalidate }); };
export const useDeleteUnit = () => { const invalidate = useInvalidate(); return useMutation({ mutationFn: deleteUnit, onSuccess: invalidate }); };

export const useCreateMaterial = () => { const invalidate = useInvalidate(); return useMutation({ mutationFn: createMaterial, onSuccess: invalidate }); };
export const useUpdateMaterial = () => { const invalidate = useInvalidate(); return useMutation({ mutationFn: ({ id, payload }: { id: string; payload: Parameters<typeof updateMaterial>[1] }) => updateMaterial(id, payload), onSuccess: invalidate }); };
export const useDeleteMaterial = () => { const invalidate = useInvalidate(); return useMutation({ mutationFn: deleteMaterial, onSuccess: invalidate }); };

export const useCreateExpenseCategory = () => { const invalidate = useInvalidate(); return useMutation({ mutationFn: createExpenseCategory, onSuccess: invalidate }); };
export const useUpdateExpenseCategory = () => { const invalidate = useInvalidate(); return useMutation({ mutationFn: ({ id, payload }: { id: string; payload: Parameters<typeof updateExpenseCategory>[1] }) => updateExpenseCategory(id, payload), onSuccess: invalidate }); };
export const useDeleteExpenseCategory = () => { const invalidate = useInvalidate(); return useMutation({ mutationFn: deleteExpenseCategory, onSuccess: invalidate }); };

export const useCreateCustomer = () => { const invalidate = useInvalidate(); return useMutation({ mutationFn: createCustomer, onSuccess: invalidate }); };
export const useUpdateCustomer = () => { const invalidate = useInvalidate(); return useMutation({ mutationFn: ({ id, payload }: { id: string; payload: Parameters<typeof updateCustomer>[1] }) => updateCustomer(id, payload), onSuccess: invalidate }); };
export const useDeleteCustomer = () => { const invalidate = useInvalidate(); return useMutation({ mutationFn: deleteCustomer, onSuccess: invalidate }); };

export const useCreateVendor = () => { const invalidate = useInvalidate(); return useMutation({ mutationFn: createVendor, onSuccess: invalidate }); };
export const useUpdateVendor = () => { const invalidate = useInvalidate(); return useMutation({ mutationFn: ({ id, payload }: { id: string; payload: Parameters<typeof updateVendor>[1] }) => updateVendor(id, payload), onSuccess: invalidate }); };
export const useDeleteVendor = () => { const invalidate = useInvalidate(); return useMutation({ mutationFn: deleteVendor, onSuccess: invalidate }); };
