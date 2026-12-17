import { fireEvent, render, screen } from '@testing-library/react-native';
import { AccessibilityInfo, Dimensions } from 'react-native';
import { OnboardingFlow } from './OnboardingFlow';

jest.mock('expo-image', () => ({
  Image: () => null,
}));

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({
    top: 24,
    bottom: 16,
    left: 0,
    right: 0,
  }),
}));

describe('OnboardingFlow', () => {
  it('completes the introduction and starts verification', () => {
    const onStartVerifying = jest.fn();

    render(
      <OnboardingFlow
        onStartVerifying={onStartVerifying}
        onExplore={jest.fn()}
      />,
    );

    fireEvent.press(screen.getByRole('button', { name: 'Next' }));

    fireEvent.press(screen.getByRole('button', { name: 'Continue' }));

    expect(screen.getByText('Welcome')).toBeTruthy();

    fireEvent.press(
      screen.getByRole('button', {
        name: 'Start Verifying',
      }),
    );

    expect(onStartVerifying).toHaveBeenCalledTimes(1);
  });

  it('supports skipping the introduction and exploring', () => {
    const onExplore = jest.fn();

    render(
      <OnboardingFlow onStartVerifying={jest.fn()} onExplore={onExplore} />,
    );

    fireEvent.press(screen.getByRole('button', { name: 'Skip' }));

    expect(screen.getByText('Welcome')).toBeTruthy();

    fireEvent.press(
      screen.getByRole('button', {
        name: 'Explore OCHUKO',
      }),
    );

    expect(onExplore).toHaveBeenCalledTimes(1);
  });

  it('supports swiping forward and backward', () => {
    render(
      <OnboardingFlow onStartVerifying={jest.fn()} onExplore={jest.fn()} />,
    );

    const width = Dimensions.get('window').width;
    const pager = screen.getByTestId('onboarding-pager');

    function swipeTo(index: number) {
      fireEvent(pager, 'scrollBeginDrag');

      fireEvent(pager, 'momentumScrollEnd', {
        nativeEvent: {
          contentOffset: {
            x: index * width,
            y: 0,
          },
        },
      });
    }

    swipeTo(1);

    expect(screen.getByText('Verify with confidence.')).toBeTruthy();

    swipeTo(2);

    expect(screen.getByText('Welcome')).toBeTruthy();

    swipeTo(1);

    expect(screen.getByText('Verify with confidence.')).toBeTruthy();

    swipeTo(0);

    expect(screen.getByText('Know what you buy.')).toBeTruthy();
  });

  it('keeps pagination synchronized with swiping', () => {
    render(
      <OnboardingFlow onStartVerifying={jest.fn()} onExplore={jest.fn()} />,
    );

    const width = Dimensions.get('window').width;

    fireEvent(screen.getByTestId('onboarding-pager'), 'momentumScrollEnd', {
      nativeEvent: {
        contentOffset: {
          x: width,
          y: 0,
        },
      },
    });

    expect(screen.getByLabelText('Page 2 of 3')).toBeTruthy();
  });

  it('does not complete onboarding when the user skips', () => {
    const onStartVerifying = jest.fn();
    const onExplore = jest.fn();

    render(
      <OnboardingFlow
        onStartVerifying={onStartVerifying}
        onExplore={onExplore}
      />,
    );

    fireEvent.press(
      screen.getByRole('button', {
        name: 'Skip',
      }),
    );

    expect(screen.getByText('Welcome')).toBeTruthy();

    expect(onStartVerifying).not.toHaveBeenCalled();
    expect(onExplore).not.toHaveBeenCalled();
  });

  beforeEach(() => {
    jest
      .spyOn(AccessibilityInfo, 'isReduceMotionEnabled')
      .mockReturnValue(new Promise<boolean>(() => undefined));
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });
});
