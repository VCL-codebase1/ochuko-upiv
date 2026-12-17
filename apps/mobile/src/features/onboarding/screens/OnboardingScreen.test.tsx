import { fireEvent, render, screen } from '@testing-library/react-native';
import { AccessibilityInfo } from 'react-native';
import { OnboardingScreen } from './OnboardingScreen';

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

describe('OnboardingScreen', () => {
  it('renders the first onboarding page', () => {
    render(<OnboardingScreen onWelcome={jest.fn()} />);

    expect(screen.getByText('Know what you buy.')).toBeTruthy();

    expect(screen.getByLabelText('Page 1 of 3')).toBeTruthy();

    expect(screen.getByRole('button', { name: 'Next' })).toBeTruthy();
  });

  it('advances to the verification introduction', () => {
    const onWelcome = jest.fn();

    render(<OnboardingScreen onWelcome={onWelcome} />);

    fireEvent.press(screen.getByRole('button', { name: 'Next' }));

    expect(screen.getByText('Verify with confidence.')).toBeTruthy();

    expect(screen.getByLabelText('Page 2 of 3')).toBeTruthy();

    expect(onWelcome).not.toHaveBeenCalled();
  });

  it('continues to the welcome screen', () => {
    const onWelcome = jest.fn();

    render(<OnboardingScreen onWelcome={onWelcome} />);

    fireEvent.press(screen.getByRole('button', { name: 'Next' }));

    fireEvent.press(
      screen.getByRole('button', {
        name: 'Continue',
      }),
    );

    expect(onWelcome).toHaveBeenCalledTimes(1);
  });

  it.each([0, 1])('supports skipping from onboarding page %s', (page) => {
    const onWelcome = jest.fn();

    render(<OnboardingScreen onWelcome={onWelcome} />);

    if (page === 1) {
      fireEvent.press(
        screen.getByRole('button', {
          name: 'Next',
        }),
      );
    }

    fireEvent.press(screen.getByRole('button', { name: 'Skip' }));

    expect(onWelcome).toHaveBeenCalledTimes(1);
  });
});
beforeEach(() => {
  jest
    .spyOn(AccessibilityInfo, 'isReduceMotionEnabled')
    .mockReturnValue(new Promise<boolean>(() => undefined));
});

afterEach(() => {
  jest.restoreAllMocks();
});
