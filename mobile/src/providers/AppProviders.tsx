import type { PropsWithChildren } from 'react';
import { QueryClientProvider } from '@tanstack/react-query';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { queryClient } from '@/core/query/query-client';
import { FoundationGate } from './FoundationGate';

export function AppProviders({ children }: PropsWithChildren) {
  return (
    <SafeAreaProvider>
      <QueryClientProvider client={queryClient}>
        <FoundationGate>{children}</FoundationGate>
      </QueryClientProvider>
    </SafeAreaProvider>
  );
}
