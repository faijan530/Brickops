import type { PropsWithChildren } from 'react';
import { QueryClientProvider } from '@tanstack/react-query';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { queryClient } from '@/core/query/query-client';
import { PlantReselectionGate } from '@/modules/auth/PlantReselectionGate';
import { PushNotificationsGate } from '@/modules/notifications/PushNotificationsGate';
import { FoundationGate } from './FoundationGate';
import { LocalizationGate } from './LocalizationGate';
import { SyncProvider } from './SyncProvider';

export function AppProviders({ children }: PropsWithChildren) {
  return (
    <SafeAreaProvider>
      <LocalizationGate>
        <QueryClientProvider client={queryClient}>
          <FoundationGate>
            <PlantReselectionGate />
            <PushNotificationsGate />
            <SyncProvider>{children}</SyncProvider>
          </FoundationGate>
        </QueryClientProvider>
      </LocalizationGate>
    </SafeAreaProvider>
  );
}
