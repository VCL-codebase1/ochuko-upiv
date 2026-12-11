import { AppState, type AppStateStatus } from 'react-native';
import * as Network from 'expo-network';
import { focusManager, onlineManager } from '@tanstack/react-query';

let activeSubscriptions = 0;
let detachLifecycle: (() => void) | undefined;

function isOnline(state: Network.NetworkState): boolean {
  if (state.type === Network.NetworkStateType.NONE) return false;
  // Unknown means "try the request"; connectivity never guarantees API reachability.
  if (
    state.type === Network.NetworkStateType.UNKNOWN ||
    state.isConnected === undefined
  ) {
    return true;
  }
  return state.isConnected !== false;
}

function focusFromAppState(state: AppStateStatus | null): boolean | undefined {
  return state === null ? undefined : state === 'active';
}

function attachLifecycle(): () => void {
  let active = true;
  let receivedNetworkEvent = false;
  const appStateSubscription = AppState.addEventListener('change', (state) => {
    focusManager.setFocused(focusFromAppState(state));
  });
  focusManager.setFocused(
    focusFromAppState(AppState.currentState as AppStateStatus | null),
  );

  const networkSubscription = Network.addNetworkStateListener((state) => {
    receivedNetworkEvent = true;
    if (active) onlineManager.setOnline(isOnline(state));
  });
  void Network.getNetworkStateAsync().then(
    (state) => {
      if (active && !receivedNetworkEvent)
        onlineManager.setOnline(isOnline(state));
    },
    () => {
      // An unavailable connectivity probe must not leave queries paused forever.
      if (active && !receivedNetworkEvent) onlineManager.setOnline(true);
    },
  );

  return () => {
    active = false;
    appStateSubscription.remove();
    networkSubscription.remove();
    focusManager.setFocused(undefined);
    onlineManager.setOnline(true);
  };
}

/** Share one native listener pair across any mounted QueryProvider instances. */
export function subscribeQueryLifecycle(): () => void {
  if (activeSubscriptions === 0) detachLifecycle = attachLifecycle();
  activeSubscriptions += 1;

  let subscribed = true;
  return () => {
    if (!subscribed) return;
    subscribed = false;
    activeSubscriptions -= 1;
    if (activeSubscriptions === 0) {
      detachLifecycle?.();
      detachLifecycle = undefined;
    }
  };
}
