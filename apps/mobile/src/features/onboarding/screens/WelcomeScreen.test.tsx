import { fireEvent, render, screen } from '@testing-library/react-native';

import { WelcomeScreen } from './WelcomeScreen';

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

describe('WelcomeScreen', () => {
  it('renders the welcome message and brand', () => {
    render(
      <WelcomeScreen onStartVerifying={jest.fn()} onExplore={jest.fn()} />,
    );

    expect(screen.getByText('Welcome')).toBeTruthy();
    expect(screen.getByText('OCHUKO')).toBeTruthy();
  });

  it('allows the user to start verifying', () => {
    const onStartVerifying = jest.fn();
    const onExplore = jest.fn();

    render(
      <WelcomeScreen
        onStartVerifying={onStartVerifying}
        onExplore={onExplore}
      />,
    );

    fireEvent.press(
      screen.getByRole('button', {
        name: 'Start Verifying',
      }),
    );

    expect(onStartVerifying).toHaveBeenCalledTimes(1);
    expect(onExplore).not.toHaveBeenCalled();
  });

  it('allows the user to explore the application', () => {
    const onStartVerifying = jest.fn();
    const onExplore = jest.fn();

    render(
      <WelcomeScreen
        onStartVerifying={onStartVerifying}
        onExplore={onExplore}
      />,
    );

    fireEvent.press(
      screen.getByRole('button', {
        name: 'Explore OCHUKO',
      }),
    );

    expect(onExplore).toHaveBeenCalledTimes(1);
    expect(onStartVerifying).not.toHaveBeenCalled();
  });
});
