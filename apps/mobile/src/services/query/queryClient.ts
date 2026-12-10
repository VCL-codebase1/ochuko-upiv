import { QueryClient } from '@tanstack/react-query';
import { queryDefaults } from './queryDefaults';

export function createQueryClient() {
  return new QueryClient({ defaultOptions: queryDefaults });
}

export const queryClient = createQueryClient();
