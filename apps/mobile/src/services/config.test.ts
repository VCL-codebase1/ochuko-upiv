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

it('limits the explicit release HTTP test setting to loopback and emulator hosts', () => {
  const originalDev = __DEV__;
  const originalFlag = process.env.EXPO_PUBLIC_LOCAL_HTTP;
  try {
    Object.defineProperty(globalThis, '__DEV__', {
      configurable: true,
      value: false,
    });
    process.env.EXPO_PUBLIC_LOCAL_HTTP = '1';
    expect(apiBaseUrl('http://10.0.2.2:3000')).toBe('http://10.0.2.2:3000');
    expect(apiBaseUrl('http://public.example.invalid')).toBeUndefined();
    delete process.env.EXPO_PUBLIC_LOCAL_HTTP;
    expect(apiBaseUrl('http://10.0.2.2:3000')).toBeUndefined();
  } finally {
    Object.defineProperty(globalThis, '__DEV__', {
      configurable: true,
      value: originalDev,
    });
    if (originalFlag === undefined) delete process.env.EXPO_PUBLIC_LOCAL_HTTP;
    else process.env.EXPO_PUBLIC_LOCAL_HTTP = originalFlag;
  }
});
