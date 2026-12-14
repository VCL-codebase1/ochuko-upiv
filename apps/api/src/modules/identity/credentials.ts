import {
  argon2,
  createHash,
  randomBytes,
  randomUUID,
  timingSafeEqual,
  type KeyObject,
} from 'node:crypto';
import { SignJWT, jwtVerify } from 'jose';
import { z } from 'zod';

const sessionId = z.uuid();
const principalId = z.uuid();
const tokenId = z.uuid();
const refreshPattern = /^[A-Za-z0-9_-]{43}$/;

const passwordHashPattern =
  /^\$argon2id\$v=19\$m=65536,t=3,p=1\$([A-Za-z0-9+/]{22})\$([A-Za-z0-9+/]{43})$/;

function derivePassword(password: string, salt: Buffer): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    argon2(
      'argon2id',
      {
        message: Buffer.from(password, 'utf8'),
        nonce: salt,
        parallelism: 1,
        tagLength: 32,
        memory: 65536,
        passes: 3,
      },
      (error, key) => (error ? reject(error) : resolve(key)),
    );
  });
}

export async function hashPassword(password: string): Promise<string> {
  if (password.length < 12 || password.length > 1024)
    throw new Error('Password length must be 12-1024 characters');
  const salt = randomBytes(16);
  const key = await derivePassword(password, salt);
  return `$argon2id$v=19$m=65536,t=3,p=1$${salt.toString('base64').replace(/=+$/, '')}$${key.toString('base64').replace(/=+$/, '')}`;
}

export async function verifyPassword(
  encodedHash: string,
  password: string,
): Promise<boolean> {
  const match = passwordHashPattern.exec(encodedHash);
  if (!match?.[1] || !match[2]) return false;
  const salt = Buffer.from(match[1], 'base64');
  const expected = Buffer.from(match[2], 'base64');
  if (salt.length !== 16 || expected.length !== 32) return false;
  try {
    const actual = await derivePassword(password, salt);
    return timingSafeEqual(actual, expected);
  } catch {
    return false;
  }
}

export interface AccessTokenClaims {
  principalId: string;
  sessionId: string;
  tokenId: string;
}

export async function issueAccessToken(
  claims: Omit<AccessTokenClaims, 'tokenId'>,
  privateKey: KeyObject,
  issuer: string,
  audience: string,
  now = new Date(),
): Promise<string> {
  principalId.parse(claims.principalId);
  sessionId.parse(claims.sessionId);
  const issuedAt = Math.floor(now.getTime() / 1000);
  return new SignJWT({ sid: claims.sessionId })
    .setProtectedHeader({ alg: 'EdDSA', typ: 'JWT' })
    .setIssuer(issuer)
    .setAudience(audience)
    .setSubject(claims.principalId)
    .setJti(randomUUID())
    .setIssuedAt(issuedAt)
    .setExpirationTime(issuedAt + 300)
    .sign(privateKey);
}

export async function verifyAccessToken(
  token: string,
  publicKey: KeyObject,
  issuer: string,
  audience: string,
): Promise<AccessTokenClaims> {
  const { payload } = await jwtVerify(token, publicKey, {
    issuer,
    audience,
    algorithms: ['EdDSA'],
    clockTolerance: 5,
    maxTokenAge: '5 minutes',
  });
  return {
    principalId: principalId.parse(payload.sub),
    sessionId: sessionId.parse(payload.sid),
    tokenId: tokenId.parse(payload.jti),
  };
}

export function createRefreshToken(): string {
  return randomBytes(32).toString('base64url');
}

export function digestRefreshToken(token: string): Buffer {
  if (!refreshPattern.test(token)) throw new Error('Invalid refresh token');
  return createHash('sha256')
    .update('ochuko-refresh-v1\0', 'utf8')
    .update(token, 'ascii')
    .digest();
}
