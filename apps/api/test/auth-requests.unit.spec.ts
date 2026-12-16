import {
  idempotencyKeySchema,
  loginRequestSchema,
  logoutRequestSchema,
  refreshRequestSchema,
} from '../src/modules/identity/auth-requests';

it('accepts only the proposed login shape', () => {
  expect(
    loginRequestSchema.safeParse({
      email: 'user@example.invalid',
      password: 'a-long-passphrase',
      mfaCode: '123456',
    }).success,
  ).toBe(true);
  expect(
    loginRequestSchema.safeParse({ email: 'bad', password: 'short' }).success,
  ).toBe(false);
  expect(
    loginRequestSchema.safeParse({
      email: 'user@example.invalid',
      password: 'a-long-passphrase',
      role: 'admin',
    }).success,
  ).toBe(false);
});

it('accepts only 256-bit base64url refresh tokens and optional logout scope', () => {
  const token = 'a'.repeat(43);
  expect(refreshRequestSchema.safeParse({ refreshToken: token }).success).toBe(
    true,
  );
  expect(
    refreshRequestSchema.safeParse({ refreshToken: 'short' }).success,
  ).toBe(false);
  expect(logoutRequestSchema.safeParse({}).success).toBe(true);
  expect(logoutRequestSchema.safeParse({ refreshToken: token }).success).toBe(
    true,
  );
  expect(logoutRequestSchema.safeParse({ refreshToken: 'short' }).success).toBe(
    false,
  );
});

it('enforces the documented idempotency key length', () => {
  expect(idempotencyKeySchema.safeParse('x'.repeat(16)).success).toBe(true);
  expect(idempotencyKeySchema.safeParse('x'.repeat(128)).success).toBe(true);
  expect(idempotencyKeySchema.safeParse('x'.repeat(15)).success).toBe(false);
  expect(idempotencyKeySchema.safeParse('x'.repeat(129)).success).toBe(false);
});
