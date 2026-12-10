import type { PropsWithChildren } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import type { QueryClient } from '@tanstack/react-query';
import { QueryProvider } from './QueryProvider';
import { SessionProvider } from '../../services/session/session';

export function AppProviders({
  children,
  queryClient,
}: PropsWithChildren<{ queryClient?: QueryClient }>) {
  return (
    <SafeAreaProvider>
      <SessionProvider>
        <QueryProvider client={queryClient}>{children}</QueryProvider>
      </SessionProvider>
    </SafeAreaProvider>
  );
}
