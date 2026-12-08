import type { PropsWithChildren, ReactElement } from 'react';
import { render } from '@testing-library/react-native';
import type { RenderOptions } from '@testing-library/react-native';
import { AppProviders } from '../app/providers/AppProviders';
import { createQueryClient } from '../services/query/queryClient';

type ProviderOptions = Omit<RenderOptions, 'wrapper'> & {
  queryClient?: ReturnType<typeof createQueryClient>;
};

export function renderWithProviders(
  ui: ReactElement,
  { queryClient = createQueryClient(), ...renderOptions }: ProviderOptions = {},
) {
  function Wrapper({ children }: PropsWithChildren) {
    return <AppProviders queryClient={queryClient}>{children}</AppProviders>;
  }

  return {
    ...render(ui, { wrapper: Wrapper, ...renderOptions }),
    queryClient,
  };
}
