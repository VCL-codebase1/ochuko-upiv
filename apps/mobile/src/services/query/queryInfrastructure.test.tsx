import { AppState } from 'react-native';
import * as Network from 'expo-network';
import {
  focusManager,
  onlineManager,
  useQueryClient,
  type QueryClient,
} from '@tanstack/react-query';
import { act, render, screen } from '@testing-library/react-native';
import { Text } from 'react-native';
import { createQueryClient, queryClient } from './queryClient';
import { queryDefaults } from './queryDefaults';
import { subscribeQueryLifecycle } from './queryLifecycle';
import { AppProviders } from '../../app/providers/AppProviders';
import { renderWithProviders } from '../../testing/renderWithProviders';

jest.mock('expo-network', () => ({
  NetworkStateType: { NONE: 'NONE', UNKNOWN: 'UNKNOWN' },
  addNetworkStateListener: jest.fn(),
  getNetworkStateAsync: jest.fn(),
}));

jest.mock('expo-secure-store', () => ({
  WHEN_UNLOCKED_THIS_DEVICE_ONLY: 'WHEN_UNLOCKED_THIS_DEVICE_ONLY',
  getItemAsync: jest.fn().mockResolvedValue(null),
  setItemAsync: jest.fn().mockResolvedValue(undefined),
  deleteItemAsync: jest.fn().mockResolvedValue(undefined),
}));

jest.mock('react-native-safe-area-context', () => ({
  SafeAreaProvider: ({ children }: { children: import('react').ReactNode }) =>
    children,
}));

let appStateChange: ((state: 'active' | 'background') => void) | undefined;
let networkChange: ((state: Network.NetworkState) => void) | undefined;
const removeAppStateListener = jest.fn();
const removeNetworkListener = jest.fn();

beforeEach(() => {
  jest.clearAllMocks();
  appStateChange = undefined;
  networkChange = undefined;
  jest
    .spyOn(AppState, 'addEventListener')
    .mockImplementation((_event, listener) => {
      appStateChange = listener;
      return { remove: removeAppStateListener };
    });
  jest
    .mocked(Network.addNetworkStateListener)
    .mockImplementation((listener) => {
      networkChange = listener;
      return { remove: removeNetworkListener };
    });
  jest.mocked(Network.getNetworkStateAsync).mockResolvedValue({
    isConnected: true,
  });
  focusManager.setFocused(undefined);
  onlineManager.setOnline(true);
});

afterEach(() => {
  jest.restoreAllMocks();
});

