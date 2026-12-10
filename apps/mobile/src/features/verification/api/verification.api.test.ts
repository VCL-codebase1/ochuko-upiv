import { checkCode } from './verification.api';

const baseUrl = 'https://api.example.invalid';
const signal = new AbortController().signal;
const completed = {
  status: 'inactive',
  statusLabel: 'Inactive product code',
  message: 'Contact the supplier.',
  checkedAt: '2026-12-08T00:00:00Z',
  policyVersion: 'fixture',
  limitations: ['Fixture only.'],
};

afterEach(() => jest.restoreAllMocks());

it('encodes an anonymous code lookup and parses a completed negative outcome', async () => {
  const fetch = jest
    .spyOn(globalThis, 'fetch')
    .mockResolvedValue(
      new Response(JSON.stringify(completed), { status: 200 }),
    );
  await expect(checkCode(baseUrl, 'code/a', signal)).resolves.toEqual({
    kind: 'result',
    data: completed,
  });
  const request = fetch.mock.calls[0]?.[0];
  expect(request).toBeInstanceOf(Request);
  if (!(request instanceof Request)) throw new Error('Expected a Request');
  expect(request.url).toBe(baseUrl + '/v1/public/verify/code%2Fa');
  expect(request.headers.has('Authorization')).toBe(false);
  // React Native's fetch polyfill adds an undeclared _ query for no-store.
  // The API's Cache-Control header controls caching without mutating the URL.
  expect(request.cache).toBe('default');
});

it.each([
  [503, { code: 'verification_unavailable' }],
  [200, { ...completed, status: 'unexpected_outcome' }],
  [200, { ...completed, status: 'verified', checkedAt: undefined }],
])(
  'maps HTTP %s with incomplete evidence to unavailable',
  async (status, body) => {
    jest
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(new Response(JSON.stringify(body), { status }));
    await expect(checkCode(baseUrl, 'fixture', signal)).resolves.toEqual({
      kind: 'unavailable',
    });
  },
);
