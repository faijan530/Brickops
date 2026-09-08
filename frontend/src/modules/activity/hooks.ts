import { useQuery } from "@tanstack/react-query";
import { ActivityListParams, listActivity, listActivityActors } from "./api";

export const activityKeys = {
  all: ["activity"] as const,
  list: (params: ActivityListParams) => [...activityKeys.all, "list", params] as const,
  actors: (plantId?: string) => [...activityKeys.all, "actors", plantId ?? "all"] as const
};

export const useActivity = (params: ActivityListParams, enabled = true) =>
  useQuery({
    queryKey: activityKeys.list(params),
    queryFn: () => listActivity(params),
    enabled,
    staleTime: 15_000,
    refetchInterval: 60_000,
    refetchOnWindowFocus: true
  });

export const useActivityActors = (plantId?: string, enabled = true) =>
  useQuery({
    queryKey: activityKeys.actors(plantId),
    queryFn: () => listActivityActors(plantId),
    enabled,
    staleTime: 30_000,
    refetchOnWindowFocus: true
  });
