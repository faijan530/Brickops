import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useAuthAccessStore } from '@/core/auth/access-state';
import { useAppStore } from '@/core/state/app-store';
import { readReadCache, writeReadCache } from './read-cache';

export function useDurableOptions<T>(input: {
  namespace: string;
  queryKey: readonly unknown[];
  queryFn: () => Promise<T>;
  empty: T;
  plantScoped?: boolean;
  enabled?: boolean;
}): { data: T; isLoading: boolean; isCached: boolean } {
  const user = useAuthAccessStore((state) => state.user);
  const mode = useAuthAccessStore((state) => state.mode);
  const plantId = useAppStore((state) => state.activePlantId);
  const scopePlant = input.plantScoped ? plantId ?? 'none' : 'all';
  const cacheKey = `${input.namespace}:${user?.tenantId ?? 'none'}:${user?.id ?? 'none'}:${scopePlant}`;
  const [cached, setCached] = useState<T | null>(null);
  const enabled = Boolean(user) && mode === 'OPERATIONAL' && input.enabled !== false;
  const query = useQuery({ queryKey: input.queryKey, queryFn: input.queryFn, enabled });

  useEffect(() => {
    if (!user || input.enabled === false) { setCached(null); return; }
    let cancelled = false;
    void readReadCache<T>(cacheKey, user.tenantId, user.id).then((row) => {
      if (!cancelled) setCached(row?.data ?? null);
    });
    return () => { cancelled = true; };
  }, [cacheKey, user?.id, user?.tenantId, input.enabled]);

  useEffect(() => {
    if (!user || query.data === undefined || input.enabled === false) return;
    const data = query.data;
    void writeReadCache({ key: cacheKey, tenantId: user.tenantId, userId: user.id, plantId: input.plantScoped ? plantId : null, data }).then(() => setCached(data));
  }, [query.data, cacheKey, user?.id, user?.tenantId, plantId, input.plantScoped, input.enabled]);

  return {
    data: query.data ?? cached ?? input.empty,
    isLoading: query.isLoading && cached === null,
    isCached: query.data === undefined && cached !== null
  };
}
