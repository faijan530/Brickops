"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { salesApi } from "./api";
import { useAuthStore } from "@/store/auth.store";

export function useGstSetup(plantId?: string) {
  const token = useAuthStore((state) => state.accessToken);
  return useQuery({
    queryKey: ["sales", "gst-setup", plantId ?? "none"],
    queryFn: () => salesApi.getGstSetup(plantId!),
    enabled: Boolean(token && plantId),
    staleTime: 30_000,
    retry: 1,
    refetchOnWindowFocus: false
  });
}

export function useGstTaxPreview() {
  return useMutation({ mutationFn: salesApi.taxPreview });
}

export function useUpdateGstRegistration() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: salesApi.updateGstRegistration,
    onSuccess: async (_data, variables) => {
      await qc.invalidateQueries({ queryKey: ["sales", "gst-setup", variables.plantId] });
    }
  });
}

export function useUpdateGstItemProfile() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: salesApi.updateGstItemProfile,
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ["sales", "gst-setup"] });
    }
  });
}
