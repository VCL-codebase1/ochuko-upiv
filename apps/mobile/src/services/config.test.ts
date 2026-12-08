import { apiBaseUrl } from './config';

it('accepts an HTTPS origin and a local HTTP origin in development', () => {
  expect(apiBaseUrl('https://api.example.invalid')).toBe(
    'https://api.example.invalid',
  );
  expect(apiBaseUrl('http://127.0.0.1:3000')).toBe('http://127.0.0.1:3000');
});

it.each([
  'invalid',
  'ftp://example.invalid',
  'https://user:password@example.invalid',
  'https://example.invalid/path',
  'https://example.invalid?q=token',
  'https://example.invalid/#token',
])('rejects unsafe or malformed base URL %s', (url) => {
  expect(apiBaseUrl(url)).toBeUndefined();
});
