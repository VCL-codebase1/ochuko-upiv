import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from '@testing-library/react-native';

import { AccessibilityInfo, Pressable, Text, View } from 'react-native';

import * as SplashScreen from 'expo-splash-screen';

import { SessionContext } from '../../services/session/session';

import { AnimatedSplash, SPLASH_DURATION } from './AnimatedSplash';

import { StartupController } from './StartupController';

jest.mock('expo-splash-screen', () => ({
  hideAsync: jest.fn(),
}));

jest.mock('./AnimatedSplash', () => ({
  SPLASH_DURATION: 4300,
  AnimatedSplash: jest.fn(),
}));

describe('StartupController', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    jest.clearAllMocks();

    jest
      .spyOn(AccessibilityInfo, 'isReduceMotionEnabled')
      .mockResolvedValue(false);

    jest.mocked(SplashScreen.hideAsync).mockResolvedValue(undefined);

    jest
      .mocked(AnimatedSplash)
      .mockImplementation(({ phase, onReady, onError }) => (
        <View>
          <Text>{phase}</Text>

          <Pressable testID="splash-ready" onPress={onReady} />

          <Pressable testID="splash-error" onPress={onError} />
        </View>
      ));
  });

  afterEach(() => {
    cleanup();
    jest.restoreAllMocks();
    jest.useRealTimers();
  });

  function application(session: 'loading' | 'anonymous' = 'anonymous') {
    return (
      <SessionContext.Provider value={session}>
        <StartupController>
          <Text>Application ready</Text>
        </StartupController>
      </SessionContext.Provider>
    );
  }

  async function imageReady() {
    await act(async () => {
      fireEvent.press(screen.getByTestId('splash-ready'));
    });
  }

  async function advanceTime(duration: number) {
    await act(async () => {
      jest.advanceTimersByTime(duration);
    });
  }

  it('initially displays the opening splash', () => {
    jest
      .mocked(AccessibilityInfo.isReduceMotionEnabled)
      .mockReturnValueOnce(new Promise<boolean>(() => undefined));

    render(application());

    expect(screen.getByText('opening')).toBeTruthy();

    expect(screen.queryByText('Application ready')).toBeNull();

    expect(SplashScreen.hideAsync).not.toHaveBeenCalled();
  });

  it('hides the native splash and completes the animation', async () => {
    render(application());

    await imageReady();

    expect(SplashScreen.hideAsync).toHaveBeenCalled();
    expect(screen.getByText('playing')).toBeTruthy();

    await imageReady();

    await advanceTime(SPLASH_DURATION - 1);

    expect(screen.queryByText('Application ready')).toBeNull();

    await advanceTime(1);

    expect(screen.getByText('Application ready')).toBeTruthy();
  });

  it('waits for session readiness after animation completion', async () => {
    const { rerender } = render(application('loading'));

    await imageReady();
    await imageReady();

    await advanceTime(SPLASH_DURATION);

    expect(screen.getByText('final')).toBeTruthy();

    expect(screen.queryByText('Application ready')).toBeNull();

    rerender(application('anonymous'));

    expect(screen.getByText('Application ready')).toBeTruthy();
  });

  it('skips animation when reduced motion is enabled', async () => {
    jest
      .mocked(AccessibilityInfo.isReduceMotionEnabled)
      .mockResolvedValue(true);

    render(application('loading'));

    await imageReady();

    expect(screen.getByText('final')).toBeTruthy();
    expect(screen.queryByText('playing')).toBeNull();
  });

  it('uses reduced motion when accessibility lookup fails', async () => {
    jest
      .mocked(AccessibilityInfo.isReduceMotionEnabled)
      .mockRejectedValue(new Error('Unavailable'));

    render(application('loading'));

    await imageReady();

    expect(screen.getByText('final')).toBeTruthy();
  });

  it('recovers when native splash dismissal fails', async () => {
    jest
      .mocked(SplashScreen.hideAsync)
      .mockRejectedValue(new Error('Native splash failure'));

    render(application());

    await imageReady();

    expect(screen.getByText('Application ready')).toBeTruthy();
  });

  it.each(['opening', 'playing'] as const)(
    'recovers from an image error during %s',
    async (phase) => {
      render(application());

      if (phase === 'playing') {
        await imageReady();
      }

      await act(async () => {
        fireEvent.press(screen.getByTestId('splash-error'));
      });

      expect(SplashScreen.hideAsync).toHaveBeenCalled();

      expect(screen.getByText('Application ready')).toBeTruthy();
    },
  );

  it('recovers when the splash exceeds the startup timeout', async () => {
    render(application());

    await advanceTime(9999);

    expect(screen.queryByText('Application ready')).toBeNull();

    await advanceTime(1);

    expect(SplashScreen.hideAsync).toHaveBeenCalled();

    expect(screen.getByText('Application ready')).toBeTruthy();
  });

  it('clears the startup timers when unmounted', async () => {
    const { unmount } = render(application());

    await imageReady();
    await imageReady();

    unmount();

    jest.mocked(SplashScreen.hideAsync).mockClear();

    await advanceTime(10000);

    expect(SplashScreen.hideAsync).not.toHaveBeenCalled();
  });
});
