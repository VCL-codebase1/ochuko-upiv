import { fireEvent, render, screen } from '@testing-library/react-native';

import { AccountTypeScreen } from './AccountTypeScreen';

jest.mock('expo-image', () => ({
  Image: () => null,
}));

jest.mock('@expo/vector-icons', () => ({
  FontAwesome5: () => null,
  Ionicons: () => null,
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

describe('AccountTypeScreen', () => {
  function setup() {
    const onContinue = jest.fn();

    render(<AccountTypeScreen onContinue={onContinue} />);

    return { onContinue };
  }

  it('renders the heading and OCHUKO branding', () => {
    setup();

    expect(screen.getByText('OCHUKO')).toBeTruthy();

    expect(screen.getByText('What type of account do you need')).toBeTruthy();

    expect(
      screen.getByText(
        'Choose the option that best describes how you will use OCHUKO.',
      ),
    ).toBeTruthy();
  });

  it('displays all three account types', () => {
    setup();

    expect(screen.getByText('Consumer')).toBeTruthy();
    expect(screen.getByText('Business')).toBeTruthy();
    expect(screen.getByText('Professional')).toBeTruthy();

    expect(screen.getAllByRole('radio')).toHaveLength(3);
  });

  it('initially has no selected account type', () => {
    setup();

    expect(screen.getByTestId('account-type-consumer')).not.toBeChecked();

    expect(screen.getByTestId('account-type-business')).not.toBeChecked();

    expect(screen.getByTestId('account-type-professional')).not.toBeChecked();
  });

  it('disables continuation until an account type is selected', () => {
    const { onContinue } = setup();

    const continueButton = screen.getByTestId('account-type-continue');

    expect(screen.getByText('Choose an account type')).toBeTruthy();

    expect(continueButton).toBeDisabled();

    fireEvent.press(continueButton);

    expect(onContinue).not.toHaveBeenCalled();
  });

  it.each([
    { id: 'consumer', label: 'Consumer' },
    { id: 'business', label: 'Business' },
    { id: 'professional', label: 'Professional' },
  ])('allows the user to select $label and continue', ({ id, label }) => {
    const { onContinue } = setup();

    fireEvent.press(screen.getByTestId(`account-type-${id}`));

    expect(screen.getByTestId(`account-type-${id}`)).toBeChecked();

    expect(screen.getByText(`Create with ${label}`)).toBeTruthy();

    expect(screen.getByTestId('account-type-continue')).toBeEnabled();

    expect(onContinue).not.toHaveBeenCalled();

    fireEvent.press(screen.getByTestId('account-type-continue'));

    expect(onContinue).toHaveBeenCalledTimes(1);
    expect(onContinue).toHaveBeenCalledWith(id);
  });

  it('allows the user to change the selected account type', () => {
    const { onContinue } = setup();

    fireEvent.press(screen.getByTestId('account-type-consumer'));

    expect(screen.getByTestId('account-type-consumer')).toBeChecked();

    fireEvent.press(screen.getByTestId('account-type-business'));

    expect(screen.getByTestId('account-type-consumer')).not.toBeChecked();

    expect(screen.getByTestId('account-type-business')).toBeChecked();

    expect(screen.getByText('Create with Business')).toBeTruthy();

    fireEvent.press(screen.getByTestId('account-type-professional'));

    expect(screen.getByTestId('account-type-business')).not.toBeChecked();

    expect(screen.getByTestId('account-type-professional')).toBeChecked();

    fireEvent.press(screen.getByTestId('account-type-continue'));

    expect(onContinue).toHaveBeenCalledTimes(1);
    expect(onContinue).toHaveBeenCalledWith('professional');
  });

  it('does not proceed when an account type is only selected', () => {
    const { onContinue } = setup();

    fireEvent.press(screen.getByTestId('account-type-consumer'));

    fireEvent.press(screen.getByTestId('account-type-business'));

    fireEvent.press(screen.getByTestId('account-type-professional'));

    expect(onContinue).not.toHaveBeenCalled();
  });
});
