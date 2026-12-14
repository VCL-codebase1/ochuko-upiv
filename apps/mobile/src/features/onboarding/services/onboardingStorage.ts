import * as SecureStore from 'expo-secure-store';

export const ONBOARDING_KEY = 'ochuko.onboarding.v1';

export const onboardingStorage = {
  async isCompleted(): Promise<boolean> {
    const value = await SecureStore.getItemAsync(ONBOARDING_KEY);

    return value === 'completed';
  },

  async complete(): Promise<void> {
    await SecureStore.setItemAsync(ONBOARDING_KEY, 'completed');
  },

  async reset(): Promise<void> {
    await SecureStore.deleteItemAsync(ONBOARDING_KEY);
  },
};
