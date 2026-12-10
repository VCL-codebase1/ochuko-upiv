import { useContext } from 'react';
import { Text } from 'react-native';
import { render, screen } from '@testing-library/react-native';
import * as SecureStore from 'expo-secure-store';
import { SessionContext, SessionProvider, sessionStorage } from './session';

jest.mock('expo-secure-store', () => ({
  getItemAsync: jest.fn(),
  setItemAsync: jest.fn(),
  deleteItemAsync: jest.fn(),
  WHEN_UNLOCKED_THIS_DEVICE_ONLY: 'device-only',
}));

function Consumer() {
  return <Text>{useContext(SessionContext)}</Text>;
}

it.each([
  [null, 'anonymous'],
  ['fixture-token', 'needs-refresh'],
] as const)(
  'resolves stored refresh state without granting an authenticated session',
  async (token, state) => {
    jest.mocked(SecureStore.getItemAsync).mockResolvedValueOnce(token);
    render(
      <SessionProvider>
        <Consumer />
      </SessionProvider>,
    );
    expect(await screen.findByText(state)).toBeTruthy();
  },
);

it('handles secure storage failure', async () => {
  jest
    .mocked(SecureStore.getItemAsync)
    .mockRejectedValueOnce(new Error('locked'));
  render(
    <SessionProvider>
      <Consumer />
    </SessionProvider>,
  );
  expect(await screen.findByText('storage-unavailable')).toBeTruthy();
});

it('stores and clears the refresh token using device-only secure storage', async () => {
  await sessionStorage.write('fixture');
  await sessionStorage.clear();
  expect(SecureStore.setItemAsync).toHaveBeenCalledWith(
    'ochuko.refresh',
    'fixture',
    { keychainAccessible: 'device-only' },
  );
  expect(SecureStore.deleteItemAsync).toHaveBeenCalledWith('ochuko.refresh', {
    keychainAccessible: 'device-only',
  });
});
