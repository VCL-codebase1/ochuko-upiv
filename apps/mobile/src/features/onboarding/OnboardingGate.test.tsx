import { fireEvent, render, screen } from '@testing-library/react-native';

import { Text, Pressable, View } from 'react-native';

import { OnboardingGate } from './OnboardingGate';
import { OnboardingFlow } from './screens/OnboardingFlow';
import { onboardingStorage } from './services/onboardingStorage';

jest.mock('./services/onboardingStorage', () => ({
  onboardingStorage: {
    isCompleted: jest.fn(),
    complete: jest.fn(),
  },
}));

jest.mock('./screens/OnboardingFlow', () => ({
  OnboardingFlow: jest.fn(),
}));

describe('OnboardingGate', () => {
  beforeEach(() => {
    jest.clearAllMocks();

    jest.mocked(onboardingStorage.isCompleted).mockResolvedValue(false);

    jest.mocked(onboardingStorage.complete).mockResolvedValue(undefined);

    jest
      .mocked(OnboardingFlow)
      .mockImplementation(({ onStartVerifying, onExplore }) => (
        <View>
          <Text>Onboarding</Text>

          <Pressable onPress={onStartVerifying}>
            <Text>Start Verifying</Text>
          </Pressable>

          <Pressable onPress={onExplore}>
            <Text>Explore OCHUKO</Text>
          </Pressable>
        </View>
      ));
  });

  function renderGate() {
    return render(
      <OnboardingGate>
        <Text>Main application</Text>
      </OnboardingGate>,
    );
  }

  it('shows onboarding to first-time users', async () => {
    renderGate();

    expect(await screen.findByText('Onboarding')).toBeTruthy();

    expect(screen.queryByText('Main application')).toBeNull();
  });

  it('bypasses onboarding for returning users', async () => {
    jest.mocked(onboardingStorage.isCompleted).mockResolvedValue(true);

    renderGate();

    expect(await screen.findByText('Main application')).toBeTruthy();

    expect(screen.queryByText('Onboarding')).toBeNull();
  });

  it.each(['Start Verifying', 'Explore OCHUKO'])(
    'completes onboarding through %s',
    async (label) => {
      renderGate();

      fireEvent.press(await screen.findByText(label));

      expect(await screen.findByText('Main application')).toBeTruthy();

      expect(onboardingStorage.complete).toHaveBeenCalledTimes(1);
    },
  );

  it('recovers from a storage read failure', async () => {
    jest
      .mocked(onboardingStorage.isCompleted)
      .mockRejectedValue(new Error('Unavailable'));

    renderGate();

    expect(await screen.findByText('Onboarding')).toBeTruthy();
  });

  it('allows access when completion cannot be saved', async () => {
    jest
      .mocked(onboardingStorage.complete)
      .mockRejectedValue(new Error('Unavailable'));

    renderGate();

    fireEvent.press(await screen.findByText('Start Verifying'));

    expect(await screen.findByText('Main application')).toBeTruthy();
  });
});
