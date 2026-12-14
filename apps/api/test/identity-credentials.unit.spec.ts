import { generateKeyPairSync } from 'node:crypto';
import { decodeJwt } from 'jose';
import {
  createRefreshToken,
  digestRefreshToken,
  hashPassword,
  issueAccessToken,
  verifyAccessToken,
  verifyPassword,
} from '../src/modules/identity/credentials';

const { privateKey, publicKey } = generateKeyPairSync('ed25519');
const principalId = '123e4567-e89b-42d3-a456-426614174000';
const sessionId = '123e4567-e89b-42d3-a456-426614174001';

it('hashes passwords with Argon2id and rejects wrong or malformed hashes', async () => {
  const encoded = await hashPassword('a correct long password');
  expect(encoded).toMatch(/^\$argon2id\$v=19\$m=65536,t=3,p=1\$/);
  expect(await verifyPassword(encoded, 'a correct long password')).toBe(true);
  expect(await verifyPassword(encoded, 'wrong password')).toBe(false);
  expect(await verifyPassword('bad hash', 'a correct long password')).toBe(
    false,
  );
  await expect(hashPassword('short')).rejects.toThrow();
});

it('signs short-lived audience-bound access tokens with no roles or tenant claims', async () => {
  const token = await issueAccessToken(
    { principalId, sessionId },
    privateKey,
    'https://identity.ochuko.example',
    'ochuko-api',
  );
  const claims = await verifyAccessToken(
    token,
    publicKey,
    'https://identity.ochuko.example',
    'ochuko-api',
  );
  expect(claims).toMatchObject({ principalId, sessionId });
  expect(decodeJwt(token)).not.toHaveProperty('roles');
  expect(decodeJwt(token)).not.toHaveProperty('organizationId');
  expect(decodeJwt(token).exp! - decodeJwt(token).iat!).toBe(300);
  await expect(
    verifyAccessToken(token, publicKey, 'https://wrong.example', 'ochuko-api'),
  ).rejects.toThrow();
  await expect(
    verifyAccessToken(
      token,
      publicKey,
      'https://identity.ochuko.example',
      'wrong',
    ),
  ).rejects.toThrow();
  const otherKey = generateKeyPairSync('ed25519').publicKey;
  await expect(
    verifyAccessToken(
      token,
      otherKey,
      'https://identity.ochuko.example',
      'ochuko-api',
    ),
  ).rejects.toThrow();
  await expect(
    verifyAccessToken(
      token.slice(0, token.lastIndexOf('.') + 1) +
        (token[token.lastIndexOf('.') + 1] === 'A' ? 'B' : 'A') +
        token.slice(token.lastIndexOf('.') + 2),
      publicKey,
      'https://identity.ochuko.example',
      'ochuko-api',
    ),
  ).rejects.toThrow();
  const expired = await issueAccessToken(
    { principalId, sessionId },
    privateKey,
    'https://identity.ochuko.example',
    'ochuko-api',
    new Date(Date.now() - 10 * 60_000),
  );
  await expect(
    verifyAccessToken(
      expired,
      publicKey,
      'https://identity.ochuko.example',
      'ochuko-api',
    ),
  ).rejects.toThrow();
});

it('generates opaque refresh tokens and domain-separated digests', () => {
  const a = createRefreshToken(),
    b = createRefreshToken();
  expect(a).toHaveLength(43);
  expect(a).not.toBe(b);
  expect(digestRefreshToken(a)).toHaveLength(32);
  expect(digestRefreshToken(a).equals(digestRefreshToken(b))).toBe(false);
  expect(() => digestRefreshToken('invalid')).toThrow();
});
