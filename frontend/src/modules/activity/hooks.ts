import { useQuery } from "@tanstack/react-query";
import { ActivityListParams, listActivity } from "./api";

export const activityKeys = {
  all: ["activity"] as const,
  list: (params: ActivityListParams) => [...activityKeys.all, "list", params] as const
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
