"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { alertsApi } from "./api";

export const useAlerts = (params?: { plantId?: string; unresolvedOnly?: boolean; page?: number; pageSize?: number }) =>
  useQuery({ queryKey: ["alerts", JSON.stringify(params ?? {})], queryFn: () => alertsApi.list(params), staleTime: 30_000, retry: 1, refetchOnReconnect: true, refetchOnWindowFocus: false });

export const useResolveAlert = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => alertsApi.resolve(id),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ["alerts"] });
      await qc.invalidateQueries({ queryKey: ["dashboard", "alerts"] });
    }
  });
};

