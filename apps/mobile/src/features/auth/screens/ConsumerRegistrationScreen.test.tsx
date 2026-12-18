import { fireEvent, render, screen } from '@testing-library/react-native';

import { ConsumerRegistrationScreen } from './ConsumerRegistrationScreen';

jest.mock('expo-image', () => ({
  Image: () => null,
}));

jest.mock('@expo/vector-icons', () => ({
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

describe('ConsumerRegistrationScreen', () => {
  const validValues = {
    firstName: 'Emeka',
    lastName: 'Okafor',
    email: 'emeka@example.com',
    phone: '+234 800 000 0000',
    password: 'ExamplePassword123!',
    confirmPassword: 'ExamplePassword123!',
  };

  function setup() {
    const onSubmit = jest.fn();
    const onSignIn = jest.fn();

    render(
      <ConsumerRegistrationScreen onSubmit={onSubmit} onSignIn={onSignIn} />,
    );

    return { onSubmit, onSignIn };
  }

  function fillForm(overrides: Partial<typeof validValues> = {}) {
    const values = {
      ...validValues,
      ...overrides,
    };

    fireEvent.changeText(
      screen.getByTestId('registration-first-name'),
      values.firstName,
    );

    fireEvent.changeText(
      screen.getByTestId('registration-last-name'),
      values.lastName,
    );

    fireEvent.changeText(
      screen.getByTestId('registration-email'),
      values.email,
    );

    fireEvent.changeText(
      screen.getByTestId('registration-phone'),
      values.phone,
    );

    fireEvent.changeText(
      screen.getByTestId('registration-password'),
      values.password,
    );

    fireEvent.changeText(
      screen.getByTestId('registration-confirm-password'),
      values.confirmPassword,
    );
  }

  function acceptTerms() {
    fireEvent.press(screen.getByTestId('registration-accept-terms'));
  }

  function submitForm() {
    fireEvent.press(screen.getByTestId('registration-submit'));
  }

  it('renders the registration screen and all form fields', () => {
    setup();

    expect(screen.getByText('OCHUKO')).toBeTruthy();

    expect(screen.getByText('Create your account')).toBeTruthy();

    expect(screen.getByTestId('registration-first-name')).toBeTruthy();

    expect(screen.getByTestId('registration-last-name')).toBeTruthy();

    expect(screen.getByTestId('registration-email')).toBeTruthy();

    expect(screen.getByTestId('registration-phone')).toBeTruthy();

    expect(screen.getByTestId('registration-password')).toBeTruthy();

    expect(screen.getByTestId('registration-confirm-password')).toBeTruthy();

    expect(screen.getByTestId('registration-submit')).toBeTruthy();

    expect(screen.queryByText('Enter your first name.')).toBeNull();
  });

  it('protects password fields using secure text entry', () => {
    setup();

    expect(screen.getByTestId('registration-password')).toHaveProp(
      'secureTextEntry',
      true,
    );

    expect(screen.getByTestId('registration-confirm-password')).toHaveProp(
      'secureTextEntry',
      true,
    );
  });

  it('validates all required fields when the form is empty', () => {
    const { onSubmit } = setup();

    submitForm();

    const expectedErrors = [
      'Enter your first name.',
      'Enter your last name.',
      'Enter a valid email address.',
      'Enter a valid phone number.',
      'Enter a password.',
      'Confirm your password.',
      'You must accept the terms to continue.',
    ];

    expectedErrors.forEach((error) => {
      expect(screen.getByText(error)).toBeTruthy();
    });

    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('rejects an invalid email address', () => {
    const { onSubmit } = setup();

    fillForm({
      email: 'invalid-email',
    });

    acceptTerms();
    submitForm();

    expect(screen.getByText('Enter a valid email address.')).toBeTruthy();

    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('rejects an invalid phone number', () => {
    const { onSubmit } = setup();

    fillForm({
      phone: '123',
    });

    acceptTerms();
    submitForm();

    expect(screen.getByText('Enter a valid phone number.')).toBeTruthy();

    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('rejects mismatched passwords', () => {
    const { onSubmit } = setup();

    fillForm({
      confirmPassword: 'DifferentPassword123!',
    });

    acceptTerms();
    submitForm();

    expect(screen.getByText('Passwords do not match.')).toBeTruthy();

    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('rejects names containing only whitespace', () => {
    const { onSubmit } = setup();

    fillForm({
      firstName: '   ',
      lastName: '   ',
    });

    acceptTerms();
    submitForm();

    expect(screen.getByText('Enter your first name.')).toBeTruthy();

    expect(screen.getByText('Enter your last name.')).toBeTruthy();

    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('prevents submission when terms are not accepted', () => {
    const { onSubmit } = setup();

    fillForm();
    submitForm();

    expect(
      screen.getByText('You must accept the terms to continue.'),
    ).toBeTruthy();

    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('allows the user to accept and unaccept the terms', () => {
    setup();

    const checkbox = screen.getByTestId('registration-accept-terms');

    expect(checkbox).not.toBeChecked();

    fireEvent.press(checkbox);

    expect(checkbox).toBeChecked();

    fireEvent.press(checkbox);

    expect(checkbox).not.toBeChecked();
  });

  it('submits valid registration details with trimmed fields', () => {
    const { onSubmit, onSignIn } = setup();

    fillForm({
      firstName: ' Emeka ',
      lastName: ' Okafor ',
      email: ' emeka@example.com ',
      phone: ' +234 800 000 0000 ',
    });

    acceptTerms();
    submitForm();

    expect(onSubmit).toHaveBeenCalledTimes(1);

    expect(onSubmit).toHaveBeenCalledWith({
      firstName: 'Emeka',
      lastName: 'Okafor',
      email: 'emeka@example.com',
      phone: '+234 800 000 0000',
      password: 'ExamplePassword123!',
      acceptedTerms: true,
    });

    expect(onSignIn).not.toHaveBeenCalled();
  });

  it('clears validation errors when the user corrects the form', () => {
    const { onSubmit } = setup();

    submitForm();

    expect(screen.getByText('Enter your first name.')).toBeTruthy();

    fillForm();
    acceptTerms();

    expect(screen.queryByText('Enter your first name.')).toBeNull();

    expect(screen.queryByText('Enter a valid email address.')).toBeNull();

    expect(
      screen.queryByText('You must accept the terms to continue.'),
    ).toBeNull();

    expect(onSubmit).not.toHaveBeenCalled();

    submitForm();

    expect(onSubmit).toHaveBeenCalledTimes(1);
  });

  it('allows an existing user to sign in', () => {
    const { onSubmit, onSignIn } = setup();

    fireEvent.press(screen.getByText('Sign in'));

    expect(onSignIn).toHaveBeenCalledTimes(1);
    expect(onSubmit).not.toHaveBeenCalled();
  });
});
