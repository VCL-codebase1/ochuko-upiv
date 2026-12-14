import * as SecureStore from 'expo-secure-store';

import { ONBOARDING_KEY, onboardingStorage } from './onboardingStorage';

jest.mock('expo-secure-store', () => ({
  getItemAsync: jest.fn(),
  setItemAsync: jest.fn(),
  deleteItemAsync: jest.fn(),
}));

describe('onboardingStorage', () => {
  it.each([null, '', 'unknown'])(
    'requires onboarding for stored value %s',
    async (value) => {
      jest.mocked(SecureStore.getItemAsync).mockResolvedValueOnce(value);

      await expect(onboardingStorage.isCompleted()).resolves.toBe(false);
    },
  );

  it('recognizes completed onboarding', async () => {
    jest.mocked(SecureStore.getItemAsync).mockResolvedValueOnce('completed');

    await expect(onboardingStorage.isCompleted()).resolves.toBe(true);
  });

  it('persists onboarding completion', async () => {
    await onboardingStorage.complete();

    expect(SecureStore.setItemAsync).toHaveBeenCalledWith(
      ONBOARDING_KEY,
      'completed',
    );
  });

  it('resets onboarding completion', async () => {
    await onboardingStorage.reset();

    expect(SecureStore.deleteItemAsync).toHaveBeenCalledWith(ONBOARDING_KEY);
  });

  it('propagates storage read failures', async () => {
    jest
      .mocked(SecureStore.getItemAsync)
      .mockRejectedValueOnce(new Error('Unavailable'));

    await expect(onboardingStorage.isCompleted()).rejects.toThrow(
      'Unavailable',
    );
  });

  it('propagates storage write failures', async () => {
    jest
      .mocked(SecureStore.setItemAsync)
      .mockRejectedValueOnce(new Error('Unavailable'));

    await expect(onboardingStorage.complete()).rejects.toThrow('Unavailable');
  });
});
