import * as SecureStore from 'expo-secure-store';
import {
  createContext,
  useEffect,
  useState,
  type PropsWithChildren,
} from 'react';

const refreshKey = 'ochuko.refresh';
const options = {
  keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
};

export const sessionStorage = {
  read: () => SecureStore.getItemAsync(refreshKey, options),
  write: (token: string) =>
    SecureStore.setItemAsync(refreshKey, token, options),
  clear: () => SecureStore.deleteItemAsync(refreshKey, options),
};

type SessionState =
  'loading' | 'anonymous' | 'needs-refresh' | 'storage-unavailable';

export const SessionContext = createContext<SessionState>('loading');

export function SessionProvider({ children }: PropsWithChildren) {
  const [state, setState] = useState<SessionState>('loading');
  useEffect(() => {
    let mounted = true;
    sessionStorage.read().then(
      (token) => {
        if (mounted) setState(token ? 'needs-refresh' : 'anonymous');
      },
      () => {
        if (mounted) setState('storage-unavailable');
      },
    );
    return () => {
      mounted = false;
    };
  }, []);
  return (
    <SessionContext.Provider value={state}>{children}</SessionContext.Provider>
  );
}
