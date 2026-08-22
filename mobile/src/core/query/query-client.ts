import { QueryClient } from '@tanstack/react-query';
import { ApiRequestError } from '@/core/api/client';

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      gcTime: 10 * 60_000,
      retry: (failureCount, error) => {
        if (failureCount >= 2) return false;
        return error instanceof ApiRequestError ? error.detail.retryable : true;
      },
      refetchOnWindowFocus: false
    },
    mutations: {
      retry: false
    }
  }
});
