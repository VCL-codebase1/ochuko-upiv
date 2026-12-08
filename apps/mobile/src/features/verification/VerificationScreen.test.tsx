import { fireEvent, render, screen } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { VerificationScreen } from './screens/VerificationScreen';
import { checkCode } from './api/verification.api';
import { apiBaseUrl } from '../../config/api';

jest.mock('./api/verification.api');
jest.mock('../../config/api');
const check = jest.mocked(checkCode);

function mount() {
  render(
    <SafeAreaProvider
      initialMetrics={{
        frame: { x: 0, y: 0, width: 360, height: 640 },
        insets: { top: 0, right: 0, bottom: 0, left: 0 },
      }}
    >
      <VerificationScreen />
    </SafeAreaProvider>,
  );
}

beforeEach(() =>
  jest.mocked(apiBaseUrl).mockReturnValue('https://api.example.invalid'),
);

it('starts without a session and validates an empty form locally', () => {
  mount();
  expect(screen.getByText('Check a product code')).toBeTruthy();
  fireEvent.press(screen.getByTestId('verify-code'));
  expect(screen.getByText('Enter a valid product code')).toBeTruthy();
  expect(check).not.toHaveBeenCalled();
});

it.each([
  ['unavailable', 'Verification temporarily unavailable'],
  ['network', 'Could not connect'],
  ['limited', 'Too many checks'],
] as const)(
  'renders %s and passes the normalized code to the client',
  async (kind, title) => {
    check.mockResolvedValue({ kind });
    mount();
    fireEvent.changeText(screen.getByTestId('product-code'), ' sample-code ');
    fireEvent.press(screen.getByTestId('verify-code'));
    expect(await screen.findByText(title)).toBeTruthy();
    expect(check).toHaveBeenCalledWith(
      'https://api.example.invalid',
      'sample-code',
      expect.anything(),
    );
  },
);