it('creates a configured QueryClient and keeps the application instance stable', () => {
  const first = createQueryClient();
  const second = createQueryClient();

  expect(first).not.toBe(second);
  expect(first.getDefaultOptions()).toEqual(queryDefaults);
  expect(first.getDefaultOptions().queries).toMatchObject({
    staleTime: 0,
    gcTime: 300_000,
    retry: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
  expect(first.getDefaultOptions().mutations).toMatchObject({
    retry: false,
    gcTime: 0,
    networkMode: 'always',
  });

  first.clear();
  second.clear();
});

it('provides the same isolated QueryClient to consumers across re-renders', async () => {
  const seenClients: QueryClient[] = [];
  function Probe() {
    seenClients.push(useQueryClient());
    return <Text>Query client is available</Text>;
  }

  const { rerender, queryClient: testClient } = renderWithProviders(<Probe />);
  await act(async () => {
    await Promise.resolve();
  });
  expect(screen.getByText('Query client is available')).toBeTruthy();
  rerender(<Probe />);

  expect(seenClients[0]).toBe(testClient);
  expect(seenClients[1]).toBe(testClient);
  testClient.clear();
});

it('keeps the application QueryClient stable across provider re-renders', async () => {
  const seenClients: QueryClient[] = [];
  function Probe() {
    seenClients.push(useQueryClient());
    return <Text>Application query client is available</Text>;
  }

  const tree = (
    <AppProviders>
      <Probe />
    </AppProviders>
  );
  const view = render(tree);
  await act(async () => {
    await Promise.resolve();
  });
  view.rerender(
    <AppProviders>
      <Probe />
    </AppProviders>,
  );

  expect(seenClients[0]).toBe(queryClient);
  expect(seenClients[1]).toBe(queryClient);
});

it('isolates cached data between QueryClient instances', () => {
  const first = createQueryClient();
  const second = createQueryClient();
  const key = ['consumer', 'account-a', 'history'] as const;
  first.setQueryData(key, ['private-to-account-a']);

  expect(first.getQueryData(key)).toEqual(['private-to-account-a']);
  expect(second.getQueryData(key)).toBeUndefined();

  first.clear();
  second.clear();
});

it('executes mutations immediately offline without replay on reconnection', async () => {
  const client = createQueryClient();
  const mutationFn = jest.fn().mockResolvedValue('submitted');
  const mutation = client.getMutationCache().build(client, {
    mutationFn,
    retry: false,
    networkMode: 'always',
  });

  onlineManager.setOnline(false);
  const pending = mutation.execute(undefined);
  await Promise.resolve();
  const callsWhileOffline = mutationFn.mock.calls.length;
  onlineManager.setOnline(true);
  await pending;

  expect(callsWhileOffline).toBe(1);
  expect(mutationFn).toHaveBeenCalledTimes(1);
  client.clear();
});

it('tracks app foreground state and removes native listeners once', () => {
  const setFocused = jest.spyOn(focusManager, 'setFocused');
  const firstCleanup = subscribeQueryLifecycle();
  const secondCleanup = subscribeQueryLifecycle();

  expect(AppState.addEventListener).toHaveBeenCalledTimes(1);
  expect(Network.addNetworkStateListener).toHaveBeenCalledTimes(1);
  appStateChange?.('background');
  appStateChange?.('active');
  expect(setFocused).toHaveBeenCalledWith(false);
  expect(setFocused).toHaveBeenCalledWith(true);

  firstCleanup();
  expect(removeAppStateListener).not.toHaveBeenCalled();
  secondCleanup();
  expect(removeAppStateListener).toHaveBeenCalledTimes(1);
  expect(removeNetworkListener).toHaveBeenCalledTimes(1);
  firstCleanup();
  expect(removeAppStateListener).toHaveBeenCalledTimes(1);
});

it('maps connectivity changes and treats unknown connectivity as online', () => {
  const setOnline = jest.spyOn(onlineManager, 'setOnline');
  const cleanup = subscribeQueryLifecycle();

  networkChange?.({ isConnected: false });
  networkChange?.({ isConnected: true, isInternetReachable: false });
  networkChange?.({
    type: Network.NetworkStateType.UNKNOWN,
    isConnected: false,
  });

  expect(setOnline).toHaveBeenCalledWith(false);
  expect(setOnline).toHaveBeenCalledWith(true);
  expect(setOnline).toHaveBeenLastCalledWith(true);
  cleanup();
});

it('uses the initial connectivity result unless a newer event arrived', async () => {
  jest.mocked(Network.getNetworkStateAsync).mockResolvedValue({
    isConnected: false,
  });
  const setOnline = jest.spyOn(onlineManager, 'setOnline');
  const cleanup = subscribeQueryLifecycle();

  await Promise.resolve();
  expect(setOnline).toHaveBeenCalledWith(false);

  cleanup();
});

it('lets a newer connectivity event win over a delayed initial probe', async () => {
  let resolveInitial: ((state: Network.NetworkState) => void) | undefined;
  jest.mocked(Network.getNetworkStateAsync).mockReturnValue(
    new Promise((resolve) => {
      resolveInitial = resolve;
    }),
  );
  const setOnline = jest.spyOn(onlineManager, 'setOnline');
  const cleanup = subscribeQueryLifecycle();

  networkChange?.({ isConnected: true });
  resolveInitial?.({ isConnected: false });
  await Promise.resolve();

  expect(setOnline).toHaveBeenCalledTimes(1);
  expect(setOnline).toHaveBeenCalledWith(true);
  cleanup();
});
