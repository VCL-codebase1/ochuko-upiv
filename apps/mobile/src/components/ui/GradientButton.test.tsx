import { fireEvent, render, screen } from '@testing-library/react-native';

import { GradientButton } from './GradientButton';

describe('GradientButton', () => {
  it('renders its label and triggers the press handler', () => {
    const onPress = jest.fn();

    render(<GradientButton label="Continue" onPress={onPress} />);

    fireEvent.press(
      screen.getByRole('button', {
        name: 'Continue',
      }),
    );

    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('supports the outlined button variant', () => {
    render(
      <GradientButton
        label="Start Verifying"
        variant="outline"
        onPress={jest.fn()}
      />,
    );

    expect(
      screen.getByRole('button', {
        name: 'Start Verifying',
      }),
    ).toBeTruthy();
  });

  it('prevents interaction when disabled', () => {
    const onPress = jest.fn();

    render(<GradientButton label="Continue" disabled onPress={onPress} />);

    const button = screen.getByRole('button', {
      name: 'Continue',
    });

    expect(button).toBeDisabled();

    fireEvent.press(button);

    expect(onPress).not.toHaveBeenCalled();
  });
});
