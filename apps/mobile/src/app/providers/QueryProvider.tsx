import type { PropsWithChildren } from 'react';
import { useEffect } from 'react';
import { QueryClientProvider, type QueryClient } from '@tanstack/react-query';
import { queryClient } from '../../services/query/queryClient';
import { subscribeQueryLifecycle } from '../../services/query/queryLifecycle';

export function QueryProvider({
  children,
  client = queryClient,
}: PropsWithChildren<{ client?: QueryClient }>) {
  useEffect(() => subscribeQueryLifecycle(), []);

  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}
