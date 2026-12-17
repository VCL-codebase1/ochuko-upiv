import { fireEvent, render, screen } from '@testing-library/react-native';

import { AccountEntryScreen } from './AccountEntryScreen';

jest.mock('expo-image', () => ({
  Image: () => null,
}));

jest.mock('react-native-safe-area-context', () => ({
  SafeAreaView: jest.requireActual('react-native').View,

  useSafeAreaInsets: () => ({
    top: 24,
    bottom: 16,
    left: 0,
    right: 0,
  }),
}));

describe('AccountEntryScreen', () => {
  function setup() {
    const onCreateAccount = jest.fn();
    const onSignIn = jest.fn();
    const onContinueAsGuest = jest.fn();

    render(
      <AccountEntryScreen
        onCreateAccount={onCreateAccount}
        onSignIn={onSignIn}
        onContinueAsGuest={onContinueAsGuest}
      />,
    );

    return {
      onCreateAccount,
      onSignIn,
      onContinueAsGuest,
    };
  }

  it('renders the account entry screen and branding', () => {
    setup();

    expect(screen.getByText('OCHUKO')).toBeTruthy();

    expect(
      screen.getByText('Join the OCHUKO network.'),
    ).toBeTruthy();

    expect(
      screen.getByText(
        'Create an account to access product verification, registration, traceability and compliance services.',
      ),
    ).toBeTruthy();
  });

  it('displays all account entry actions', () => {
    setup();

    expect(
      screen.getByTestId('account-entry-create'),
    ).toBeTruthy();

    expect(
      screen.getByTestId('account-entry-sign-in'),
    ).toBeTruthy();

    expect(
      screen.getByTestId('account-entry-guest'),
    ).toBeTruthy();
  });

  it('allows the user to create an account', () => {
    const {
      onCreateAccount,
      onSignIn,
      onContinueAsGuest,
    } = setup();

    fireEvent.press(
      screen.getByTestId('account-entry-create'),
    );

    expect(onCreateAccount).toHaveBeenCalledTimes(1);
    expect(onSignIn).not.toHaveBeenCalled();
    expect(onContinueAsGuest).not.toHaveBeenCalled();
  });

  it('allows the user to sign in', () => {
    const {
      onCreateAccount,
      onSignIn,
      onContinueAsGuest,
    } = setup();

    fireEvent.press(
      screen.getByTestId('account-entry-sign-in'),
    );

    expect(onSignIn).toHaveBeenCalledTimes(1);
    expect(onCreateAccount).not.toHaveBeenCalled();
    expect(onContinueAsGuest).not.toHaveBeenCalled();
  });

  it('allows the user to continue without an account', () => {
    const {
      onCreateAccount,
      onSignIn,
      onContinueAsGuest,
    } = setup();

    fireEvent.press(
      screen.getByTestId('account-entry-guest'),
    );

    expect(onContinueAsGuest).toHaveBeenCalledTimes(1);
    expect(onCreateAccount).not.toHaveBeenCalled();
    expect(onSignIn).not.toHaveBeenCalled();
  });

  it('does not trigger navigation automatically', () => {
    const {
      onCreateAccount,
      onSignIn,
      onContinueAsGuest,
    } = setup();

    expect(onCreateAccount).not.toHaveBeenCalled();
    expect(onSignIn).not.toHaveBeenCalled();
    expect(onContinueAsGuest).not.toHaveBeenCalled();
  });
});